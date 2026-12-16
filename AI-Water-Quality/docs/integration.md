# Integration with the supplied mini_project.ino

The original OneDrive file was read only. An exact byte copy is archived at
arduino/original/mini_project/mini_project.ino; its SHA256 is recorded in
reports/original_sketch.sha256. Upload the sketch in arduino/WaterQuality for
the integrated version. Do not put both sketches into one Arduino sketch folder.

Preserved from your code:

- A0/A1 turbidity, A2 TDS, A3 pH, D7 active-low relay, hd44780 automatic detection.
- 30 ADC readings with 2 ms spacing and a discarded mux-switch reading.
- All 21 original pin, timing and sensor-calibration constants, unchanged.
- Two-point pH conversion, temperature-compensated TDS cubic, two-point turbidity
  conversion and turbidity reduction calculation.
- Original three display pages and human-readable serial readings.
- 5-second on / 25-second off pump timing, off-only measurements after a 3-second
  settling interval, and a 2-second measurement interval.

Intentional additions and changes:

- Constants moved to config.h. PUMP_COMMISSIONED=false disables relay activation
  until physical checks; setting it true permits the original timed cycling.
- STOP latches the pump off; RESET releases the latch and restarts the off timer.
- Rail/noise/nonfinite checks inhibit pump starts. No analog sampling occurs
  while pumping, matching your settling strategy. These checks do not detect
  all disconnected/stuck probes or replace physical flow/level protection.
- Guard against zero-width calibration and reset reduction to unavailable when
  input turbidity is zero, avoiding stale reduction values.
- Use lcd.begin(16,2) with status checking; retain the hd44780 library and auto
  address detection. Missing LCD does not prevent serial logging.
- Initialize TCS34725 and append RGB/clear and availability to serial output.
  Missing RGB sensor does not disable analog measurements. Shared I2C timeouts
  latch the pump off; a reset is needed to reinitialize failed peripherals.
- Append an ML status/recommendation page. All calibration flags and unit
  verification are required for inference; the placeholder model still abstains.
- Initial sensor read waits for settling rather than reading immediately at boot.

The original pH/TDS constants are estimates, not verified calibrations. Keep
TDS labelled ppm until independent mg/L equivalence has been established. No
chemical concentration or drinking-water safety claim is made. mlReady means
sensor prerequisites are met, not that a trained model exists.

Static checks verified the archive equals the original file byte-for-byte and
all original constants remain identical. Source brace balance and disabled pump
default were checked. No Arduino compiler is installed; compilation, memory
measurement, peripheral failure behavior and physical operation remain pending.
