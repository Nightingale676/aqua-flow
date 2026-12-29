# 💧 Aqua Flow

### 🌊 Arduino water filtration monitoring & automatic pump control

Aqua Flow is an Arduino project that compares water turbidity before and after filtration, estimates pH and total dissolved solids (TDS), and operates a pump on a timed cycle. Readings appear on an I²C LCD and the Serial Monitor.

## ✨ Features

- 💧 Before-and-after turbidity readings, with raw voltage shown until calibrated.
- 🧪 Estimated pH using two-point calibration.
- 📊 Estimated TDS in ppm with a configurable temperature value.
- ⚙️ Automatic pump cycle: 5 seconds ON and 25 seconds OFF.
- 🖥️ Three LCD screens rotating every 3 seconds.
- 🔎 Serial output at 9600 baud.
- 📉 Turbidity reduction percentage after calibration, when inlet turbidity is above zero.

## 🧰 Hardware

- Arduino board with A0–A3 analog inputs; the sketch assumes a 5 V reference and 10-bit ADC.
- Two analog turbidity sensors.
- Analog TDS sensor and pH sensor with interface modules.
- HD44780-compatible LCD with an I²C backpack.
- Active-LOW relay module, pump, and suitable pump power supply.
- Filtration assembly, tubing, and connecting wires.

## 🧪 Multi-layer filtration media

* Gravel to trap large debris and prevent clogging in lower layers.
* Coarse sand to filter out medium-sized suspended particles and silt.
* Fine sand to capture smaller sediments and reduce visible turbidity.
* Activated carbon to adsorb dissolved impurities, odor, and discoloration.
* Cotton as a final polishing layer to catch fine particles and hold the media in place.
* Tubing and inlet/outlet chambers connecting the column to the sensors.
* The filtration media should be cleaned or replaced as needed to maintain performance.

## 🔌 Pin connections

| Component signal | Arduino pin |
| --- | --- |
| Inlet turbidity | A0 |
| Outlet turbidity | A1 |
| TDS | A2 |
| pH | A3 |
| Relay control | D7 |
| LCD SDA / SCL | Board-specific SDA / SCL pins |

Match module power and signal levels to your board. Drive the pump through the relay with a suitable supply, never directly from an Arduino I/O pin.

## 🚀 Getting started

1. Download or clone this repository.
2. Place `mini_project.ino` inside a folder named `mini_project`, then open it in Arduino IDE.
3. Install the **hd44780** library by Bill Perry through Library Manager. The sketch also uses `Wire`.
4. Connect the sensors, LCD, and relay using the table above.
5. Select your board and port, then verify and upload the sketch.
6. Open Serial Monitor at **9600 baud** and check the LCD readings.
7. Calibrate the sensors before interpreting the measurements.

## 🔄 How it works

The pump starts OFF. After the initial setup, it follows a repeating 25-second OFF / 5-second ON cycle. During normal operation, sensor reads occur while the pump is OFF, after at least 3 seconds of settling, at roughly 2-second intervals. Each voltage reading averages 30 samples. One initial sensor read also runs during setup.

The display rotates through inlet/outlet turbidity, estimated pH/TDS, and pump status with turbidity reduction when available. Pump control is timer-based; sensor readings do not determine when the pump switches.

## 🎛️ Calibration & configuration

Edit these constants in [mini_project.ino](mini_project.ino):

| Setting | Purpose |
| --- | --- |
| `PH7_VOLTAGE`, `PH4_VOLTAGE` | Measured voltages in pH 7 and pH 4 buffer solutions |
| `TDS_FACTOR` | Adjustment against a known TDS reference |
| `TEMPERATURE` | Assumed water temperature; defaults to 25 °C |
| `TURB_IN_CLEAR`, `TURB_OUT_CLEAR` | Clear-water reference voltages |
| `TURB_IN_REF`, `TURB_OUT_REF` | Voltages for a known turbidity reference |
| `REFERENCE_NTU` | Turbidity of the reference sample |
| `TURB_CALIBRATED` | Set to `true` only after actual turbidity calibration |
| `ON_TIME`, `OFF_TIME` | Pump timing in milliseconds |
| `VREF` | ADC reference voltage used in calculations |

Turbidity uses an approximate two-point conversion. The default `TURB_CALIBRATED = false` displays voltages instead of NTU. TDS temperature compensation uses the configured constant rather than a temperature sensor.

## 📁 Project files

- `mini_project.ino` — sensor readings, pump control, LCD screens, and serial output.
- `README.md` — project overview and setup guide.

## 📝 Measurement limits

This is a prototype for observing filtration and sensor behavior. pH and TDS values are estimates, and turbidity readings depend on calibration. These readings alone do not establish whether water is safe to drink.

## Updated website and integrated project

The [AI-Water-Quality](AI-Water-Quality/GITHUB_PACKAGE.md) folder contains the
updated Arduino sketch, Aqua Flow website, calibration and collection guides,
and a simulation-only Decision Tree demonstration. Open
[website/dist/index.html](AI-Water-Quality/website/dist/index.html) locally; see
the [website instructions](AI-Water-Quality/website/README.md) for live USB
requirements. The original sketch above remains available.

The Decision Tree demo uses generated voltage patterns and does not establish
real-world accuracy or drinking-water safety. Physical calibration and
independent validation are pending.
