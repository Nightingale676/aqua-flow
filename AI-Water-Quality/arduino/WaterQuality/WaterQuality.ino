#include <Wire.h>
#include <math.h>
#include <Adafruit_TCS34725.h>
#include "config.h"
#include "water_model.h"

#include <hd44780.h>
#include <hd44780ioClass/hd44780_I2Cexp.h>

// Working LCD library
hd44780_I2Cexp lcd;
Adafruit_TCS34725 color(TCS34725_INTEGRATIONTIME_50MS, TCS34725_GAIN_4X);
bool lcdOk=false, colorOk=false, sensorFault=true, haveMeasurements=false;
bool pumpLocked=false, mlReady=false;
int concern=-1;
uint16_t rgbR=0,rgbG=0,rgbB=0,rgbC=0;
float measuredVoltage[4]={NAN,NAN,NAN,NAN};
unsigned long measuredAt=0;
char command[12]; byte commandLength=0;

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

void stopPump() {
  digitalWrite(RELAY_PIN,PUMP_OFF);
  pumpRunning=false;
  pumpTimer=millis();
}
void readCommands() {
  while(Serial.available()) {
    char c=Serial.read();
    if(c=='\n') {
      command[commandLength]=0;
      if(!strcmp(command,"STOP")) {stopPump();pumpLocked=true;}
      if(!strcmp(command,"RESET")) {pumpLocked=false;pumpTimer=millis();}
      commandLength=0;
    } else if(c!='\r') {
      if(commandLength<sizeof(command)-1) command[commandLength++]=c;
      else {commandLength=0;stopPump();pumpLocked=true;}
    }
  }
}


// Average multiple readings to reduce noise
float readVoltage(int pin) {
  unsigned long total = 0;
  int low=1023, high=0;

  analogRead(pin);

  for (int i = 0; i < 30; i++) {
    int raw=analogRead(pin);
    total += raw;
    if(raw<low) low=raw;
    if(raw>high) high=raw;
    delay(2);
  }

  float voltage=(total / 30.0) * VREF / 1023.0;
  if(low<=2 || high>=1021 || high-low>50) sensorFault=true;
  if(pin>=A0 && pin<=A3) measuredVoltage[pin-A0]=voltage;
  return voltage;
}

// Approximate two-point turbidity calibration
float getTurbidity(float voltage,
                   float clearV, float refV) {

  if(!isfinite(clearV) || !isfinite(refV) || fabs(clearV-refV)<0.001f || REFERENCE_NTU<=0) return NAN;
  float ntu = REFERENCE_NTU *
              (clearV - voltage) /
              (clearV - refV);

  return max(0.0, ntu);
}

// Calculate pH using two-point calibration
float getPH() {
  float voltage = readVoltage(PH_PIN);

  if(fabs(PH4_VOLTAGE-PH7_VOLTAGE)<0.001f) return NAN;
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

  if(compensation<=0 || TDS_FACTOR<=0) return NAN;
  float v = voltage / compensation;

  float value = (133.42 * v * v * v
                 - 255.86 * v * v
                 + 857.39 * v) * 0.5;

  return max(0.0, value * TDS_FACTOR);
}

// Automatic pump control
void controlPump() {

  // Timed policy is independent of concern, color and model availability.
  if(!PUMP_COMMISSIONED || pumpLocked) {
    if(pumpRunning) stopPump();
    return;
  }
  if(pumpRunning && sensorFault) {stopPump();pumpLocked=true;return;}
  unsigned long elapsed = millis() - pumpTimer;

  if (pumpRunning && elapsed >= ON_TIME) {
    digitalWrite(RELAY_PIN, PUMP_OFF);
    pumpRunning = false;
    pumpTimer = millis();
  }

  else if (!pumpRunning && elapsed >= OFF_TIME && haveMeasurements &&
           !sensorFault && (unsigned long)(millis()-measuredAt)<5000UL) {
    digitalWrite(RELAY_PIN, PUMP_ON);
    pumpRunning = true;
    pumpTimer = millis();
  }
}

