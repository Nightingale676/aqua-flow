# Connections and commissioning

| Device | Uno connection | Notes |
|---|---|---|
| Turbidity before | A0 | Analog output, common ground |
| Turbidity after | A1 | Analog output, common ground |
| TDS module | A2 | Analog output, common ground |
| pH module | A3 | Analog output, common ground |
| I2C LCD | SDA A4, SCL A5 | 0x27, hd44780 library |
| TCS34725 | SDA A4, SCL A5 | 0x29, Adafruit library |
| Relay input | D7 | Polarity must be verified |
| External white LED | Regulated supply through 220 ohm | No GPIO pin assigned |

Check the exact sensor breakout's supply and logic ratings. A bare TCS34725
requires compatible voltage/level shifting; do not assume every breakout is
5 V tolerant. Keep the shared I2C pull-up voltage compatible with both modules.
Keep analog signals within 0–5 V and verify the actual Uno ADC reference.

Do not power a 12 V pump from Uno pins. Use an appropriately rated relay module,
separate 12 V supply, suitable contact rating, fuse, transient suppression and
normally-open contacts so de-energized means stopped. Ground arrangement depends
on whether the module is genuinely isolated; follow its schematic. Provide a
hardware pull-up/down that maintains relay-off through reset and boot. Firmware
cannot guarantee this before its setup runs. Physical emergency shutoff, dry-run
and reservoir protection are required before unattended operation; this pin list
contains no level or flow sensor. Supervise all commissioning runs.

With pump power disconnected: confirm LCD and color addresses, collect raw
sensor voltages, verify relay off at startup/reset and active level. Then test
STOP, faults and timeout using a dummy load. Only then connect the pump under
supervision. PH_CALIBRATED, TDS_CALIBRATED, TURB_CALIBRATED and PUMP_COMMISSIONED default false.
The integrated LCD uses your original automatic I2C address detection.

Sensor placement assumption: pH and TDS are measured on the filtered sample,
matching the A1 turbidity used by inference. If those probes are upstream or in
a different sample vessel, collect a single matched sample before inference;
do not combine measurements from different water parcels or flow times.
