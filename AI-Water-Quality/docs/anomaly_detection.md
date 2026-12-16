# Sensor anomaly detection

This is a separate browser-side novelty model. The Arduino water-concern
classifier remains untrained. No hardware baseline, field accuracy or chemical
concentration has been inferred from test fixtures.

## First use

1. Refresh the website in desktop Chrome/Edge. Close Serial Monitor, connect the
   Uno and wait for live readings.
2. Repair any existing sensor fault. A near-zero pH input or invalid pH estimate
   must be investigated before teaching the system normal behavior. The firmware
   fault flag takes priority. Raw-voltage anomaly monitoring does not require
   conversion to accurate pH/NTU, but it does require working sensors and wiring.
3. Open **Collect a normal baseline & train**. Confirm the probes are immersed,
   wiring checked and equipment operating normally. Normal operation is not
   equivalent to potable water.
4. Enter a normal-run/batch ID and click Record normal run. Save after at least
   30 valid readings spanning 60 seconds. Samples must be at least 1 second
   apart and no more than 12 seconds apart. At the normal ~2-second sensor rate,
   allow a little over a minute. A run automatically saves at 120 valid records.
5. Repeat for at least three separate representative runs (maximum six saved).
   Use separate physical runs/days or conditions as appropriate. Merely assigning
   consecutive parts of one recording different IDs does not create independent
   evidence. Do not include deliberate faults as normal. Discard questionable
   recordings instead of fitting over them.
6. Click Train baseline model. Earlier runs fit the model; the final complete
   run calibrates its novelty threshold. This calibration run is NOT a test set.
7. Continue live collection. The card shows Usual pattern, Checking change or
   Unusual pattern. Three consecutive above-threshold readings are required for
   the pattern alert. Single unusual values remain visible as checking states.
   Faults, stale data, resets and source changes reset the persistence counter.
8. Download a baseline backup. Saved runs remain in localStorage when available,
   but the model must be explicitly retrained after page reload. Hosted and local
   websites have different browser storage. Loading a backup validates its
   schema and requires retraining; it does not establish collection provenance.

There are no serial writes, pump commands or firmware changes for this feature.
The Uno keeps its original logic; inference and fitting run on the browser's
computer, not on the Uno. Closing the page stops anomaly monitoring.

## Model

Features are A0 inlet turbidity voltage, A1 outlet turbidity voltage, A2 TDS
voltage and A3 pH voltage. Robust scaling uses the fitting runs' median and
interquartile range with a 0.01 V scale floor to avoid division by zero and
excessive sensitivity below a small ADC-scale variation. A five-nearest-neighbor
novelty score is computed as the fifth-smallest root-mean-square standardized
voltage distance to fitting observations. This learns joint neighborhoods of
normal signals rather than converting voltage into water-quality labels.

The threshold is the greater of 0.5 standardized distance and the 95th percentile
of scores on the final normal run. These engineering choices must be evaluated
on actual separate recordings. The score is not a probability. This model may
flag unfamiliar but normal sample changes, miss changes within its baseline,
and learn an unrepresentative or faulty baseline if the human review is poor.
It does not diagnose fault causes, prove sensor accuracy or identify contaminants.
It does not model drift rate or predict filter lifetime.

## Experimental validation

Record new runs outside the baseline. Use independently observed equipment
conditions to label each record's expected_pattern as usual/unusual. Keep an
experiment log with procedure, observer, timestamps and reason for labels.
For ordinary variation include representative different samples, operating
conditions and sessions. For unusual behavior use supervised, safe changes to
measurement conditions; do not expose powered electronics to liquid or operate
a pump dry. Record wiring challenges only with power disconnected when making
connections. Hardware-fault rows are excluded from novelty evaluation and counted
separately; they cannot inflate learned-model detection rates.

Copy a real collector CSV, add expected_pattern and retain its group_id. Use
group IDs different from EVERY baseline-run ID. Both usual and unusual valid
records are needed. Upload to **Evaluate against separately labelled recordings**.
The report contains per-record precision/recall/F1, accuracy and confusion counts,
plus excluded fault counts. It uses the raw novelty threshold; it does not score
the live three-reading persistence policy. Consecutive readings are correlated,
so these exploratory metrics cannot establish independent sample accuracy.
Evaluate multiple independent runs and false alarms before making any field
performance claim. No real report is generated until real labelled data exists.

## Software checks

From website:

```powershell
node --check dist/anomaly.js
node --check dist/anomaly-ui.js
node --test tests/anomaly.test.cjs tests/serial.test.cjs
```

The 12 tests use temporary/in-memory software fixtures, not training datasets or
real evaluation evidence. They cover split isolation, novelty behavior, constant
baselines, hardware-fault exclusion, UI recording/training, stale-data handling
and the existing USB behavior. Physical field validation and browser visual QA
remain pending.
