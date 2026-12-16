# Simple website layout

Aqua Flow now opens on **Readings**, with no automatic demonstration numbers.
Connect Arduino, inspect the three measurement cards, and optionally record a
sample. Recordings retain all original values, flags, notes and CSV fields.

- **Readings:** USB connection, pH/TDS/outlet measurement, sample name, optional
  notes, Start/Stop/Download. Technical voltages, pump telemetry, graphs, imported
  files and example values are available in closed optional sections.
- **Calibrate:** the existing reference-capture assistant. Only the fields for
  the selected reference step are shown. Generated code and capture logs are
  tucked under review details. Physical reference standards remain necessary.
- **AI training:** normal baseline recording and fitting, with backups and model
  evaluation under optional details. Existing baseline storage is preserved.
- **Help:** three startup checks, with hardware and research information available
  when needed.

Sample/session IDs are populated for convenience, not generated sensor data.
Default recording batch IDs group samples by UTC date, conservatively keeping
same-day related readings together. Change them under More recording options
when appropriate; related samples across days still require the same real source
or batch group. Automatically named AI sessions do not establish independence.

No simulation runs initially. **Show example readings** explicitly switches to
labelled demonstration mode. Model training and recording still use physical
USB events only. Fault guidance remains visible on the main page; detailed fault
and calibration flags are in Sensor details. No fault checks, scientific data
requirements, calibration flags, serial behavior or pump control were bypassed.

Twenty-one software tests passed, including no simulated readings at startup,
recorded CSV compatibility, task navigation and reference-field visibility.
Browser preview failed because the computer-use helper could not start (missing
path), so visual browser QA remains pending. Physical validation remains pending.
