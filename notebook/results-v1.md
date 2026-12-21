# Model results v1 (2026-12-20)

All numbers are out-of-fold, 5-fold cross-validation.

## 1. Long-stay / adoption-speed model (Adoption Prediction, 14,993 pets)
LightGBM on tabular fields + description sentiment + description length. Folds grouped by RescuerID so no rescuer appears in both train and validation (stricter than most public notebooks, so scores are lower but honest).

| Metric | Baseline | Model |
|---|---|---|
| Multiclass log loss | 1.465 (class priors) | **1.345** |
| Accuracy (5 classes) | 0.280 (majority class) | **0.397** |
| Quadratic weighted kappa | 0 | **0.387** |
| Long-stay AUC (not adopted in 100 days) | 0.643 (age only) | **0.773** |
| Long-stay precision in top 20% flagged | 0.280 (base rate) | **0.596** (2.1x lift) |

Top features: rescuer listing count, age, breed, sentiment magnitude, photo count, description length.
Use in product: picks which pets get the "long wait, 2x sponsor match" moment, so sponsor money goes where it changes outcomes most.

## 2. Photo-appeal model (Pawpularity, 9,912 photos), first attempt
| Model | RMSE |
|---|---|
| Predict the mean | 20.59 |
| 12 composition flags, ridge | 20.59 |
| 8 hand-crafted browser features (sharpness, exposure, centring, colour…), LightGBM | 20.67 |
| Flags + hand-crafted | 20.62 |

Finding: none beat the mean. This matches the original Pawpularity competition, where the flags carried no signal and good entries used pretrained image networks (RMSE about 17–18).
Next: pretrained image embeddings (small, browser-exportable CNN) + ridge head, trained in the Kaggle notebook.
The placeholder "photo tips" in the prototype must not be presented as a validated model until then.
