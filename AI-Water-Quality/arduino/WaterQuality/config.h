#pragma once
// Original constants and estimates retained from mini_project.ino.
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


// Enable only after physical commissioning; retains original timed cycling.
const bool PUMP_COMMISSIONED = false;
const bool PH_CALIBRATED = false;
const bool TDS_CALIBRATED = false;
// Original TDS output is estimated ppm. Verify equivalence to model mg/L inputs.
const bool TDS_UNITS_VERIFIED = false;
// Validated voltage bounds in A0, A1, A2, A3 order; required for ML only.
const float VALID_MIN_V[4] = {NAN,NAN,NAN,NAN};
const float VALID_MAX_V[4] = {NAN,NAN,NAN,NAN};
