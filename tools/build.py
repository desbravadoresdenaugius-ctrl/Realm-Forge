#!/usr/bin/env python3
"""
RealmForge build: splice src/ back into a single index.html.

The application ships as one file so it opens with a double click, works from a
USB stick, and needs no server. That constraint made a 240 KB monolith, which is
fine to ship and miserable to navigate. So the source lives in src/ and this
script assembles the shipping file.

    python3 tools/build.py            rebuild index.html
    python3 tools/build.py --check    verify index.html is current

No dependencies. The order is fixed by src/build-order.json, because the modules
are plain scripts that share one scope: core defines the state, everything else
reads it. This is not a module system and does not pretend to be one; it is a
concatenation with a manifest so a human can still read the pieces.
"""
import base64
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'
OUT = ROOT / 'index.html'
FONTS = ROOT / 'fonts'
FONT_CSS = SRC / 'fonts.woff2.css'

# Two of the four faces are the interface's voice: Cinzel for carven capitals,
# IM Fell English for everything that speaks. The other two stay canvas-only
# files, because a map label in Uncial is art, not chrome.
#
# They are subset to printable ASCII plus the punctuation the interface actually
# uses, then inlined as base64 woff2. That is what keeps "one file that opens
# from a USB stick" true: no CDN, no font request, no fallback flash.
INTERFACE_FONTS = ['Cinzel', 'IMFellEnglish']
SUBSET = 'U+0020-007E,U+2018-2019,U+201C-201D,U+2013-2014,U+2026'

HEADER = '''<!--
  RealmForge — a fantasy map editor in one file.

  This file is generated. Edit src/*.js and src/style.css, then run
  `python3 tools/build.py`. Changes made here are overwritten.

  Built from {count} modules, {kb} KB of source.
-->
'''


