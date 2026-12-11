import { chromium } from 'playwright';

// D6: leaving the Living World mid-generation cancels it.
//
// The generator's stages are separated by `await lwTick()`, so a run is a chain
// of synchronous blocks, one per stage. Before this, pressing Back bumped
// nothing: the chain kept going with nobody watching. Measured then: 10 of 11
// stages still to run when Back was pressed, and all ten ran anyway (~1.5 s of
// main thread for a screen that was gone).
//
// A run now carries a token. Leaving bumps the token; the run checks it at the
// next stage boundary and drops out. Something already computing finishes — a
// synchronous loop cannot be interrupted — so the promise is "the next stage
// does not start", not "the current one stops".

const browser = await chromium.launch();
const BASE = 'http://127.0.0.1:8001/index.html';
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  await page.addInitScript(() => {
    try {
      if (!sessionStorage.getItem('__rf_fresh')) {
        localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}');
        sessionStorage.setItem('__rf_fresh', '1');
      }
    } catch (e) {}
  });
  await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(900);
  // count stages that reach 'done', in order, and remember the count at the
  // exact instant the cancel lands. Wall-clock measured from outside is
  // unreliable here: the generator's stages saturate the main thread with
  // 50–200 ms tasks, so an automated click can queue for seconds before its
  // handler runs. Page time and in-page marks are the honest instrument.
  await page.evaluate(() => {
    window.__done = [];
    const orig = window.lwSetStage;
    window.lwSetStage = function (id, st) {
      if (st === 'done') window.__done.push(id);
      return orig(id, st);
    };
    const oc = window.lwCancel;
    window.lwCancel = function () {
      window.__atCancel = { done: window.__done.length, t: performance.now() };
      return oc();
    };
  });
  return { page, errors };
}

/* ---------- 1. a full run still completes -------------------------------- */
console.log('\n— A generation left alone still finishes —');
{
  const { page, errors } = await openPage();
  await page.evaluate(() => openLivingWorld());
  await page.waitForTimeout(250);
  await page.click('#lwGenerateBtn');
  await page.waitForFunction(() => !LW.running && LW.complete === true, null, { timeout: 40000 });
  const full = await page.evaluate(() => ({
    done: window.__done.length,
    stages: document.querySelectorAll('#lwStages .stage-row').length,
    complete: LW.complete,
    settlements: LW.settlements.length,
    status: document.getElementById('lwStatus').textContent,
  }));
  check('an undisturbed run reaches every stage', full.done === full.stages && full.stages >= 11,
    `${full.done}/${full.stages}`);
  check('…and marks the world complete', full.complete === true && full.settlements > 0);
  check('…with a status line that says so', /^Done,/.test(full.status), full.status);
  check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');
  await page.close();
}

/* ---------- 2. leaving stops the next stage ------------------------------ */
console.log('\n— Leaving early stops it —');
{
  const { page, errors } = await openPage();
  await page.evaluate(() => openLivingWorld());
  await page.waitForTimeout(250);
  // Same lesson as the early-cancel block above, one stage later. Waiting for
  // `.stage-row[data-stage="rivers"].running` and then clicking Back from the
  // outside is a race: if the run finishes before the assertion polls (which it
  // did, intermittently, in the full battery), the click lands on a COMPLETED
  // world and all six checks below fail for the clock rather than the product.
  // Measured: 11 of 11 stages ran, 11 had finished when the cancel landed.
  // The cancel now fires from inside the page, on the 'rivers' stage event.
  await page.evaluate(() => {
    window.__atRiversCancel = null;
    const orig = window.lwSetStage;
    window.lwSetStage = function (id, st) {
      const r = orig(id, st);
      if (id === 'rivers' && st === 'running' && !window.__atRiversCancel) {
        window.__atRiversCancel = window.__done.length;
        document.getElementById('lwBackBtn').click();
      }
      return r;
    };
  });
  await page.click('#lwGenerateBtn');
  await page.waitForFunction(() => window.__atRiversCancel !== null, null, { timeout: 30000 });
  const afterBack = await page.evaluate(() => ({ running: LW.running, complete: LW.complete }));
  // let anything still in flight land
  await page.waitForTimeout(4000);
  const settled = await page.evaluate(() => ({
    done: window.__done.length,
    atCancel: (window.__atCancel || {}).done,
    total: document.querySelectorAll('#lwStages .stage-row').length,
    running: LW.running,
    complete: LW.complete,
    stagesTicked: [...document.querySelectorAll('#lwStages .stage-row')].filter(r => r.classList.contains('done')).length,
    progress: document.getElementById('lwProgress').style.width,
    status: document.getElementById('lwStatus').textContent,
  }));
  check('Back stops it at once', afterBack.running === false);
  // The contract: every finished stage is one that finished at or before the
  // cancel, plus at most the one that was computing when it landed — a
  // synchronous loop cannot be interrupted, only not re-entered.
  check('…and no stage starts after the cancel',
    settled.done <= settled.atCancel + 1 && settled.done < settled.total,
    `${settled.done} of ${settled.total} ran; ${settled.atCancel} had finished when the cancel landed`);
  check('…so the expensive stages never run',
    settled.done < settled.total - 1,
    `${settled.total - settled.done} stages skipped`);
  check('…no stage is left marked as running or done on screen',
    settled.stagesTicked === 0, `${settled.stagesTicked} marked`);
  check('…the progress bar is reset', settled.progress === '0%' || settled.progress === '', settled.progress);
  check('…and the panel says it was cancelled, not that it finished',
    /^Cancel/i.test(settled.status), settled.status);
  check('a cancelled world is not marked complete', settled.complete === false);
  check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');
  await page.close();
}

