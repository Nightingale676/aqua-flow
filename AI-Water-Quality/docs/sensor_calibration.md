# Sensor calibration

Log raw volts first; never feed ADC codes or voltage into an NTU feature. Measure
the ADC reference under operating load. Use standards and a reference instrument
across the expected range with several replicates, including independent
validation standards not used to fit coefficients.

* pH: calibrate against fresh certified buffer standards that bracket use. Fit
  pH = slope * measured_voltage + intercept, validate against a third buffer.
  Record temperature; no temperature sensor is present, so restrict the
  validated operating temperature range.
* TDS: use traceable conductivity/TDS standards and the specific module's
  conversion method. A generic linear fit is only appropriate over a validated
  range. Record temperature and conversion factor. Do not confuse conductivity
  units, ppm and measured mass concentration. No universal temperature correction
  is enabled.
* Turbidity: calibrate A0 and A1 independently with certified turbidity standards
  and reference readings in the intended optical method. Establish a monotonic
  local voltage-to-NTU fit and residuals. Generic Internet polynomial curves
  must not be assumed valid for these sensors. If a linear fit is inadequate,
  replace the conversion with a validated piecewise curve before enabling.

Update the original calibration constants and observed voltage bounds in config.h.
The pH conversion uses PH7_VOLTAGE and PH4_VOLTAGE. TDS retains the original
polynomial, TEMPERATURE and TDS_FACTOR; the generic linear calibration helper
is a diagnostic fit, not a drop-in replacement for that polynomial. For turbidity
use the original clear/reference voltages and REFERENCE_NTU. Mark each calibration
flag true only after validation; inference remains unavailable otherwise. Document residual
errors, repeatability, calibration dates, temperature, reference IDs and
recalibration interval. Reject rather than extrapolate outside the calibrated
range. Rail/noise checks do not detect every disconnected or stuck sensor; use
reference challenges and physical inspection. The averaging spread limit of 50
ADC counts is an engineering starting point that must be bench validated.

A fitting helper is included for measured standards:

```powershell
.\.venv\Scripts\python.exe scripts/calibrate_sensor.py data/calibration.csv ph reports/ph_calibration.json
```

Use sensor_calibration_template.csv, with channel ph/tds/turb_before/turb_after,
verified reference units and independent preparation groups. Repeat for each
channel. The script reports held-out residuals and candidate slope/intercept;
it never enables firmware calibration automatically. Approve residual tolerances
before selecting the fit; nonlinear sensors may require a different model.
