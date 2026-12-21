import numpy as np, json
from botgen import *
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import roc_auc_score
TRAIN = ["fast_script","slow_script","card_testing"]
Xtr,ytr,_ = make(6000, TRAIN, 2000, 0); Xva,yva,kva = make(3000, KINDS, 600, 1)   # validation includes the unseen "mimic" bots
sc = StandardScaler().fit(Xtr); lr = LogisticRegression(C=1.0, max_iter=2000).fit(sc.transform(Xtr), ytr)
gb = HistGradientBoostingClassifier(max_iter=150, random_state=0).fit(Xtr, ytr)
def rules(X):   # the v0 widget rules: honeypot, or >4 gifts, or min gap under 1s
    return ((X[:,10]==1) | (np.expm1(X[:,7])>4) | (np.expm1(X[:,1])<1000)).astype(float)
P = {"rules (v0)": rules(Xva), "logistic": lr.predict_proba(sc.transform(Xva))[:,1], "gradient boosting": gb.predict_proba(Xva)[:,1]}
def report(name, p, thr):
    out = {}
    h = kva=="human"; out["false-block rate (humans)"] = float((p[h]>=thr).mean())
    for k in KINDS: out[f"caught: {k}"] = float((p[kva==k]>=thr).mean())
    return out
for n,p in P.items():
    thr = .5
    print(n, "AUC (all bots)", round(roc_auc_score(yva,p),3) if n!="rules (v0)" else "-", {k:round(v,3) for k,v in report(n,p,thr).items()})
# operating point: pick threshold so humans are falsely blocked <=1%
p = P["logistic"]; thr = float(np.quantile(p[kva=="human"], .99)); print("logistic thr@1%FPR", round(thr,3), {k:round(v,3) for k,v in report("lr",p,thr).items()})
json.dump({"feats":BFEATS,"mean":sc.mean_.tolist(),"scale":sc.scale_.tolist(),"coef":lr.coef_[0].tolist(),"intercept":float(lr.intercept_[0]),"block_threshold":round(thr,3)}, open("bot_model.json","w"), indent=1)
