"""Experimental colorimetry and titration helpers. No assay is enabled in firmware."""
import argparse,json
from pathlib import Path
import numpy as np,pandas as pd,joblib
from sklearn.linear_model import LinearRegression,LogisticRegression
from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import mean_absolute_error,mean_squared_error,classification_report

def absorbance(df):
    raw=df[['r','g','b','clear','blank_r','blank_g','blank_b','blank_clear']].to_numpy(float)
    if not np.isfinite(raw).all() or (raw<=0).any():
        raise ValueError('All optical channels and blanks must be finite and positive')
    sample=df[['r','g','b']].to_numpy(float)/df[['clear']].to_numpy(float)
    blank=df[['blank_r','blank_g','blank_b']].to_numpy(float)/df[['blank_clear']].to_numpy(float)
    if not np.isfinite(sample).all() or not np.isfinite(blank).all() or (sample<=0).any() or (blank<=0).any():
        raise ValueError('Invalid optical signal; exclude saturated, dark and unblanked samples')
    return -np.log10(sample/blank)

def concentration(sample_ml,titrant_ml,blank_ml,titrant_mol_l,molar_mass,ratio=1):
    if sample_ml<=0 or titrant_ml<blank_ml or blank_ml<0 or titrant_mol_l<=0 or ratio<=0:
        raise ValueError('Invalid titration quantities')
    # ratio = moles analyte / mole titrant; result is mg/L of specified analyte.
    return (titrant_ml-blank_ml)*titrant_mol_l*ratio*molar_mass*1000/sample_ml

def main():
    p=argparse.ArgumentParser();p.add_argument('mode',choices=['fluoride','endpoint'])
    p.add_argument('csv');p.add_argument('output');a=p.parse_args()
    df=pd.read_csv(a.csv)
    if df.group_id.nunique()<5: raise ValueError('Need at least five independent experimental batches')
    if (df[['r','g','b','clear','blank_r','blank_g','blank_b','blank_clear']]>=65535).any().any():
        raise ValueError('Saturated channels; adjust gain/exposure and recollect')
    if df.group_id.isna().any() or df.analyte.nunique()!=1:
        raise ValueError('Use one assay and explicit independent batch IDs')
    X=absorbance(df)
    train,test=next(GroupShuffleSplit(n_splits=1,test_size=.25,random_state=42).split(X,groups=df.group_id))
    if a.mode=='fluoride':
        if set(df.analyte)!= {'fluoride'}: raise ValueError('Use fluoride assay references only')
        y=pd.to_numeric(df.reference_mg_l,errors='raise').to_numpy()
        if not np.isfinite(y).all() or (y<0).any(): raise ValueError('Invalid reference concentrations')
        model=LinearRegression().fit(X[train],y[train]);pred=model.predict(X[test])
        report={'mae_mg_l':mean_absolute_error(y[test],pred),'rmse_mg_l':float(np.sqrt(mean_squared_error(y[test],pred)))}
    else:
        # Add endpoint column with independently observed 0/1 labels to template.
        y=df.endpoint.to_numpy()
        if set(y[train])!={0,1} or set(y[test])!={0,1}: raise ValueError('Both endpoint classes needed in each split')
        model=LogisticRegression().fit(X[train],y[train])
        report=classification_report(y[test],model.predict(X[test]),output_dict=True,zero_division=0)
    joblib.dump({'model':model,'input':'blank-normalized absorbance RGB','mode':a.mode,
                 'min':X[train].min(axis=0),'max':X[train].max(axis=0)},a.output)
    Path(a.output+'.json').write_text(json.dumps(report,indent=2))
    print('Experimental calibration only; validate on new batches before use.')
if __name__=='__main__': main()