// Read all four sensors
void readSensors() {
  sensorFault=false;
  efficiency=NAN;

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

  if(!isfinite(ph) || ph<0 || ph>14 || !isfinite(tds) || tds<0) sensorFault=true;
  if(TURB_CALIBRATED && (!isfinite(turbIn) || !isfinite(turbOut))) sensorFault=true;
  if(colorOk) color.getRawData(&rgbR,&rgbG,&rgbB,&rgbC);
  if(Wire.getWireTimeoutFlag()) {
    Wire.clearWireTimeoutFlag();colorOk=false;
    // Analog measurements remain useful, but an I2C fault latches pump off.
    stopPump();pumpLocked=true;
  }
  haveMeasurements=true;measuredAt=millis();
  mlReady=!sensorFault && PH_CALIBRATED && TDS_CALIBRATED &&
          TURB_CALIBRATED && TDS_UNITS_VERIFIED;
  for(byte i=0;i<4;i++) {
    if(!isfinite(VALID_MIN_V[i]) || !isfinite(VALID_MAX_V[i]) ||
       measuredVoltage[i]<VALID_MIN_V[i] || measuredVoltage[i]>VALID_MAX_V[i]) mlReady=false;
  }
  concern=mlReady?waterPredict(ph,tds,turbOut):-1;

  // Versioned record for scripts/collect_samples.py; retain human-readable output.
  Serial.print(F("WQ1,"));Serial.print(measuredAt);
  for(byte i=0;i<4;i++) {Serial.print(',');Serial.print(measuredVoltage[i],4);}
  Serial.print(',');Serial.print(ph,4);Serial.print(',');Serial.print(tds,3);
  Serial.print(',');Serial.print(TURB_CALIBRATED?turbOut:NAN,3);
  Serial.print(',');Serial.print(sensorFault);Serial.print(',');Serial.print(PH_CALIBRATED);
  Serial.print(',');Serial.print(TDS_CALIBRATED);Serial.print(',');Serial.print(TURB_CALIBRATED);
  Serial.print(',');Serial.print(TDS_UNITS_VERIFIED);Serial.print(',');Serial.print(rgbR);
  Serial.print(',');Serial.print(rgbG);Serial.print(',');Serial.print(rgbB);
  Serial.print(',');Serial.print(rgbC);Serial.print(',');Serial.println(colorOk);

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
  Serial.print(F("Sensor fault: "));Serial.println(sensorFault);
  Serial.print(F("ML concern (-1=unavailable): "));Serial.println(concern);
  Serial.print(F("RGB clear valid: "));Serial.print(colorOk);
  Serial.print(' ');Serial.print(rgbR);Serial.print(' ');Serial.print(rgbG);
  Serial.print(' ');Serial.print(rgbB);Serial.print(' ');Serial.println(rgbC);
}

// Original three LCD screens plus ML status
void updateDisplay() {

  if(!lcdOk) return;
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

    if (TURB_CALIBRATED && turbIn > 0 && isfinite(efficiency)) {
      lcd.print("Reduction:");
      lcd.print(efficiency, 0);
      lcd.print("%");
    } else {
      lcd.print("Calibrate Turb.");
    }

    lcd.setCursor(0, 1);
    lcd.print("Pump: ");
    lcd.print(pumpRunning ? "ON" : (!PUMP_COMMISSIONED?"DISABLED":pumpLocked?"LOCKED":"OFF"));
  }

  else if(screen==3) {
    lcd.setCursor(0,0);
    lcd.print(concern==0?"Low concern":concern==1?"Moderate concern":concern==2?"High concern":"ML unavailable");
    lcd.setCursor(0,1);
    lcd.print(sensorFault?"Check sensors":!mlReady?"Calibrate first":concern<0?"Model/range check":concern==0?"Monitor + lab":"Lab + treatment");
  }
  screen = (screen + 1) % 4;
}

void setup() {

  digitalWrite(RELAY_PIN, PUMP_OFF);
  pinMode(RELAY_PIN, OUTPUT);

  Serial.begin(9600);

  Wire.begin();
  Wire.setWireTimeout(25000,true);
  lcdOk=(lcd.begin(16,2)==0);
  if(lcdOk) lcd.backlight();
  colorOk=color.begin();

  if(lcdOk) {
  lcd.setCursor(0, 0);
  lcd.print("Smart Water");

  lcd.setCursor(0, 1);
  lcd.print("Filtration SYS");
  }

  delay(2000);

  pumpTimer = millis();

  // Keep startup banner until first settled measurement; do not display zero readings.
}

void loop() {

  readCommands();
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
