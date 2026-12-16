"""Record the Arduino stream; sample identities and laboratory labels are added separately."""
import argparse,csv,time
import serial
p=argparse.ArgumentParser();p.add_argument('port');p.add_argument('output');a=p.parse_args()
with serial.Serial(a.port,9600,timeout=2) as device, open(a.output,'x',newline='') as file:
    writer=csv.writer(file);writer.writerow(['received_unix','serial_record'])
    try:
        while True:
            row=device.readline().decode('ascii',errors='replace').strip()
            if row: writer.writerow([time.time(),row]);file.flush()
    except KeyboardInterrupt: pass
