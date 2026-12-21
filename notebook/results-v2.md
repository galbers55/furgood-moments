# Model results v2: run on Kaggle (2026-12-20, GPU T4, private notebook)

Notebook: https://www.kaggle.com/code/gregalbers/notebook4a2e58b518 (private). All metrics out-of-fold, 5-fold CV.

## Long-stay model (Adoption Prediction, 14,993 pets; folds grouped by rescuer)
| Metric | Baseline | Model |
|---|---|---|
| Log loss (5 classes) | 1.465 | 1.343 |
| Accuracy (5 classes) | 0.280 | 0.399 |
| Quadratic weighted kappa | 0 | 0.390 |
| Long-stay AUC (baseline: age only) | 0.643 | 0.775 |
| Precision, top 20% flagged (baseline: base rate) | 0.280 | 0.599 |

## Photo-appeal model (Pawpularity, 9,912 photos; MobileNetV3-Large embeddings + ridge)
| Model | RMSE |
|---|---|
| Predict the mean | 20.591 |
| 12 composition flags (ridge) | 20.593 |
| MobileNetV3 embedding (ridge) | 18.679 |
| Embedding + flags (ridge) | 18.672 |

Rank metrics for the embedding model: Spearman 0.363; top-vs-bottom-quartile AUC 0.76. Embedding took 85 s on the Kaggle GPU. ONNX export 11.9 MB (works).
Weak spots: errors are largest for very low (0-20) and very high (80-100) true scores; the model compresses toward the middle (mean prediction ~36 for the lowest band).

## Open issue
Parity check cell failed on Kaggle (onnxruntime not installed). Fixed in the local notebook (pip install fallback); needs a re-run before the final version is saved.
