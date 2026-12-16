# Simulated Decision Tree demonstration — not a field model

Source: `data/correct_readings.csv` (SHA-256
`365d298c511100d256917eef581fcbbd0a1e60605d933cfa160aa833907b0086`).
It contains 29 readings in one sample/session, of which 16 carry a sensor-fault
flag. Thirteen non-fault voltage rows were used as simulation seeds. All
calibration flags are off; pH values are estimates and after-filter NTU is absent.
The name of the file does not verify the physical sensor operation or water.

Run from the project root:

```powershell
node scripts/train_synthetic_demo.cjs
```

The generator produces 80 artificial runs. Each contains four invented voltage
patterns, labelled baseline-like, turbidity shift, TDS shift and pH shift.
It fits a depth-limited Decision Tree on 60 artificial runs and tests on 20.
Those generated runs all originate from the same real recording. Shifts and
labels are assumptions, not observed or laboratory-confirmed conditions.
The separate run IDs prevent direct overlap of generated rows, but they do not
make the underlying real session independent.

Files: `data/synthetic_demo/scenarios_SIMULATED.csv`,
`models/synthetic_demo/decision_tree_SIMULATED.json`, and
`reports/synthetic_demo/evaluation_SIMULATED.json`. The report contains the
simulation-only confusion matrix, accuracy, and per-class precision, recall and
F1. On this seeded simulation the score is 89.1%; the tree misses 70 of 160
simulated turbidity shifts. This is performance on the invented generator only,
not measured sensor accuracy, water concern classification, drinking safety,
or a claim of real-world generalization. Real faults may behave differently.

The tree identifies which generated pattern was applied. It does not learn
low/moderate/high water concern, make concentration estimates, diagnose actual
faults, or certify safety. It is deliberately not installed into Arduino or the
website. The existing untrained Arduino header and pump behavior are unchanged.
Do not merge synthetic rows into real evaluation or train/test them as if they
were independent real samples. Validate a separate deployable model using
calibrated, independently collected and labelled sessions, grouped by source
and run, with a prospective holdout and an agreed reference protocol.

## Website demonstration

AI training > Try the Decision Tree runs the exact saved synthetic tree in the
browser. Four test examples were selected from the generated holdout rows; custom
values require four voltages within 0–5 V. The result and branch path are marked
simulation. No live Arduino input, water-safety claim, or pump control is used.
The displayed generated-test score is not independent real-world accuracy: all
synthetic runs derive from one real session. For reproducibility, rerunning
train_synthetic_demo.cjs requires updating the website's model/evaluation asset
and demo metrics together; do not silently replace production assets.
