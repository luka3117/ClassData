# EIAI 2026 — SNS and binary classification

Fully synthetic teaching data (200 fictional observations), not actual student records.
Columns: ID (identifier only), SNS (hours/day), Passed (0/1).
Generation: unsigned 32-bit LCG, initial state 42, recurrence s=(1664525*s+1013904223) mod 2^32; u=s/2^32. For each row take two successive draws: SNS=round(10*(0.5+4.5*u1))/10; Passed=1 if u2 < sigmoid(5.5-2*SNS), otherwise 0. No causal claim. 93 positive and 107 negative rows.

CSV: https://raw.githubusercontent.com/luka3117/ClassData/master/GifuShotoku/EIAI2026/sns_passed_synthetic.csv

Run in Colab or locally: `uv run --with numpy --with pandas --with matplotlib --with scikit-learn python logistic_analysis.py`.
The model uses SNS only, excluding ID. Stratified 70/30 split (seed 42), fit on training data, evaluate thresholds 0.5 and 0.7 on the same test set. Threshold comparison is illustrative, not threshold optimization. Confusion matrices use actual rows / predicted columns, ordered 0,1. sklearn logistic regression uses its default L2 regularization.
Existing GifuShotoku/sns_data.csv remains unchanged.
