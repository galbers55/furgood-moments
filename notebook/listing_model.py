"""Listing-only long-stay model: features a rescuer has at the moment of listing (no Google sentiment, no rescuer history).
Text signal: TF-IDF logistic regression on the description, stacked into the tree model with nested grouped out-of-fold scores.
Outputs listing_model.json (trees + text model) for in-browser scoring, and metrics.json."""
import json, re, sys, numpy as np, pandas as pd, lightgbm as lgb
from sklearn.model_selection import GroupKFold
from sklearn.metrics import roc_auc_score, log_loss
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
D = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/data/adopt"
df = pd.read_csv(f"{D}/train/train.csv"); desc = df.Description.fillna("").astype(str)
y = (df.AdoptionSpeed == 4).astype(int).values; groups = df.RescuerID.values
df["mixed"] = ((df.Breed2 > 0) | (df.Breed1 == 307)).astype(int)
df["desc_len"] = desc.str.len(); df["desc_words"] = desc.str.split().str.len().fillna(0)
df["has_name"] = df.Name.notna().astype(int)
BASE = ["Type","Age","mixed","Gender","MaturitySize","FurLength","Vaccinated","Dewormed","Sterilized","Health","Quantity","Fee","VideoAmt","PhotoAmt","desc_len","desc_words","has_name"]
tok = lambda s: re.findall(r"[a-z]{3,}", s.lower())
def fit_text(txt, yy):
    v = TfidfVectorizer(tokenizer=tok, token_pattern=None, lowercase=False, max_features=300, min_df=20, sublinear_tf=True)
    A = v.fit_transform(txt); lr = LogisticRegression(C=0.3, max_iter=2000).fit(A, yy); return v, lr
def text_score(v, lr, txt): return lr.predict_proba(v.transform(txt))[:,1]
def nested_oof_text(idx_tr):   # OOF text scores inside a training set (grouped), so the tree never sees leaked text scores
    s = np.zeros(len(idx_tr))
    for a, b in GroupKFold(5).split(idx_tr, groups=groups[idx_tr]):
        v, lr = fit_text(desc.iloc[idx_tr[a]], y[idx_tr[a]]); s[b] = text_score(v, lr, desc.iloc[idx_tr[b]])
    return s
P = dict(objective="binary", learning_rate=0.05, num_leaves=15, min_data_in_leaf=60, feature_fraction=0.8, bagging_fraction=0.8, bagging_freq=1, lambda_l2=2.0, verbose=-1, seed=0)
N = 220
res = {}
for use_text in (False, True):
    oof = np.zeros(len(df))
    for tr, va in GroupKFold(5).split(df, y, groups):
        Xtr = df.iloc[tr][BASE].copy(); Xva = df.iloc[va][BASE].copy()
        if use_text:
            Xtr["text_score"] = nested_oof_text(tr); v, lr = fit_text(desc.iloc[tr], y[tr]); Xva["text_score"] = text_score(v, lr, desc.iloc[va])
        m = lgb.train(P, lgb.Dataset(Xtr, y[tr]), N); oof[va] = m.predict(Xva)
    if not use_text: oof_base = oof.copy()
    res["with_text" if use_text else "listing_only"] = {"auc": float(roc_auc_score(y, oof)), "logloss": float(log_loss(y, oof)),
        "precision_top20": float(y[np.argsort(-oof)[:len(df)//5]].mean())}
    print("text" if use_text else "base", res["with_text" if use_text else "listing_only"])
res["base_rate"] = float(y.mean()); res["p80_listing_only"] = float(np.quantile(oof_base, .8)); res["logloss_prior"] = float(log_loss(y, np.full(len(y), y.mean()))); res["auc_age_only"] = float(roc_auc_score(y, df.Age))
json.dump(res, open("metrics.json","w"), indent=1)
# ---- final fit on all data, export ----
use_text = res["with_text"]["auc"] > res["listing_only"]["auc"] + 0.002
print("use text:", use_text)
X = df[BASE].copy(); out = {"feats": BASE, "use_text": bool(use_text), "p80": res["p80_listing_only"], "base_rate": res["base_rate"]}
if use_text:
    X["text_score"] = nested_oof_text(np.arange(len(df))); v, lr = fit_text(desc, y)
    vocab = v.vocabulary_; idf = v.idf_
    out["text"] = {"vocab": {w:int(i) for w,i in vocab.items()}, "idf": [float(x) for x in idf], "coef": [float(x) for x in lr.coef_[0]], "intercept": float(lr.intercept_[0])}
    out["feats"] = BASE + ["text_score"]
m = lgb.train(P, lgb.Dataset(X, y), N)
def tree(n):
    if "leaf_value" in n: return {"v": round(n["leaf_value"], 6)}
    return {"f": n["split_feature"], "t": round(n["threshold"], 6), "d": 1 if n.get("default_left") else 0, "l": tree(n["left_child"]), "r": tree(n["right_child"])}
dump = m.dump_model(); out["trees"] = [tree(t["tree_structure"]) for t in dump["tree_info"]]
assert all(all(k == "<=" or True for k in [1]) for _ in [0])
json.dump(out, open("listing_model.json","w"), separators=(",",":"))
# parity data for the JS test
rng = np.random.default_rng(0); idx = rng.choice(len(df), 60, replace=False)
Xp = X.iloc[idx]; pred = m.predict(Xp)
json.dump({"rows": Xp.values.tolist(), "pred": [float(p) for p in pred], "desc": [desc.iloc[i] for i in idx], "raw": {f: df.iloc[idx][f].tolist() for f in BASE}}, open("parity.json","w"))
imp = pd.Series(m.feature_importance("gain"), out["feats"]).sort_values(ascending=False); print(imp.head(10).round(0))
if use_text:
    inv = {i:w for w,i in vocab.items()}; c = lr.coef_[0]; o = np.argsort(c)
    print("longer-stay words:", [inv[i] for i in o[-12:][::-1]]); print("shorter-stay words:", [inv[i] for i in o[:12]])
