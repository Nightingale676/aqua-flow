# GitHub update package

Add this folder as `AI-Water-Quality/` to the repository. The existing root
README.md and mini_project.ino are intentionally retained. The package includes
the integrated sketch, browser website, documentation, scripts, sample templates
and the explicitly simulation-only demonstration model/evaluation.

Recorded water samples and generated simulation CSV are excluded from this public
repository package. To reproduce simulation training locally, supply your own
`data/correct_readings.csv` in the expected format; its original recorded source
is not included. The site can be opened at `website/dist/index.html` (live USB
requires a compatible browser and secure context; see website/README.md). The
model does not certify water safety; real sensor calibration and validation are
pending. No Sites deployment credentials, .openai identity or local tools are
included.
