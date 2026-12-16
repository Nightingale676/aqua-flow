"""Fit a local linear sensor conversion; requires independent validation groups."""
import argparse,json
from pathlib import Path
import numpy as np,pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import mean_absolute_error
p=argparse.ArgumentParser();p.add_argument('csv');p.add_argument('channel',choices=['ph','tds','turb_before','turb_after']);p.add_argument('output');a=p.parse_args()
df=pd.read_csv(a.csv);df=df[df.channel==a.channel].copy()
unit={'ph':'pH','tds':'mg/L','turb_before':'NTU','turb_after':'NTU'}[a.channel]
if df.empty or set(df.reference_unit)!={unit} or df.group_id.isna().any() or df.group_id.nunique()<5:
    raise ValueError('Require verified units and at least five independent calibration groups')
x=df[['voltage']].to_numpy(float);y=df.reference_value.to_numpy(float)
if not np.isfinite(x).all() or not np.isfinite(y).all() or (x<0).any() or (x>5).any():
    raise ValueError('Nonfinite data or voltage outside Uno input range')
train,test=next(GroupShuffleSplit(n_splits=1,test_size=.25,random_state=42).split(x,groups=df.group_id))
if np.unique(x[train]).size<3: raise ValueError('Need at least three distinct training reference voltages')
model=LinearRegression().fit(x[train],y[train]);pred=model.predict(x[test])
report={'channel':a.channel,'unit':unit,'slope':float(model.coef_[0]),'intercept':float(model.intercept_),
        'train_min_v':float(x[train].min()),'train_max_v':float(x[train].max()),
        'validation_mae':float(mean_absolute_error(y[test],pred)),
        'validation_max_absolute_error':float(np.abs(y[test]-pred).max()),
        'status':'Candidate local linear fit; inspect residuals, temperature and range before enabling firmware.'}
Path(a.output).write_text(json.dumps(report,indent=2))
pd.DataFrame({'voltage':x[test,0],'reference':y[test],'predicted':pred,'residual':y[test]-pred}).to_csv(a.output+'.residuals.csv',index=False)
print(json.dumps(report,indent=2))
