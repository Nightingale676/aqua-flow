"""Train on independently labelled observations; grouped split before preprocessing."""
import argparse, hashlib, json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from sklearn.impute import SimpleImputer
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import StratifiedGroupKFold, GridSearchCV
from sklearn.tree import DecisionTreeClassifier, plot_tree
from sklearn.ensemble import RandomForestClassifier
from sklearn.dummy import DummyClassifier
from sklearn.metrics import classification_report, ConfusionMatrixDisplay

ROOT = Path(__file__).resolve().parents[1]
FEATURES = ['ph', 'tds_mg_l', 'turbidity_ntu']
LABELS = ['low', 'moderate', 'high']

def export(model, ranges, path):
    tree = model[-1].tree_
    lines = ['#pragma once', '#include <math.h>', '#define WATER_MODEL_TRAINED 1',
             'inline int waterPredict(float ph, float tds, float turbidity) {',
             '  float x[3] = {ph, tds, turbidity};']
    # Firmware abstains on missing / out-of-distribution values. Training imputation
    # is retained for offline experiments but never hides hardware faults.
    for i, (lo, hi) in enumerate(ranges):
        lines.append(f'  if (!isfinite(x[{i}]) || x[{i}] < {float(lo):.9e}f || x[{i}] > {float(hi):.9e}f) return -1;')
    def walk(node, depth):
        pad = '  ' * depth
        if tree.children_left[node] == tree.children_right[node]:
            label = int(model[-1].classes_[np.argmax(tree.value[node][0])])
            return [f'{pad}return {label};']
        # AVR float is binary32. Explicit quantization also used by parity checker.
        threshold = float(np.float32(tree.threshold[node]))
        return ([f'{pad}if (x[{tree.feature[node]}] <= {threshold:.9e}f) {{'] +
                walk(tree.children_left[node], depth+1) + [pad+'} else {'] +
                walk(tree.children_right[node], depth+1) + [pad+'}'])
    lines += walk(0, 1) + ['}']
    path.write_text('\n'.join(lines)+'\n')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('csv', type=Path)
    ap.add_argument('--provenance', type=Path, required=True,
                    help='JSON with label_definition, source, units and independent_labels=true')
    args = ap.parse_args()
    meta = json.loads(args.provenance.read_text())
    if meta.get('independent_labels') is not True or not all(meta.get(k) for k in ['label_definition','source','units']):
        raise ValueError('Document independent labels, source and verified units first.')
    if meta['units'] != {'ph':'pH', 'tds_mg_l':'mg/L', 'turbidity_ntu':'NTU'}:
        raise ValueError('Units must match firmware: pH, mg/L and NTU.')
    df = pd.read_csv(args.csv)
    required = FEATURES + ['sample_id','group_id','concern','label_source']
    if df[required].empty or df[['sample_id','group_id','concern','label_source']].isna().any().any():
        raise ValueError('Missing sample identities, labels or label provenance')
    if df.sample_id.duplicated().any():
        raise ValueError('Duplicate sample IDs; aggregate technical repeats first')
    if set(df.concern) != set(LABELS):
        raise ValueError('All three independently defined concern classes are required')
    X = df[FEATURES].apply(pd.to_numeric, errors='raise')
    if np.isinf(X.to_numpy()).any() or (X.ph.dropna().lt(0) | X.ph.dropna().gt(14)).any() or X[FEATURES[1:]].lt(0).any().any():
        raise ValueError('Invalid physical values')
    # Exact repeated feature vectors across groups can leak; reject for review.
    if X.duplicated().any():
        raise ValueError('Repeated feature vectors: resolve duplicate samples before splitting')
    y = df.concern.map(dict(zip(LABELS, range(3))))
    groups = df.group_id
    outer = StratifiedGroupKFold(5, shuffle=True, random_state=42)
    train, test = next(outer.split(X, y, groups))
    for idx in [train, test]:
        if set(y.iloc[idx]) != {0,1,2}: raise ValueError('Insufficient independent groups per class')
    if X.iloc[train].isna().all().any(): raise ValueError('All-missing training feature')
    cv = list(StratifiedGroupKFold(3, shuffle=True, random_state=43).split(X.iloc[train], y.iloc[train], groups.iloc[train]))
    for a,b in cv:
        if set(y.iloc[train].iloc[a]) != {0,1,2} or set(y.iloc[train].iloc[b]) != {0,1,2}:
            raise ValueError('Collect more independent groups for nested validation')
    report_dir = ROOT/'reports'; report_dir.mkdir(exist_ok=True)
    out = {}
    fitted = {}
    specs = {
        'baseline': (DummyClassifier(strategy='most_frequent'), {}),
        'tree': (DecisionTreeClassifier(random_state=42, class_weight='balanced'),
                 {'decisiontreeclassifier__max_depth':[2,3,4], 'decisiontreeclassifier__min_samples_leaf':[5,10,20]}),
        'forest': (RandomForestClassifier(n_estimators=200, random_state=42, class_weight='balanced', n_jobs=-1),
                   {'randomforestclassifier__max_depth':[3,6], 'randomforestclassifier__min_samples_leaf':[5,10]})}
    for name,(estimator, grid) in specs.items():
        search = GridSearchCV(make_pipeline(SimpleImputer(strategy='median'), estimator), grid, cv=cv, scoring='f1_macro')
        search.fit(X.iloc[train], y.iloc[train])
        model = search.best_estimator_; fitted[name] = model
        if name == 'tree':
            model[-1].tree_.threshold[:] = model[-1].tree_.threshold.astype(np.float32).astype(np.float64)
        pred = model.predict(X.iloc[test])
        out[name] = {'cv_macro_f1':search.best_score_, 'parameters':search.best_params_,
                     'test':classification_report(y.iloc[test], pred, labels=[0,1,2], target_names=LABELS, output_dict=True, zero_division=0)}
        ConfusionMatrixDisplay.from_predictions(y.iloc[test], pred, labels=[0,1,2], display_labels=LABELS)
        plt.savefig(report_dir/f'{name}_confusion.png'); plt.close()
        if name != 'baseline':
            plt.bar(FEATURES, model[-1].feature_importances_); plt.ylabel('Impurity importance (can be biased)')
            plt.tight_layout(); plt.savefig(report_dir/f'{name}_importance.png'); plt.close()
    tree = fitted['tree']
    plt.figure(figsize=(20,10)); plot_tree(tree[-1],feature_names=FEATURES,class_names=LABELS,filled=True)
    plt.savefig(report_dir/'tree.png'); plt.close()
    X.hist(); plt.tight_layout(); plt.savefig(report_dir/'distributions.png'); plt.close()
    X.describe().to_csv(report_dir/'descriptive_statistics.csv')
    X.isna().mean().to_csv(report_dir/'missing_fraction.csv')
    ranges = [(float(X.iloc[train][f].min()), float(X.iloc[train][f].max())) for f in FEATURES]
    # Quantize stored thresholds so sklearn and AVR use identical comparisons.
    tree[-1].tree_.threshold[:] = tree[-1].tree_.threshold.astype(np.float32).astype(np.float64)
    for feature, threshold in zip(tree[-1].tree_.feature, tree[-1].tree_.threshold):
        if feature >= 0 and not np.isfinite(threshold): raise ValueError('Invalid threshold')
    joblib.dump({'pipeline':tree, 'ranges':ranges, 'features':FEATURES},ROOT/'models/model.joblib')
    export(tree, ranges, ROOT/'models/water_model.h')
    X.iloc[test].dropna().to_csv(report_dir/'parity_samples.csv',index=False)
    out['provenance'] = meta
    out['sha256'] = hashlib.sha256(args.csv.read_bytes()).hexdigest()
    out['split'] = {'train_groups':sorted(map(str,set(groups.iloc[train]))), 'test_groups':sorted(map(str,set(groups.iloc[test])))}
    out['deployment'] = 'Tree selected for bounded depth; pending parity, AVR compilation, calibration and independent field validation. Do not certify drinking safety.'
    (report_dir/'metrics.json').write_text(json.dumps(out,indent=2))
    print('Reports generated. Run verify_cpp.py before copying header into sketch.')
if __name__ == '__main__': main()
