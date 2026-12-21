# Results v3: abuse filter (synthetic data only)
Simulated sessions: humans + fast_script, slow_script, card_testing (trained) + mimic (held out). 3,000 humans, 600 per bot type.
| Method | False-block (humans) | fast | slow | card-test | mimic (unseen) |
|---|---|---|---|---|---|
| Rules v0 | 0.5% | 100% | 54% | 100% | 27% |
| Logistic @0.5 | 0.3% | 100% | 100% | 100% | 22% |
| Gradient boosting @0.5 | 0.1% | 100% | 100% | 100% | 5% |
| **Logistic @0.144 (shipped, 1% false-block)** | 1.0% | 100% | 100% | 100% | 35% |
Logistic AUC 0.974 overall. Caveat: synthetic logs the same author wrote, so numbers are optimistic; human-mimicking bots mostly evade it. Widget adds rate limit (4 gifts/60 s), $100 visit cap, and relies on the payment processor's fraud tools.
Browser test (headless Chromium): human-like sessions score ~1e-4, script-like ~1.0; normal gift flow works; rate limit fires on the 5th gift; no page errors.
