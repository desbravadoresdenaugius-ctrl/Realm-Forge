# Test Ready — RealmForge Phase 3 E2E Suite

## Status
- **Phase 3 E2E Suite**: `tests/phase3-e2e-test.mjs` — **READY**
- **Phase 2 Regression**: `tests/phase2-studio-test.mjs` — **10/10 PASSED** on `http://127.0.0.1:8002/index.html`

## How to Run
```bash
# Phase 3 E2E suite
node tests/phase3-e2e-test.mjs http://127.0.0.1:8002/index.html

# Phase 2 regression suite
node tests/phase2-studio-test.mjs http://127.0.0.1:8002/index.html
```

## Notes
- `tests/phase3-e2e-test.mjs` is opaque-box and requirement-driven (per `ORIGINAL_REQUEST.md` and `PROJECT.md`).
- Failures on unimplemented F3a/F3b features are expected until M2 and M3 implementations are merged.
