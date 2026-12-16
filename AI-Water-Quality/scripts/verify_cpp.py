"""Compile exported inference and compare with sklearn, including split boundaries."""
import argparse, subprocess, tempfile
from pathlib import Path
import joblib, numpy as np, pandas as pd
ROOT=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--compiler',default='g++');a=p.parse_args()
artifact=joblib.load(ROOT/'models/model.joblib')
model=artifact['pipeline']; ranges=np.asarray(artifact['ranges'],dtype=np.float32)
x=pd.read_csv(ROOT/'reports/parity_samples.csv').to_numpy(dtype=np.float32)
mid=ranges.mean(axis=1); extra=[mid.copy()]
for f,t in zip(model[-1].tree_.feature,model[-1].tree_.threshold):
    if f<0: continue
    for v in [np.nextafter(np.float32(t),np.float32(-np.inf)),np.float32(t),np.nextafter(np.float32(t),np.float32(np.inf))]:
        row=mid.copy();row[f]=v;extra.append(row)
for i in range(3):
    for v in [np.nan,np.inf,-np.inf,ranges[i,0],ranges[i,1],np.nextafter(ranges[i,0],np.float32(-np.inf)),np.nextafter(ranges[i,1],np.float32(np.inf))]:
        row=mid.copy();row[i]=v;extra.append(row)
x=np.vstack([x,extra]).astype(np.float32)
valid=np.isfinite(x).all(axis=1)&(x>=ranges[:,0]).all(axis=1)&(x<=ranges[:,1]).all(axis=1)
expected=np.full(len(x),-1,dtype=int)
expected[valid]=model.predict(pd.DataFrame(x[valid],columns=artifact['features']))
def literal(v):
    if np.isnan(v): return 'NAN'
    if np.isposinf(v): return 'INFINITY'
    if np.isneginf(v): return '-INFINITY'
    return f'{float(v):.9e}f'
with tempfile.TemporaryDirectory() as tmp:
    tmp=Path(tmp)
    header=(ROOT/'models/water_model.h').as_posix()
    code=f'#include <cstdio>\n#include "{header}"\nint main() {{\n'
    for row in x: code+='printf("%d\\n",waterPredict('+','.join(map(literal,row))+'));\n'
    code+='}\n';(tmp/'check.cpp').write_text(code)
    subprocess.run([a.compiler,'-std=c++11',str(tmp/'check.cpp'),'-o',str(tmp/'check.exe')],check=True)
    actual=np.array(list(map(int,subprocess.check_output([str(tmp/'check.exe')],text=True).split())))
    np.testing.assert_array_equal(actual,expected)
    print(f'PASS: {len(x)} Python/C++ predictions, including boundaries and abstentions')
