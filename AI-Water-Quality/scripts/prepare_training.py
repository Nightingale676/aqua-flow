"""Aggregate technical repeats and join separately reviewed reference labels."""
import argparse,csv,math,statistics
from pathlib import Path

def build(paths,labels):
    grouped={}
    for path in paths:
        with open(path,newline='',encoding='utf-8-sig') as file:
            for row in csv.DictReader(file): grouped.setdefault(row['sample_id'],[]).append(row)
    result=[]
    for sample,rows in grouped.items():
        if sample not in labels: raise ValueError(f'{sample}: no independent label supplied')
        label=labels[sample]
        if label['concern'] not in ['low','moderate','high'] or any(not label.get(k,'').strip() for k in ['label_source','reviewer','reviewed_at','reference_report_path']):
            raise ValueError(f'{sample}: incomplete laboratory review')
        if not Path(label['reference_report_path']).is_file(): raise ValueError(f'{sample}: reference report missing')
        for key in ['group_id','calibration_id']:
            if len({r[key] for r in rows})!=1 or not rows[0][key].strip(): raise ValueError(f'{sample}: inconsistent {key}')
        valid=[]
        for row in rows:
            ready=row['sensor_fault']=='0' and all(row[k]=='1' for k in ['ph_calibrated','tds_calibrated','turb_calibrated','tds_units_verified'])
            values=[float(row[k]) for k in ['ph','tds_est_ppm','after_ntu']]
            if ready and all(math.isfinite(v) for v in values) and 0<=values[0]<=14 and min(values[1:])>=0: valid.append(values)
        if len(valid)<10: raise ValueError(f'{sample}: need at least 10 calibrated, valid records')
        med=[statistics.median(v[i] for v in valid) for i in range(3)]
        result.append(dict(sample_id=sample,group_id=rows[0]['group_id'],collected_at=min(r['received_utc'] for r in rows),ph=med[0],tds_mg_l=med[1],turbidity_ntu=med[2],concern=label['concern'],label_source=label['label_source'],calibration_id=rows[0]['calibration_id']))
    return result

def main():
    p=argparse.ArgumentParser();p.add_argument('--sessions',nargs='+',required=True);p.add_argument('--labels',required=True);p.add_argument('--output',required=True);a=p.parse_args()
    with open(a.labels,newline='',encoding='utf-8-sig') as file: label_rows=list(csv.DictReader(file))
    labels={row['sample_id']:row for row in label_rows}
    if len(labels)!=len(label_rows): raise ValueError('Duplicate reference labels')
    rows=build(a.sessions,labels)
    if not rows: raise ValueError('No samples')
    with open(a.output,'x',newline='') as file:
        writer=csv.DictWriter(file,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
    print(f'Saved {len(rows)} aggregated samples; labels were supplied, not inferred.')
if __name__=='__main__': main()
