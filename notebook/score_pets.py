import json, os, numpy as np, pandas as pd, lightgbm as lgb
from sklearn.model_selection import GroupKFold
D="/home/claude/data/adopt"
df=pd.read_csv(f"{D}/train/train.csv")
def sent(pid):
    p=f"{D}/train_sentiment/{pid}.json"
    if not os.path.exists(p): return (np.nan,np.nan,0)
    j=json.load(open(p))["documentSentiment"]; return (j["score"],j["magnitude"],1)
s=np.array([sent(p) for p in df.PetID]); df["sent_score"],df["sent_mag"],df["has_sent"]=s[:,0],s[:,1],s[:,2]
d=df.Description.fillna(""); df["desc_len"]=d.str.len(); df["desc_words"]=d.str.split().str.len()
df["has_name"]=df.Name.notna().astype(int); df["rescuer_count"]=df.groupby("RescuerID").PetID.transform("count"); df["free"]=(df.Fee==0).astype(int)
F=["Type","Age","Breed1","Breed2","Gender","Color1","Color2","Color3","MaturitySize","FurLength","Vaccinated","Dewormed","Sterilized","Health","Quantity","Fee","State","VideoAmt","PhotoAmt","sent_score","sent_mag","has_sent","desc_len","desc_words","has_name","rescuer_count","free"]
X=df[F].copy(); 
for c in ["Breed1","Breed2","State","Color1"]: X[c]=X[c].astype("category")
y=(df.AdoptionSpeed==4).astype(int).values
P=dict(objective="binary",learning_rate=0.03,num_leaves=31,min_data_in_leaf=40,feature_fraction=0.8,bagging_fraction=0.8,bagging_freq=1,lambda_l2=1.0,verbose=-1,seed=0)
oof=np.zeros(len(df)); its=[]
for tr,va in GroupKFold(5).split(X,y,df.RescuerID):
    m=lgb.train(P,lgb.Dataset(X.iloc[tr],y[tr]),2000,valid_sets=[lgb.Dataset(X.iloc[va],y[va])],callbacks=[lgb.early_stopping(100,verbose=False)])
    oof[va]=m.predict(X.iloc[va],num_iteration=m.best_iteration); its.append(m.best_iteration)
from sklearn.metrics import roc_auc_score
thr=float(np.quantile(oof,0.8)); print("binary AUC",roc_auc_score(y,oof),"top-20% threshold",thr)
final=lgb.train(P,lgb.Dataset(X,y),int(np.mean(its)))
base=df[F].median(numeric_only=True)
def row(**k):
    r=base.copy()
    for a,b in k.items(): r[a]=b
    return r
pets={
 "Mochi": row(Type=2,Age=24,Breed1=299,Breed2=0,Gender=2,Color1=1,Color2=7,Color3=0,MaturitySize=2,FurLength=1,Vaccinated=1,Dewormed=1,Sterilized=1,Health=1,Quantity=1,Fee=0,PhotoAmt=4,desc_len=120,desc_words=20,rescuer_count=3,free=1),
 "Bobo": row(Type=1,Age=72,Breed1=307,Breed2=0,Gender=1,Color1=2,Color2=0,Color3=0,MaturitySize=3,FurLength=1,Vaccinated=2,Dewormed=1,Sterilized=2,Health=2,Quantity=1,Fee=0,PhotoAmt=1,desc_len=90,desc_words=15,rescuer_count=1,free=1),
 "Kiki": row(Type=2,Age=4,Breed1=266,Breed2=0,Gender=2,Color1=7,Color2=0,Color3=0,MaturitySize=1,FurLength=2,Vaccinated=2,Dewormed=1,Sterilized=2,Health=1,Quantity=1,Fee=0,PhotoAmt=5,desc_len=150,desc_words=26,rescuer_count=2,free=1),
 "Pip": row(Type=1,Age=18,Breed1=307,Breed2=0,Gender=1,Color1=1,Color2=2,Color3=0,MaturitySize=2,FurLength=1,Vaccinated=2,Dewormed=2,Sterilized=2,Health=1,Quantity=1,Fee=0,PhotoAmt=0,desc_len=40,desc_words=7,rescuer_count=1,free=1),
}
out={}
for k,r in pets.items():
    x=pd.DataFrame([r])[F]
    for c in ["Breed1","Breed2","State","Color1"]: x[c]=pd.Categorical(x[c],categories=X[c].cat.categories)
    out[k]=round(float(final.predict(x)[0]),3)
print(out)
json.dump({"threshold":round(thr,3),"base_rate":round(float(y.mean()),3),"risk":out,"auc":round(float(roc_auc_score(y,oof)),3)},open("widget/risk.json","w"),indent=1)
