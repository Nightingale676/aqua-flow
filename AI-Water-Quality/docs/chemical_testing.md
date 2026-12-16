# Optional chemical assays

The TCS34725 records raw RGB and clear counts only. Neither untreated water color
nor turbidity establishes fluoride, calcium or chloride concentration. No
chemical concentration is enabled in the Arduino sketch.

Use a method selected with a qualified laboratory, appropriate reagents and a
separate assay chamber; never return reacted water to the supply. Follow the
reagent supplier's safety and disposal instructions. Keep sample volume,
illumination, cuvette path length/orientation, exposure/gain, temperature and
reaction time fixed. Control the sensor board's onboard illuminator so it does
not vary relative to the external white LED. Record dark measurements, reagent
blanks, saturation checks, reagent lot and reference method. Samples with colored
or turbid matrices need interference and recovery studies.

## Fluoride

Populate color_template.csv with actual reagent-reacted reference standards,
blanks, independent laboratory concentrations and batch group IDs. The offline
script fits linear regression on blank-normalized RGB pseudo-absorbance:
`-log10((channel/clear)/(blank_channel/blank_clear))`. This is an experimental
feature choice; verify whether clear normalization removes useful response or
introduces interference for the selected assay. Do not infer concentration
outside the calibration range. Determine blank variability, detection and
quantification limits, recovery, batch effects and matrix interference before
reporting any concentration. A low fit error alone is insufficient.

```powershell
.\.venv\Scripts\python.exe scripts/chemical_calibration.py fluoride data/fluoride.csv models/fluoride.joblib
```

## Calcium and chloride titration

Add `endpoint` (0/1) to optical records, using independent visual/reference
endpoint observations. Use one method/analyte per model, with whole titration
runs assigned to a single group. The endpoint mode fits a logistic classifier
and reports a batch-held-out classification report. Require persistent endpoint
confirmation and an independent volume reading; there is no automated reagent
dispenser or endpoint actuator in this hardware list.

```powershell
.\.venv\Scripts\python.exe scripts/chemical_calibration.py endpoint data/calcium_endpoint.csv models/calcium_endpoint.joblib
```

Log initial/final burette readings and blank volume in titration_template.csv.
`chemical_calibration.concentration` computes:

`mg/L = (titrant_ml - blank_ml) * titrant_mol_l * ratio * molar_mass_g_mol * 1000 / sample_ml`

Here ratio is moles of analyte per mole of titrant. For a validated 1:1
calcium/EDTA method use the calcium molar mass (40.078 g/mol), not the CaCO3
hardness equivalent. For a validated 1:1 chloride/silver method use chloride
molar mass (35.45 g/mol). These are arithmetic examples, not reagent preparation
or assay validation instructions. Calcium is not total hardness; chloride is
not free chlorine. Verify method interferences and blank correction with the lab.
