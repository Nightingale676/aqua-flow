"""Capture matched sample readings; never assigns concern labels or pump commands."""
import argparse,csv
from datetime import datetime,timezone
FIELDS=['device_ms','v_before','v_after','v_tds','v_ph','ph','tds_est_ppm','after_ntu','sensor_fault','ph_calibrated','tds_calibrated','turb_calibrated','tds_units_verified','r','g','b','clear','color_ok']
IDENTITY=['received_utc','sample_id','group_id','calibration_id']
def parse_record(line):
    parts=line.strip().split(',')
    if parts[0]!='WQ1': return None
    if len(parts)!=len(FIELDS)+1: raise ValueError('Malformed WQ1 record')
    values=parts[1:]
    for value in values: float(value)  # NaN retained as missing, not replaced.
    return dict(zip(FIELDS,values))
def main():
    import serial
    p=argparse.ArgumentParser()
    p.add_argument('port');p.add_argument('output')
    for key in ['sample-id','group-id','calibration-id']: p.add_argument('--'+key,required=True)
    a=p.parse_args()
    # Exclusive create protects earlier sessions. USB opening may reset the Uno.
    with open(a.output,'x',newline='') as file, serial.Serial(a.port,9600,timeout=2) as device:
        writer=csv.DictWriter(file,fieldnames=IDENTITY+FIELDS);writer.writeheader();file.flush()
        print('Recording; wait for settled readings. Ctrl+C stops. No pump commands are sent.')
        try:
            while True:
                try: record=parse_record(device.readline().decode('ascii',errors='replace'))
                except ValueError:
                    print('Skipped malformed record');continue
                if record is None: continue
                record.update(received_utc=datetime.now(timezone.utc).isoformat(),sample_id=a.sample_id,group_id=a.group_id,calibration_id=a.calibration_id)
                writer.writerow(record);file.flush()
                print(record['received_utc'],'pH',record['ph'],'TDS estimate',record['tds_est_ppm'],'NTU',record['after_ntu'],'fault',record['sensor_fault'])
        except KeyboardInterrupt: print('Saved session.')
if __name__=='__main__': main()
