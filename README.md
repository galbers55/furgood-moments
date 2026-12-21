# Fur Good Moments

An embeddable widget that turns everyday pet-lover moments into small gifts and sponsor matches for shelters and rescuers. Entry for the Kaggle hackathon PetFinder.my AI Fur Good.

- **Live demo:** https://galbers55.github.io/furgood-moments/ (payments are simulated; all pets are synthetic)
- **Moments:** gifts offered per pet. A long-stay LightGBM model (AUC 0.775, rescuer-grouped CV) flags pets likely to wait and unlocks a 2x sponsor match.
- **Portrait card (premium):** ranks a pet owner's photos with a MobileNetV3 + ridge model exported to ONNX. It runs in the browser (fp16 weights, 6 MB; runtime self-hosted), so there is no server cost and photos never leave the device.
- **Abuse filter:** logistic regression plus rate limit and per-visit cap. Validated on synthetic session logs only; human-mimicking bots mostly evade it (see `notebook/results-v3.md`).

## Layout
- `index.html`, `models/photo_appeal.onnx`, `risk.json`: static site (no build step, no server). Run locally with `python3 -m http.server`.
- `notebook/`: the Kaggle notebook and scripts that train and validate the models, with result notes.

## Data and rules
No requests are made to the live PetFinder.my site. The competition's starter datasets are **not** in this repository; they were used only inside the Kaggle notebook. Built with AI assistance (Claude).

## License
Code: MIT (see LICENSE). Documentation: CC BY 4.0.
