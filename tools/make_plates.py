#!/usr/bin/env python3
"""Regenerate the six fixed style plates in assets/plates/ from RealmForge itself.

Each plate is rendered by the real generator (`generateWorld(seed)`) in headless
Chromium using all 52 watercolour sprites, styled with its exact preset
(`fantasy`, `dark`, `vintage`, `arctic`, `desert`, `forest`) and the same seed
that `STYLE_CARDS` passes to `openEditor(style, seed)`. That way:

  - the Home page renders all six plates instantly as fixed, crisp 840x520 images
    with zero worker startup delay or CPU spike;
  - every plate looks genuinely distinct (volcanic dark realm, sepia vintage
    atlas, glacial arctic frontier, golden desert empire, emerald elven forest,
    classic fantasy world);
  - clicking any plate still opens THAT EXACT MAP in the editor ready to edit.

Usage:
    python3 tools/make_plates.py           bake all 6 plates
    python3 tools/make_plates.py --check   fail if any plate is missing or stale
"""
import base64
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / 'assets' / 'plates'
GENESIS = [
    'src/generator.js', 'src/world.js', 'src/render.js',
    'src/land.js', 'src/sprites.js', 'src/00-core.js', 'src/ornament.js',
]
PLATES = [
    ('fantasy', 101),
    ('dark',    202),
    ('vintage', 303),
    ('arctic',  404),
    ('desert',  505),
    ('forest',  606),
]
WIDTH = 840
HEIGHT = 520


def newest(paths):
    return max((ROOT / p).stat().st_mtime for p in paths if (ROOT / p).exists())


def bake_all(lang='pt'):
    plates_json = json.dumps([{'style': s, 'seed': seed} for s, seed in PLATES])
    script = f"""
import {{ chromium }} from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({{ viewport: {{ width: 1600, height: 1100 }} }});
const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.goto('http://127.0.0.1:8001/index.html?lang={lang}', {{ waitUntil: 'load', timeout: 120000 }});
await p.waitForTimeout(800);
await p.evaluate(() => openEditor('fantasy'));
await p.waitForTimeout(800);
const out = await p.evaluate(async (args) => {{
  const {{ plates, w, h }} = args;
  if (typeof ensureSpritesScheduled === 'function') ensureSpritesScheduled('make_plates');
  if (typeof ensureGeneratorStamps === 'function') await ensureGeneratorStamps();
  // Wait for all 52 watercolour sprites so every biome stamp is crisp
  for (let i = 0; i < 160; i++) {{
    if (Object.keys(spriteImages).length >= SPRITE_IDS.length) break;
    await new Promise(r => setTimeout(r, 50));
  }}
  const results = [];
  for (const item of plates) {{
    S.silent = true;
    S.style = item.style;
    S.frame = undefined;
    S.border = 'none';
    S.aged = true;
    S.showCompass = true;
    S.showTitle = true;
    S.showScale = false;
    S.compass = {{ x: 0.72, y: 0.66, r: 0.088, rot: 0, rhumb: true }};
    if (typeof document !== 'undefined') {{
      const sel = document.getElementById('styleSelect');
      if (sel) sel.value = item.style;
    }}
    generateWorld(item.seed, {{ silent: true }});
    for (let i = 0; i < 120; i++) {{
      if ((typeof worldPending !== 'function' || !worldPending()) && S.objects.length > 0) break;
      await new Promise(r => setTimeout(r, 50));
    }}
    if (S.objects.length < 10) {{
      throw new Error('plate ' + item.style + ' did not populate: objects=' + S.objects.length);
    }}
    if (typeof seaSpotForCompass === 'function') {{
      S.compass = Object.assign(compassState(), seaSpotForCompass());
    }}
    if (typeof rfTitle === 'function') {{
      const mn = document.getElementById('mapName');
      if (mn) mn.value = rfTitle(item.seed);
    }}
    paintWater();
    if (typeof paintShelf === 'function') paintShelf();
    render();
    await new Promise(r => setTimeout(r, 80));
    const cv = makeCanvas(w, h), g = cv.getContext('2d');
    render(g, w, h);
    ageThumb(cv, item.seed);
    results.push({{
      style: item.style,
      seed: item.seed,
      objects: S.objects.length,
      texts: S.texts.length,
      dataUrl: cv.toDataURL('image/jpeg', 0.90)
    }});
  }}
  return results;
}}, {{ plates: {plates_json}, w: {WIDTH}, h: {HEIGHT} }});
if (errs.length) {{ console.error(errs.join('\\n')); process.exit(2); }}
process.stdout.write(JSON.stringify(out));
await b.close();
"""
    work = ROOT / 'tests' / '_plates_build.mjs'
    work.write_text(script)
    try:
        r = subprocess.run(
            ['node', work.name],
            cwd=ROOT / 'tests',
            capture_output=True, text=True, timeout=300,
        )
    finally:
        work.unlink(missing_ok=True)
    if r.returncode != 0:
        sys.exit('make_plates: browser failed\n' + r.stderr[-2000:])
    items = json.loads(r.stdout)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for item in items:
        raw = base64.b64decode(item['dataUrl'].split(',', 1)[1])
        dest = OUT_DIR / f"plate-{item['style']}.jpg"
        dest.write_bytes(raw)
        print(
            f"make_plates: wrote {dest.relative_to(ROOT)} "
            f"({len(raw)/1024:.0f} KB, {WIDTH}x{HEIGHT}, seed {item['seed']}, "
            f"{item['objects']} stamps, {item['texts']} labels)"
        )


def main():
    if '--check' in sys.argv:
        gen = newest(GENESIS)
        for style, _ in PLATES:
            p = OUT_DIR / f'plate-{style}.jpg'
            if not p.exists():
                sys.exit(f'make_plates --check: missing {p.relative_to(ROOT)}')
            if p.stat().st_mtime < gen:
                sys.exit(f'make_plates --check: {p.relative_to(ROOT)} is older than generator')
        print('make_plates: all 6 fixed plates are up to date')
        return
    lang = 'pt'
    if '--lang' in sys.argv:
        lang = sys.argv[sys.argv.index('--lang') + 1]
    bake_all(lang=lang)


if __name__ == '__main__':
    main()
