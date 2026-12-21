# Results v4: listing-time model (live scoring) and a text negative result
Grouped 5-fold CV by RescuerID on 14,993 listings, binary target: no adoption within 100 days (base rate 0.280).
| Model | AUC | Log loss | Precision, top 20% flagged |
|---|---|---|---|
| Age only | 0.643 | - | - |
| Listing-only LightGBM (17 fields) | 0.740 | 0.518 | 0.555 |
| + stacked TF-IDF text score | 0.741 | 0.517 | 0.557 |
Text adds 0.001 AUC, so it is not shipped. Prior log loss 0.593.
Exported as 220 trees (147 KB JSON) evaluated in JavaScript. Parity with Python on 60 random listings: max absolute difference 2e-6.
Flag line = 80th percentile of out-of-fold scores (0.445). Tips on the dashboard are counterfactual re-scorings (more photos, fuller description, dewormed, video). Sterilised and vaccinated tips were removed: the model's sterilised effect is confounded (marking sterilised raised predicted risk), so a tip would mislead.
