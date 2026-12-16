# Dataset research — 16 December 2026

No suitable independently labelled three-class dataset was verified in this
research. No public observations have been imported as training data, and no
model metrics are presented. This is a documented limitation, not evidence that
such a dataset cannot exist.

## Primary measurement source

[Water Quality Portal](https://www.waterqualitydata.us/) combines agency
observations. [EPA's description](https://www.epa.gov/waterdata/water-quality-data)
explains source agencies and public retrieval. Use the portal's **Advanced
Download** or [beta WQX 3 interface](https://waterqualitydata.us/beta/) to select a
region, dates, pH, dissolved solids and turbidity, then CSV sample results. Save
the generated query URL with the downloaded file and a SHA256 digest.
The older portal warns that it does not include USGS additions after March 11,
2024; use the current profile for recent data. This is a measurement archive,
not a labelled low/moderate/high concern benchmark.

Before conversion, inspect each result's unit, method, sample matrix, detection
limit, qualification code and sample/activity identity. pH is unitless on its
logarithmic scale; TDS must be confirmed as mg/L. Do not substitute conductivity
for TDS without sample-specific validation. Turbidity method units such as FNU
and NTU are not automatically interchangeable. Join parameters by organization
and actual sample/activity ID with compatible methods, not by site alone or
nearest date. Exclude censored/qualified measurements unless a documented
scientific handling policy applies. Retain original files and metadata.

## Common educational dataset: not approved for deployment

[Original Kaggle Water Quality listing](https://www.kaggle.com/datasets/adityakadiwal/water-potability)
[Download API](https://www.kaggle.com/api/v1/datasets/download/adityakadiwal/water-potability)

Common distributions expose ph, Solids, Turbidity and binary Potability. The
listing could not be read sufficiently here to verify original sampling,
independent label derivation, licensing and units. Third-party copies describe
Solids as ppm or mg/L and Turbidity as NTU; these are **not verified source
metadata**. Some secondary publications describe the dataset as synthetic,
including https://journal.universitasbumigora.ac.id/Varian/article/download/2142/1144/12808 .
Treat provenance as unresolved and do not report it as real measured evidence.
A binary potability label cannot supply three concern levels. Renaming it, or
constructing labels from pH/TDS/turbidity thresholds, would not validate an ML
model against independent evidence.

## Chosen route

Collect paired, calibrated sensor readings and independent reference results
using the included templates. Define a project-specific three-class concern
rubric with a qualified laboratory before labelling; include analytes outside
the three model inputs where relevant. This system cannot establish microbial
or toxicological drinking-water safety from three surrogate measurements.
Do not add policy thresholds to create convenient training targets. Keep every
label's reference method, reviewer, date and reason auditable.
