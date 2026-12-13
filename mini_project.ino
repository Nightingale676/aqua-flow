#include <Wire.h>

#include <hd44780.h>
#include <hd44780ioClass/hd44780_I2Cexp.h>

// Working LCD library
hd44780_I2Cexp lcd;
const int TURBIDITY_IN = A0;
const int TURBIDITY_OUT = A1;
const int TDS_PIN = A2;
const int PH_PIN = A3;
const int RELAY_PIN = 7;

// Most relay modules are active LOW
const int PUMP_ON = LOW;
const int PUMP_OFF = HIGH;

// Pump timing
const unsigned long ON_TIME = 5000;
const unsigned long OFF_TIME = 25000;

// Sensor settings
const float VREF = 5.0;
const float TEMPERATURE = 25.0;

// Replace these after pH calibration
const float PH7_VOLTAGE = 2.50;
const float PH4_VOLTAGE = 3.04;

// Replace after TDS calibration
const float TDS_FACTOR = 1.0;

// Replace with measured calibration values
// from known turbidity reference samples.
const float TURB_IN_CLEAR = 4.2;
const float TURB_OUT_CLEAR = 4.2;

const float TURB_IN_REF = 2.5;
const float TURB_OUT_REF = 2.5;
const float REFERENCE_NTU = 100.0;

// Set true only after actual calibration
const bool TURB_CALIBRATED = false;

bool pumpRunning = false;

unsigned long pumpTimer = 0;
unsigned long displayTimer = 0;
unsigned long sensorTimer = 0;

int screen = 0;

float turbInVoltage = 0;
float turbOutVoltage = 0;
float turbIn = 0;
float turbOut = 0;
float ph = 0;
float tds = 0;
float efficiency = 0;

// Average multiple readings to reduce noise
float readVoltage(int pin) {
  unsigned long total = 0;

  analogRead(pin);

  for (int i = 0; i < 30; i++) {
    total += analogRead(pin);
    delay(2);
  }

  return (total / 30.0) * VREF / 1023.0;
}

// Approximate two-point turbidity calibration
float getTurbidity(float voltage,
                   float clearV, float refV) {

  float ntu = REFERENCE_NTU *
              (clearV - voltage) /
              (clearV - refV);

  return max(0.0, ntu);
}

// Calculate pH using two-point calibration
float getPH() {
  float voltage = readVoltage(PH_PIN);

  float slope = (4.0 - 7.0) /
                (PH4_VOLTAGE - PH7_VOLTAGE);

  return 7.0 + slope *
         (voltage - PH7_VOLTAGE);
}

// Estimate TDS in ppm
float getTDS() {
  float voltage = readVoltage(TDS_PIN);

  float compensation =
      1.0 + 0.02 * (TEMPERATURE - 25.0);

  float v = voltage / compensation;

  float value = (133.42 * v * v * v
                 - 255.86 * v * v
                 + 857.39 * v) * 0.5;

  return max(0.0, value * TDS_FACTOR);
}

// Automatic pump control
void controlPump() {

  unsigned long elapsed = millis() - pumpTimer;

  if (pumpRunning && elapsed >= ON_TIME) {
    digitalWrite(RELAY_PIN, PUMP_OFF);
    pumpRunning = false;
    pumpTimer = millis();
  }

  else if (!pumpRunning && elapsed >= OFF_TIME) {
    digitalWrite(RELAY_PIN, PUMP_ON);
    pumpRunning = true;
    pumpTimer = millis();
  }
}

// Read all four sensors
void readSensors() {

  turbInVoltage = readVoltage(TURBIDITY_IN);
  turbOutVoltage = readVoltage(TURBIDITY_OUT);

  if (TURB_CALIBRATED) {

    turbIn = getTurbidity(
        turbInVoltage, TURB_IN_CLEAR, TURB_IN_REF);

    turbOut = getTurbidity(
        turbOutVoltage, TURB_OUT_CLEAR, TURB_OUT_REF);

    if (turbIn > 0) {
      efficiency =
          (turbIn - turbOut) / turbIn * 100.0;
    }
  }

  ph = getPH();
  tds = getTDS();

  // Print readings to Serial Monitor
  Serial.println("-------------------------");

  Serial.print("Before voltage: ");
  Serial.println(turbInVoltage, 3);

  Serial.print("After voltage: ");
  Serial.println(turbOutVoltage, 3);

  if (TURB_CALIBRATED) {
    Serial.print("Before filtration (NTU): ");
    Serial.println(turbIn);

    Serial.print("After filtration (NTU): ");
    Serial.println(turbOut);

    if (turbIn > 0) {
      Serial.print("Turbidity reduction (%): ");
      Serial.println(efficiency);
    }
  }

  Serial.print("Estimated pH: ");
  Serial.println(ph, 2);

  Serial.print("Estimated TDS (ppm): ");
  Serial.println(tds);

  Serial.print("Pump: ");
  Serial.println(pumpRunning ? "ON" : "OFF");
}

// Rotate between three LCD screens
void updateDisplay() {

  lcd.clear();

  if (screen == 0) {

    lcd.setCursor(0, 0);
    lcd.print("Before:");
    lcd.print(TURB_CALIBRATED ?
              turbIn : turbInVoltage, 2);
    lcd.print(TURB_CALIBRATED ? "" : "V");

    lcd.setCursor(0, 1);
    lcd.print("After: ");
    lcd.print(TURB_CALIBRATED ?
              turbOut : turbOutVoltage, 2);
    lcd.print(TURB_CALIBRATED ? "" : "V");
  }

  else if (screen == 1) {

    lcd.setCursor(0, 0);
    lcd.print("pH est: ");
    lcd.print(ph, 2);

    lcd.setCursor(0, 1);
    lcd.print("TDS:");
    lcd.print(tds, 0);
    lcd.print("ppm");
  }

  else if (screen == 2) {

    lcd.setCursor(0, 0);

    if (TURB_CALIBRATED && turbIn > 0) {
      lcd.print("Reduction:");
      lcd.print(efficiency, 0);
      lcd.print("%");
    } else {
      lcd.print("Calibrate Turb.");
    }

    lcd.setCursor(0, 1);
    lcd.print("Pump: ");
    lcd.print(pumpRunning ? "ON" : "OFF");
  }

  screen = (screen + 1) % 3;
}

void setup() {

  digitalWrite(RELAY_PIN, PUMP_OFF);
  pinMode(RELAY_PIN, OUTPUT);

  Serial.begin(9600);

  lcd.init();
  lcd.backlight();

  lcd.setCursor(0, 0);
  lcd.print("Smart Water");

  lcd.setCursor(0, 1);
  lcd.print("Filtration SYS");

  delay(2000);

  pumpTimer = millis();

  readSensors();
  updateDisplay();
}

void loop() {

  controlPump();

  // Read sensors while pump is OFF,
  // allowing water to settle for 3 seconds.
  if (!pumpRunning &&
      millis() - pumpTimer >= 3000 &&
      millis() - sensorTimer >= 2000) {

    readSensors();
    sensorTimer = millis();
  }

  // Change LCD screen every 3 seconds
  if (millis() - displayTimer >= 3000) {

    updateDisplay();
    displayTimer = millis();
  }
}