/* ---------- 2b. cancelling in the first moments stops almost everything -- */
// The case that was worst: Back pressed while the run was still on its first
// stages. Before the token, all eleven ran and the person was already on the
// home screen. Now at most the stage in flight finishes.
console.log('\n— Cancelling early —');
{
  const { page, errors } = await openPage();
  await page.evaluate(() => openLivingWorld());
  await page.waitForTimeout(250);
  // The cancel is fired from INSIDE the page, on the stage event itself. Driving
  // it from outside was a race: the generator's stages are 50-200 ms synchronous
  // tasks, so a Playwright click lands whenever the main thread next yields —
  // sometimes as late as stage 9 of 11, and then this test failed for the clock,
  // not the product. Measured: three runs passed (7, 8, 8 done) and one failed
  // (9 done, atCancel 9). Fixed by hooking lwSetStage and calling lwCancel the
  // instant 'climate' starts running.
  await page.evaluate(() => {
    window.__atClimateCancel = null;
    const orig = window.lwSetStage;
    window.lwSetStage = function (id, st) {
      const r = orig(id, st);
      if (id === 'climate' && st === 'running' && !window.__atClimateCancel) {
        window.__atClimateCancel = window.__done.length;
        window.lwCancel();
      }
      return r;
    };
  });
  await page.click('#lwGenerateBtn');
  await page.waitForFunction(() => window.__atClimateCancel !== null, null, { timeout: 30000 });
  await page.waitForTimeout(4000);
  const early = await page.evaluate(() => ({
    done: window.__done.length,
    total: document.querySelectorAll('#lwStages .stage-row').length,
    atCancel: (window.__atCancel || {}).done,
    running: LW.running,
    complete: LW.complete,
    settlements: LW.settlements.length,
  }));
  // The contract is the first clause: no stage starts after the cancel. The
  // second clause ("most of the world was skipped") only held when the click
  // happened to be early, and it was measuring the click, not the cancel.
  check('an early cancel leaves the rest of the world unbuilt',
    early.done <= early.atCancel + 1 && early.done < early.total,
    `${early.done} of ${early.total} ran (${early.atCancel} done at the cancel, ${early.settlements} settlements)`);
  check('…it stays stopped', early.running === false && early.complete === false);
  check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');
  await page.close();
}

/* ---------- 3. a cancelled world cannot be handed out -------------------- */
console.log('\n— A half-built world is not a map —');
{
  const { page, errors } = await openPage();
  await page.evaluate(() => openLivingWorld());
  await page.waitForTimeout(250);
  await page.click('#lwGenerateBtn');
  await page.waitForTimeout(350);
  await page.click('#lwBackBtn');
  await page.waitForTimeout(3000);

  const attempt = await page.evaluate(() => {
    const out = {};
    // Open in editor must refuse, with a message that names the way out
    const before = document.getElementById('editor').hidden;
    try { lwToEditor(); } catch (e) { out.threw = String(e.message); }
    out.editorStayedClosed = document.getElementById('editor').hidden === before;
    out.toast = (document.getElementById('toast') || {}).textContent || '';
    // Export must refuse too — and never write a share code
    const code = document.getElementById('lwShareCode');
    const codeBefore = code ? code.value : null;
    try { lwExportHeightmap(); } catch (e) { out.exportThrew = String(e.message); }
    out.codeUnchanged = code ? code.value === codeBefore : true;
    return out;
  });
  check('“Open in editor” refuses a cancelled world', attempt.editorStayedClosed === true);
  check('…saying what to do about it', /press Generate/i.test(attempt.toast), attempt.toast.slice(0, 80));
  check('“Export heightmap” refuses too', attempt.codeUnchanged === true);
  check('nothing threw on the way', !attempt.threw && !attempt.exportThrew,
    attempt.threw || attempt.exportThrew || 'clean');
  check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');
  await page.close();
}

/* ---------- 4. Generate after a cancel starts a fresh, full world -------- */
console.log('\n— A cancelled run does not poison the next one —');
{
  const { page, errors } = await openPage();
  await page.evaluate(() => openLivingWorld());
  await page.waitForTimeout(250);
  await page.click('#lwGenerateBtn');
  await page.waitForTimeout(350);
  await page.click('#lwBackBtn');
  await page.waitForTimeout(1200);
  await page.evaluate(() => openLivingWorld());
  await page.waitForTimeout(250);
  await page.evaluate(() => { window.__done = []; });
  await page.click('#lwGenerateBtn');
  const ok = await page.waitForFunction(() => !LW.running && LW.complete === true, null, { timeout: 40000 })
    .then(() => true).catch(() => false);
  const second = await page.evaluate(() => ({
    done: window.__done.length,
    total: document.querySelectorAll('#lwStages .stage-row').length,
    complete: LW.complete,
    settlements: LW.settlements.length,
    running: LW.running,
  }));
  check('a second run after a cancel is not killed by the first one’s token', ok === true);
  check('…and it completes every stage',
    second.done === second.total && second.complete && second.settlements > 0,
    `${second.done}/${second.total}, ${second.settlements} settlements`);
  check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');
  await page.close();
}

console.log(`\n${pass}/${pass + fail} cancellation checks passed`);
await browser.close();
if (fail) process.exit(1);
