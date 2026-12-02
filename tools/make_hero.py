#!/usr/bin/env python3
"""Regenerate assets/hero-map.jpg from the current generator.

The hero image on the home page is a static file, and it had been static since
before the plate generator's last two passes. The caption next to it says "The
maps inside are generated, not painted" — so a hero that was drawn by an older
generator is a small lie in the most visible place on the site.

This bakes a plate the way the home page does: open the editor, generate a
world, render at plate size, apply the same ageing the thumbnails get, and save
it as a JPEG.

    python3 tools/make_hero.py                     default style and seed
    python3 tools/make_hero.py --style vintage --seed 7
    python3 tools/make_hero.py --check             fail if the file is older than
                                                   the last generator change

Requires the app to be served on 8001 and Playwright installed (both already
required by the test suite).

The seed is fixed on purpose: a stable seed means a re-run reproduces the same
picture, so the diff is the generator changing and nothing else.
"""
import pathlib
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'hero-map.jpg'
# The reference is NOT ours and must never be overwritten. It arrived with the
# initial import and is the picture the whole E stage is measured against. It
# used to live at assets/hero-map.jpg, and because this script writes that exact
# path, every run from commit 7761947 onward replaced the reference with our own
# output — so E1a, E1b, E1c, E0.5 and E2 were all measured against ourselves,
# and the "we are close to the hero" numbers were measuring nothing. It now sits
# at assets/reference-map.jpg, and REF is checked below before anything is
# written: if the two paths ever point at the same file again, this refuses.
REF = ROOT / 'assets' / 'reference-map.jpg'
# Everything that decides what a generated world looks like. If any of these is
# newer than the hero, the hero is showing art the product no longer makes.
GENESIS = ['src/world.js', 'src/render.js', 'src/land.js', 'src/sprites.js',
           'src/00-core.js', 'src/style.css']
DEFAULT_STYLE = 'fantasy'
DEFAULT_SEED = 8811
WIDTH = 1400
HEIGHT = 900


def newest(paths):
    return max((ROOT / p).stat().st_mtime for p in paths if (ROOT / p).exists())


def make(style, seed):
    """Bake the plate in a real browser, on the same path the home page uses."""
    script = f"""
import {{ chromium }} from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({{ viewport: {{ width: 1600, height: 1100 }} }});
const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.goto('http://127.0.0.1:8001/index.html', {{ waitUntil: 'load' }});
await p.waitForTimeout(1200);
await p.evaluate(() => openEditor('{style}'));
await p.waitForTimeout(900);
const data = await p.evaluate(async (args) => {{
  const {{ style, seed, w, h }} = args;
  // Wait for watercolour stamp art so generateWorld() does not defer and leave
  // an empty sea when the browser cache is cold.
  if (typeof ensureGeneratorStamps === 'function') await ensureGeneratorStamps();
  S.silent = true;
  if (typeof setFrame === 'function') setFrame('gold');
  generateWorld(seed, {{ silent: true }});
  for (let i = 0; i < 120; i++) {{
    if ((typeof worldPending !== 'function' || !worldPending()) && S.objects.length > 0) break;
    await new Promise(r => setTimeout(r, 50));
  }}
  if (S.objects.length < 10 || S.texts.length < 2) {{
    throw new Error('hero world did not populate: objects=' + S.objects.length + ' texts=' + S.texts.length);
  }}
  document.getElementById('mapName').value = 'The Shattered Coast';
  render();
  await new Promise(r => setTimeout(r, 150));
  const cv = makeCanvas(w, h), g = cv.getContext('2d');
  render(g, w, h);
  ageThumb(cv, seed);
  return cv.toDataURL('image/jpeg', 0.92);
}}, {{ style: '{style}', seed: {seed}, w: {WIDTH}, h: {HEIGHT} }});
if (errs.length) {{ console.error(errs.join('\\n')); process.exit(2); }}
process.stdout.write(data);
await b.close();
"""
    # The script has to live inside the repo: `import 'playwright'` resolves
    # against node_modules, and a temp file in /tmp has none. tests/ is where
    # every other browser script runs from.
    work = ROOT / 'tests' / '_hero_build.mjs'
    work.write_text(script)
    try:
        r = subprocess.run(['node', work.name], cwd=ROOT / 'tests',
                           capture_output=True, text=True, timeout=300)
    finally:
        work.unlink(missing_ok=True)
    if r.returncode != 0 or not r.stdout.startswith('data:image/jpeg'):
        sys.exit('make_hero: the browser could not bake the plate\n' + r.stderr[-2000:])
    import base64
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_bytes(base64.b64decode(r.stdout.split(',', 1)[1]))
    return OUT.stat().st_size


def main():
    if '--check' in sys.argv:
        if not OUT.exists():
            sys.exit('make_hero --check: no hero image at all')
        gen = newest(GENESIS)
        if OUT.stat().st_mtime < gen:
            age = round((gen - OUT.stat().st_mtime) / 86400, 1)
            sys.exit(f'make_hero --check: assets/hero-map.jpg is {age} days older than the '
                     f'generator — run python3 tools/make_hero.py')
        print('make_hero: the hero image is as new as the generator')
        return
    if REF.resolve() == OUT.resolve():
        sys.exit('make_hero: OUT and REF are the same file — this would overwrite '
                 'the reference again. Refusing.')
    if not REF.exists():
        sys.exit(f'make_hero: no reference at {REF.relative_to(ROOT)}. The hero is '
                 'regenerated art; the reference is the thing it is judged against. '
                 'Restore it from the initial import: '
                 'git show fdb5730:assets/hero-map.jpg > assets/reference-map.jpg')
    style, seed = DEFAULT_STYLE, DEFAULT_SEED
    if '--style' in sys.argv:
        style = sys.argv[sys.argv.index('--style') + 1]
    if '--seed' in sys.argv:
        seed = int(sys.argv[sys.argv.index('--seed') + 1])
    kb = make(style, seed) / 1024
    print(f'make_hero: wrote assets/hero-map.jpg ({kb:.0f} KB, {WIDTH}×{HEIGHT}, '
          f'style {style}, seed {seed})')


if __name__ == '__main__':
    main()
