# Test Infrastructure — RealmForge Phase 3

## Test Environment
- **Phase 3 Worktree**: `/home/antigravity/fantasy-map-maker-phase3` (branch `phase3`)
- **Phase 3 Preview Server**: `http://127.0.0.1:8002/index.html` (tmux session `realmforge-phase3`)
- **Phase 2 Reference Server**: `http://127.0.0.1:8001/index.html` (tmux session `realmforge-preview`, untouched)
- **Browser**: Playwright Chromium (headless, WebGL enabled via `--use-gl=angle --use-angle=swiftshader --enable-webgl --ignore-gpu-blocklist`)

## Test Suites
1. **Phase 3 E2E Suite**: `tests/phase3-e2e-test.mjs`
   - Run: `node tests/phase3-e2e-test.mjs http://127.0.0.1:8002/index.html`
   - Covers:
     - **F3a (WebGL 3D Map Explorer)**: `#view3dBtn` visibility, 3D modal + WebGL `<canvas>`, orbit/zoom/vertical-exaggeration controls, clean close, graceful handling of hand-drawn maps (`LW_WORLD.height === null`).
     - **F3b (Regional Sub-map & Close-scale Stamps)**: regional crop button + `cropToRegion()`, terrain/object/scale resampling, Undo support, and close-scale regional stamps in `SPRITE_IDS`.
     - **Localization & Stability**: PT-BR UI check (`?lang=pt`) and zero console/page errors.
2. **Phase 2 Regression Suite**: `tests/phase2-studio-test.mjs`
   - Run: `node tests/phase2-studio-test.mjs http://127.0.0.1:8002/index.html`
   - Status: 10/10 passed on Phase 3 server.
