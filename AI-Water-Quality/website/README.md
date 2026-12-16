# Aqua Flow website

Open dist/index.html in desktop Chrome or Edge, or use the published HTTPS Site.
No npm install or build is needed. The website begins in labelled demonstration
mode. Imported files and USB data are processed in the browser without upload.

## Live Arduino readings

1. Connect the Uno by USB with the existing WaterQuality sketch uploaded.
2. Close Arduino Serial Monitor/Serial Plotter and any Python collector; only
   one program can hold the serial port at a time.
3. Refresh the website, then click **Connect Arduino** on Overview.
4. In the browser's port chooser, select your Arduino (previously COM10) and
   confirm. The port chooser is a user action; the site never chooses silently.
5. Allow 5–10 seconds: opening the port may reset the Uno. Live values replace
   all demo values only after connection; the page shows a waiting state first.
6. Click Disconnect before using Serial Monitor or CSV collection again.

If the button says unsupported, open the published Site in a separate Chrome or
Edge tab rather than an embedded preview. Web Serial requires a secure browser
context and browser support. If the file URL is not considered secure, serve
locally from the AI-Water-Quality directory:

```powershell
.\.tools\python\python.exe -m http.server 8000 --bind 127.0.0.1 --directory website/dist
```

Then visit http://localhost:8000 in Chrome or Edge. Ctrl+C stops that server.
Browser-managed permissions and an embedded frame's policy may prevent USB
access; use the top-level Site or localhost page rather than disabling protections.

## Data interpretation

The current firmware emits WQ1 records at 9600 baud, with 18 numeric fields.
The transport ignores human-readable serial lines and validates WQ1 field count,
flags, ADC values and RGB counts. It supports partial chunks, CRLF, multiple
records and bounded buffers. The rolling chart keeps the latest 60 readings.
A stale warning appears after 12 seconds without valid WQ1 records; disconnects
retain old values explicitly labelled not live. No automatic demo fallback can
masquerade as continuing Arduino readings.

Uncalibrated pH/TDS remain estimates. Invalid pH and sensor faults are highlighted;
raw A0–A3 voltages are shown for troubleshooting. Uncalibrated turbidity is shown
in volts, with a voltage chart; calibrated nonfault outlet measurements use NTU.
WQ1 has no inlet NTU, pump state or model prediction. The website therefore does
not calculate live turbidity reduction, guess pump state or classify water.
Pump state is shown as Not reported. There are no serial writes or pump controls.
Connecting can reset the Uno, so the Arduino's own commissioned configuration
still governs its behavior.

The existing CSV import remains available after disconnecting. It uses files
from scripts/collect_samples.py, never generates concern labels, and cannot
train a model. Optional chemical assays remain laboratory-calibration work.

## Verification

```powershell
node --check dist/app.js
node --check dist/serial.js
node --test tests/serial.test.cjs
```

Tests exercise telemetry parsing, chunk boundaries, corrupt-record rejection,
read-only transport, port cancellation/busy errors, unplug/reconnect, stale data,
unit labels and unsupported-browser fallback using simulated streams and DOM.
They are software tests, not measured water samples or physical USB validation.
Physical browser/device connection still needs confirmation on the user's Uno.

Web Serial references:
https://developer.chrome.com/docs/capabilities/serial/
https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API

## Browser anomaly model

Overview now includes a separate raw-voltage novelty detector. Record at least
three confirmed normal runs, train locally, and monitor departures from the
baseline. Faults, stale data and demonstration values cannot serve as training
observations. Saved runs can be backed up as JSON. Separate labelled CSV data
is required for evaluation. See ../docs/anomaly_detection.md for collection,
algorithm, threshold calibration and validation limitations. The concern
classifier on the Uno remains untrained; browser anomaly scores do not establish
water safety or control the pump.

```powershell
node --test tests/anomaly.test.cjs tests/serial.test.cjs
```

## Record and calibrate from the website

Overview includes **Record a sample. Keep the evidence.** for direct CSV recording
with sample/batch IDs, notes and preserved fault/calibration flags. Stop recording
and download before leaving the page. No Python collector or firmware change is
required. Existing CSV import remains supported.

The **Calibration assistant** collects new stable raw-voltage reference windows
and generates review-only candidate config.h values and a downloadable JSON
record. Actual manufacturer-appropriate standards and independent validation are
required. The website never writes these settings to the Uno or enables flags.
See ../docs/website_workbench.md for procedure and limits.

```powershell
node --test tests/experiments.test.cjs tests/anomaly.test.cjs tests/serial.test.cjs
```

## Simplified layout

The default page now shows Connect Arduino, three reading cards, and Save a
sample. Calibrate, AI training and Help are separate tabs. Advanced logs, raw
values and model evaluation are optional details. Initial values are empty;
example data appears only when explicitly selected. Sample/session names are
prefilled, and related daily recordings share a conservative default batch ID.
See ../docs/simple_website.md for behavior and grouping limitations.

## Picture guides

Three original SVG illustrations are bundled under dist/assets: water-journey,
sensor-map and probe-guide. The filtration journey is visible on Readings;
additional image links are available in More pictures. Calibrate displays the
immersion guide and Help displays the signal map. Assets include alt text,
explicit sizes and SVG titles/descriptions; all work without external image
services. They are conceptual illustrations, not actual hardware photographs,
measurements, certified treatment results or complete electrical schematics.
Asset XML and image references were checked. Visual browser QA remains pending
because the available computer-use helper could not start in this environment.

## Picture-first dashboard

The main filtration illustration now appears first, with before/after sensor
values beneath it and the pH/TDS/outlet cards directly below. Connect/Disconnect
remain beside the page title. Connection diagnostics and recording follow the
reading cards. Existing data source labels, IDs, units and scripts are retained;
no example values were added. HTML order and unique IDs were checked. Visual
browser verification remains pending due the unavailable preview helper.

## Moving filtration picture

The picture-first diagram now has a decorative SVG overlay: dashed water flow,
filter droplets, gentle bubbles and a rotating pump symbol. Pause picture/Play
picture controls only this presentation. It does not depend on serial data or
change any hardware state; a visible caption distinguishes it from live pump
status. It starts paused for reduced-motion users and pauses when that preference
is enabled. The overlay is hidden from assistive technology, while the original
image retains its description. Without JavaScript, motion remains paused.
Two automated tests passed for toggling, hardware isolation and reduced motion.
Visual browser QA remains pending in this environment.

## Muddy inlet and turbidity explainer

The inlet illustration now uses a brown water gradient and suspended particles.
A separate right-hand light-scattering animation lets visitors choose clear or
cloudy teaching examples, with independent pause and reduced-motion support.
Both remain labelled illustrations; they neither read live values nor alter the
raw-voltage model inputs. This is a teaching diagram, not a representation of
exact sensor geometry, certified NTU or treatment efficacy. Reading cards remain
below both illustrations. Asset/HTML checks and four animation tests passed.
Visual browser verification remains pending in this environment.
