# AI Water Quality

Offline Arduino Uno monitoring with a bounded decision tree training pipeline and
optional chemical assay research tools. Integrated with your supplied mini_project.ino. An exact archival copy is in
arduino/original/mini_project; the OneDrive original is unchanged. This is a commissioning scaffold, not a calibrated
instrument or drinking-water safety certificate.

Current state: **untrained, uncalibrated, pump disabled**. No real evaluation scores
are available. Missing prerequisites: independently labelled samples, physical
calibration, a full Python environment, a C++ compiler and Arduino CLI. A local portable
Python runtime in .tools was used for syntax checks; it has no ML packages. See reports/status.md.

## Hardware

See docs/wiring.md before powering the pump. Open
`arduino/WaterQuality/WaterQuality.ino` in Arduino IDE. Install **hd44780 by Bill
Perry** and **Adafruit TCS34725** (plus its dependencies), choose Arduino Uno.
Keep Arduino AVR Boards current enough for `Wire.setWireTimeout` support.

The initial sketch streams raw voltages and RGB/clear at 9600 baud. Invalid or
uncalibrated measurements cannot start the pump. LCD rotates pH/TDS, before/after
turbidity, concern and recommendations. Chemical concentrations are not displayed.

## Python setup (PowerShell, from this folder)

Install Python 3.11 or 3.12 first, then:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts/collect_serial.py COM3 data/session.csv
.\.venv\Scripts\python.exe -m jupyterlab notebooks/eda.ipynb
```

Adapt COM3 to your board. Serial collection never sends pump commands. Stop with
Ctrl+C. Each output path must be new to preserve prior sessions.

## Data and training

Read docs/dataset_research.md and docs/experimental_validation.md. Populate
`data/samples_template.csv` using real calibrated observations, independent lab
labels and group IDs. Technical repeats and before/after pairs must stay within a
single source/batch group. Never manufacture three classes from a binary target.

Copy `data/provenance_template.json` to `data/provenance.json`, fill every field,
and only mark independent_labels true when the documented protocol warrants it.

```powershell
.\.venv\Scripts\python.exe scripts/train.py data/samples.csv --provenance data/provenance.json
.\.venv\Scripts\python.exe scripts/verify_cpp.py --compiler g++
Copy-Item models/water_model.h arduino/WaterQuality/water_model.h
```

Training uses grouped outer holdout, inner grouped hyperparameter search and
training-fold median imputation. It compares a majority baseline, depth 2–4 tree,
and random forest, with accuracy, per-class precision/recall/F1, macro averages,
confusion plots, distributions and feature importance. A depth-limited tree is
exported for Uno; forest results are a comparison, not the deployment choice.
Do not repeatedly tune on the outer test set. Keep a separate prospective field
set for final approval. Reject a model that does not outperform baseline or has
unacceptable high-concern recall, even if it is small enough for Uno.

Parity checks test held-out complete rows, float32 split boundaries, invalid
inputs and range abstentions. Copy the header only after parity succeeds.
Imputation is offline only: firmware abstains on faults and missing/out-of-range
values. The learned training range is not a validated operating envelope.

## Arduino verification and commissioning

```powershell
arduino-cli core install arduino:avr
arduino-cli lib install hd44780 "Adafruit TCS34725"
arduino-cli compile --fqbn arduino:avr:uno arduino/WaterQuality
```

Inspect flash and SRAM output: Uno has 32 KB flash (bootloader reduces usable
sketch space) and 2 KB SRAM. Allow stack/heap headroom; the compiler's static SRAM
figure alone cannot establish runtime safety. Libraries dominate this scaffold's
memory use; no measured size is claimed. Confirm compilation and bench operation
before upload, using Arduino IDE or your board's actual port.

The integration retains your 30-reading averages, pH two-point conversion,
temperature-compensated TDS polynomial and separate turbidity calibrations. The
original constants are now in config.h. Keep TDS labelled estimated ppm until
its units have been validated against the model's mg/L inputs. The temperature
remains a fixed 25 C assumption, not a measured temperature.

Verify calibration and set PH_CALIBRATED, TDS_CALIBRATED, TURB_CALIBRATED and
TDS_UNITS_VERIFIED plus validated voltage bounds before enabling inference.
Raw voltages and estimated pH/TDS still display while ML is unavailable.

PUMP_COMMISSIONED defaults false. After physical commissioning, true restores
your original 5-second-on / 25-second-off timed cycling. Measurements retain
your 3-second settling delay and 2-second sample interval while the pump is off.
No measurements are taken during a pump run, so electrical fault detection does
not monitor those five running seconds. Reservoir/flow protection remains a
physical requirement. Serial STOP latches the pump off; RESET permits the timed
cycle to resume after its off interval. There is no START command in this
integration. ML concern never starts, stops or extends a cycle. Timed cycling
must only serve a commissioned hydraulic transfer process; do not use it to
recirculate indefinitely until an unremovable contaminant is reduced.

See docs/integration.md for the exact changes from your supplied sketch.

See docs/chemical_testing.md for optional fluoride regression and calcium/chloride
endpoint detection. Raw RGB never becomes a chemical concentration automatically.

For guided sample collection and independent labelling, start with
[docs/data_collection.md](docs/data_collection.md). The structured collector is
scripts/collect_samples.py; scripts/prepare_training.py joins reviewed labels
and aggregates repeated readings. Neither tool generates concern labels.

Website: https://aquasense-water-lab-nidhi-2026.enjoyablebean2.chatgpt.site
(owner-private, published with Sites). Local copy: website/dist/index.html.
Includes a demonstration dashboard, browser-local CSV import and read-only live USB readings. Close Serial Monitor and click Connect Arduino in desktop Chrome or Edge. It does not send pump commands. See website/README.md for setup.


Browser-side sensor anomaly detection is available on Overview. It learns from
confirmed normal raw-voltage runs and flags novel patterns independently of the
untrained water-concern classifier. See docs/anomaly_detection.md. No real
baseline or accuracy is supplied; training and evaluation require physical data.

Direct website CSV recording and a reference-capture calibration assistant are
also available; no Python is needed for those website workflows. See
[docs/website_workbench.md](docs/website_workbench.md). Calibration candidates
require review, manual sketch updates and physical validation; flags are never
enabled automatically by the website.

A simulation-only Decision Tree demonstration is available in
reports/synthetic_demo/README.md. It uses invented voltage-shift scenarios derived
from one session and is not a water-safety model or a real accuracy claim.
