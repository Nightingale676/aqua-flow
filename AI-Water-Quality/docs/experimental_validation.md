# Experimental validation plan

1. Establish calibration traceability and keep pump power disconnected during
   initial tests. Verify every analog channel with standards, including
   out-of-range, noisy, unplugged and stuck-signal challenges. Check I2C failures
   and reset behavior. A floating input can look plausible; rail checks are not
   a complete electrical fault diagnosis.
2. Record independent sample IDs, source/batch group, calibration ID, collection
   date, temperature, raw signals and laboratory reference results. Obtain an
   independently justified low/moderate/high concern rubric before collecting
   labels. Record label_source per sample. The template is intentionally empty.
3. Collect enough independent groups to represent all three classes in outer
   and inner folds. Treat source water and filtered aliquots, repeated readings,
   dilution series and same-day batch repeats as related. Assign groups at the
   broadest dependency level; do not randomly split consecutive sensor rows.
4. Review units, censoring, missingness and duplicates. Do not infer TDS from
   conductivity without validated conversion. Plot per-class distributions and
   check instrument operating range against dataset range. If poor overlap,
   collect appropriate data rather than extrapolate a model.
5. Run training and compare the majority baseline, tree and forest. Inspect
   high-concern recall and confusion matrices, class imbalance, overfitting and
   performance by source group. Define acceptance thresholds before inspecting
   test results. Training metrics do not establish safety or clinical validity.
6. Run C++ parity on test cases and split boundaries. Compile for Uno and record
   CLI/core/library versions, flash/SRAM use and runtime stability. Keep stack
   headroom and test serial/LCD/sensor activity simultaneously.
7. On a new prospective set, compare physical Uno predictions to the quantized
   Python model and lab labels. Report abstention rate separately from accuracy.
   Analyze false low-concern outputs explicitly; repeat across temperature,
   source and reagent batches. Do not deploy on a single successful sample.
8. With a dummy load, test relay polarity, startup/reset off state, STOP/RESET,
   5-second on / 25-second off cycling, and invalid-sensor start inhibition. Commission a real pump only
   with suitable dry-run, level and emergency protection and supervision.
9. Confirm filter media performance using paired reference samples. Do not
   assume sediment/carbon stages remove fluoride, salts, pathogens or other
   dissolved contaminants. Timed cycling is independent of ML concern; it does not assess treatment efficacy.

Retain raw observations, reference reports, dataset digest, split group lists,
model artifact, exported header, compiler logs and calibration records together.
Physical validation and independent laboratory review are still pending.
