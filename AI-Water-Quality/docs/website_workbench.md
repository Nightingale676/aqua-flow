# Website recording and calibration workbench

## Record without Python

1. Refresh the website and connect Arduino. Close Serial Monitor first.
2. In **Record a sample. Keep the evidence.**, enter sample, source/batch and
   calibration record IDs. IDs start with a letter/number and use letters,
   numbers, underscore, dot or dash (up to 80 characters). Use uncalibrated as
   the calibration record ID until calibration is independently validated.
3. Add notes about source, immersion, temperature, treatment stage and handling.
   Leave the observed equipment pattern unlabelled unless independently known;
   usual/unusual are equipment observations, not water-safety labels.
4. Click Start recording, then Stop recording and Download CSV. No Python or
   firmware update is needed for browser recording.

The recorder accepts only actual WQ1 USB events. It preserves raw A0–A3 voltages,
estimated values, calibration and fault flags, RGB/clear and receipt timestamps.
It does not silently remove faulty records or promote them to valid training
samples. Board resets, stale data and source changes stop recording and retain
already captured rows. The limit is 10,000 readings per recording. The file
round-trips through the website's existing CSV importer and is compatible with
the Python preparation tools, which still reject uncalibrated training inputs.
Spreadsheet-sensitive metadata is prefixed with an apostrophe on CSV export;
quoted commas, quotes and newlines are escaped.

Rows stay in memory until page refresh/close. Download before leaving. Your
browser may warn about unsaved data; downloading requests a browser download,
so verify the file exists in Downloads. No records are uploaded to the Site.
A new recording replaces the previous in-memory recording after confirmation
when no download was requested. Serial access remains read-only.

## Calibration assistant

This assistant captures candidate calibration constants for the current sketch,
not an automatically validated sensor calibration. Confirm the exact module's
reference method first. Sensors that do not match the original pH linear/TDS
cubic/turbidity local linear conversions need a different validated conversion.
Check the actual ADC reference against VREF: voltages in WQ1 use the firmware's
configured reference, not an independently measured supply voltage.

1. Obtain actual labelled reference standards and follow the manufacturer's
   probe preparation and equilibration instructions. Keep electronics dry.
2. Stop sample recording before changing to standards. Anomaly baseline
   recording is also stopped/discarded during reference tests and anomaly
   prediction pauses; calibration water must not silently become normal data.
3. Open Calibration assistant and select a reference step. Enter bottle/lot ID.
   For TDS enter the labelled positive ppm value and measured temperature.
   Do not substitute conductivity units for ppm. For positive turbidity enter
   the certified NTU value; the clear step assumes a certified zero reference.
4. Immerse the appropriate sensing parts, check the confirmation, then click
   Begin reference step. Previous readings are discarded from the capture.
5. Wait for fresh settled data and click Capture stable reference. The assistant
   needs at least 10 readings over 20 seconds, no gap over 5 seconds, and a
   voltage spread at most 0.03 V on the selected channels. The 20 seconds and
   0.03 V are engineering starting checks, not proof of accuracy or substitutes
   for a manufacturer's longer equilibration requirements. It rejects missing
   signals and approximately two-ADC-count rail values on a 5 V reference.
6. Repeat the required steps. The candidate settings appear as replacements for
   corresponding constants in config.h. Download the calibration JSON record
   to retain reference IDs, raw window records, spread and timestamp evidence.
7. Disconnect website USB, review and update matching constants in Arduino IDE,
   upload, reconnect, and validate with additional independent standards.
   No PH_CALIBRATED/TDS_CALIBRATED/TURB_CALIBRATED flags are enabled by the tool.

pH needs measured voltages in pH 7.00 and 4.00 buffers; very similar voltages are
rejected. TDS uses the exact original temperature-compensated cubic to compute a
candidate TDS_FACTOR for the entered reference. The proposed TEMPERATURE is the
measured reference temperature, still a fixed assumption after deployment.
A large factor change generates a warning; it is not evidence the correction is
scientifically valid. Turbidity captures both inlet/outlet sensors separately
in zero and positive standards and checks the decreasing-voltage relationship
assumed by the current firmware. This does not convert a qualitative sensor
into an accurate NTU meter. Verify linearity and method compatibility.

Aggregate firmware fault counts remain in calibration records. Raw-voltage
reference capture can be needed to correct a wrong old pH conversion even if
that old conversion sets the fault flag. This does not bypass baseline-training
fault rejection or approve a bad physical connection. Stable voltage in air is
not a reference measurement. Never use the tool to force a desired reading.

## Checks

```powershell
node --test tests/experiments.test.cjs tests/anomaly.test.cjs tests/serial.test.cjs
```

Nineteen tests passed using software-only fixtures. Physical standard-solution
calibration, USB workflow and browser visual verification remain pending.