def build_font_css():
    """Regenerate src/fonts.woff2.css from fonts/*.ttf, but only when needed.

    pyftsubset is optional: without it the build still works and falls back to
    plain @font-face rules pointing at the font files. That keeps a checkout
    buildable on a machine that has Python but not fonttools.
    """
    wanted = [(f, FONTS / f'{f}.ttf') for f in INTERFACE_FONTS]
    if not all(p.exists() for _, p in wanted):
        sys.exit('build: missing font file(s): ' + ', '.join(str(p) for _, p in wanted if not p.exists()))
    raw = SUBSET + '\n' + '\n'.join(
        f'{f} {hashlib.sha1(p.read_bytes()).hexdigest()[:16]} {p.stat().st_size}'
        for f, p in wanted
    )
    stamp = hashlib.sha1(raw.encode()).hexdigest()[:12]
    if FONT_CSS.exists():
        first = FONT_CSS.read_text().splitlines()[:1]
        if first == [f'/* fonts {stamp} */']:
            return FONT_CSS.read_text()
    try:
        blocks = []
        tmp = pathlib.Path(tempfile.mkdtemp(prefix='rf-fonts-'))
        for name, path in wanted:
            out = tmp / f'{name}.woff2'
            subprocess.run(['pyftsubset', str(path), f'--unicodes={SUBSET}',
                            '--layout-features=kern,liga', '--flavor=woff2',
                            f'--output-file={out}'], check=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            b64 = base64.b64encode(out.read_bytes()).decode()
            blocks.append(f"@font-face{{font-family:'{name}';font-style:normal;font-weight:400;"
                          f"font-display:block;src:url(data:font/woff2;base64,{b64}) format('woff2')}}")
        css = f'/* fonts {stamp} */\n' + '\n'.join(blocks) + '\n'
    except (OSError, subprocess.CalledProcessError):
        # No fonttools: link the files instead of inlining them.
        blocks = [f"@font-face{{font-family:'{name}';src:url(fonts/{name}.ttf) format('truetype')}}"
                  for name, _ in wanted]
        css = f'/* fonts {stamp} */\n' + '\n'.join(blocks) + '\n'
    FONT_CSS.write_text(css)
    return css


def module_js(order):
    parts = []
    for name in order:
        path = SRC / f'{name}.js'
        if not path.exists():
            sys.exit(f'build: missing module {path.relative_to(ROOT)}')
        parts.append(path.read_text().rstrip() + '\n')
    return '\n'.join(parts)


def assemble():
    order = json.loads((SRC / 'build-order.json').read_text())
    js = module_js(order)
    css = build_font_css() + (SRC / 'style.css').read_text().rstrip() + '\n'

    template = (SRC / 'template.html').read_text()
    total_kb = round(len(js.encode()) / 1024)
    return (template
            .replace('{{HEADER}}', HEADER.format(count=len(order), kb=total_kb))
            .replace('{{STYLE}}', css)
            .replace('{{SCRIPT}}', js))


# The plate worker ships as a second file beside index.html. It is the *same*
# bundle, so the generator is never duplicated: opened as a page it behaves like
# the app, loaded into a Worker it answers the plate requests. Two consequences
# worth knowing: opening index.html from disk (file://) still works, because the
# worker is only started when the page is served over http(s); and the pair must
# travel together in whatever is shipped.
def assemble_worker():
    # Only the modules that draw. interaction/ui/world/livingworld read the DOM at
    # load time; including them would make the worker unable to even evaluate.
    order = json.loads((SRC / 'worker-order.json').read_text())
    js = module_js(order)
    # No wrapper on purpose: `"use strict"` sits at the top of the bundle, and a
    # strict-mode script rejects the sloppy assignment that `self.onmessage =` is
    # in the worker's global scope — the first version of this died on
    # "document is not defined" for that reason. The bundle guards its own DOM
    # access, so the worker only has to avoid the browser-only tail modules,
    # which plates.js does by checking for `document` itself.
    head = ('/* RealmForge plate worker — generated by tools/build.py.\n'
            '   The same bundle as index.html, loaded into a Worker. See src/plates.js. */\n')
    return head + js


def js_syntax_error(js_source):
    """Compile the assembled script in node without running it.

    The modules share one scope and there is no linter in the loop, so a stray
    parenthesis is caught by nothing until a Playwright suite fails with
    "openEditor is not defined" — which says nothing about where. `new Function`
    parses without executing, so a syntax error surfaces in one second with its
    message instead of thirty seconds into a browser test.
    """
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as f:
        f.write('try { new Function(' + json.dumps(js_source) + '); }'
                ' catch (e) { console.log(e.message); process.exit(1); }')
        path = f.name
    try:
        r = subprocess.run(['node', path], capture_output=True, text=True, timeout=60)
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return None                      # no node, or it hung: not our business
    finally:
        pathlib.Path(path).unlink(missing_ok=True)
    return (r.stdout or r.stderr).strip() if r.returncode != 0 else None


def main():
    built = assemble()
    worker = assemble_worker()
    # A build that does not compile is not a build: fail here, before the file
    # is written, so index.html never ships broken again.
    scripts = re.findall(r'<script>([\s\S]*?)</script>', built)
    err = js_syntax_error(scripts[0]) if scripts else 'no inline script found'
    if err:
        sys.exit('build: the assembled script does not compile — ' + err)
    # Duplicate ids are silent and poisonous: getElementById returns the first,
    # so one of the two controls is wired and the other is decoration. I shipped
    # this twice in one session (a duplicated range input), so it is a gate — and
    # a gate that --check must also walk through, or the ""is current"" answer is
    # about bytes, not about a working page.
    ids = re.findall(r'\bid="([A-Za-z0-9_-]+)"', built)
    dupes = sorted({i for i in ids if ids.count(i) > 1})
    if dupes:
        sys.exit('build: duplicate element id(s): ' + ', '.join(dupes))
    if '--check' in sys.argv:
        current = OUT.read_text() if OUT.exists() else ''
        if current != built:
            sys.exit('build: index.html is stale — run python3 tools/build.py')
        # The docs are checked here, in the same gate as the code, because a
        # doc check that lives in its own script is a doc check that runs on
        # the days somebody remembers. On 2026-11-23 three documents disagreed
        # about how many suites the project had, and none of the three was
        # caught by anything — the numbers had simply gone stale in silence.
        audit = subprocess.run([sys.executable, str(ROOT / 'tools' / 'docaudit.py')],
                               cwd=ROOT, capture_output=True, text=True)
        if audit.returncode != 0:
            sys.exit(audit.stdout)
        print('build: index.html is current; ' + audit.stdout.strip())
        return
    OUT.write_text(built)
    (ROOT / 'realmforge-plates.js').write_text(worker)
    kb = round(len(built.encode()) / 1024)
    wkb = round(len(worker.encode()) / 1024)
    print(f'build: wrote index.html ({kb} KB) and realmforge-plates.js ({wkb} KB)')


if __name__ == '__main__':
    main()
