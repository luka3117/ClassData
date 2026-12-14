"""EIAI 2026: logistic regression on a fixed fictional dataset."""
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import (confusion_matrix, ConfusionMatrixDisplay,
                             accuracy_score, precision_score, recall_score)

URL = "https://raw.githubusercontent.com/luka3117/ClassData/master/GifuShotoku/EIAI2026/sns_passed_synthetic.csv"
df = pd.read_csv(URL)
X = df[["SNS"]]
y = df["Passed"]

# Stratify by outcome: preserve class proportions approximately.
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.30, stratify=y, random_state=42
)
model = LogisticRegression()
model.fit(X_train, y_train)
p = model.predict_proba(X_test)[:, 1]
print("Intercept:", model.intercept_[0])
print("Coefficient:", model.coef_[0, 0])
print("Odds ratio:", np.exp(model.coef_[0, 0]))
print("Training / test:", len(X_train), len(X_test))

# Evaluate two thresholds on the same held-out data.
fig, axes = plt.subplots(1, 2, figsize=(9, 4))
for threshold, ax in zip([0.5, 0.7], axes):
    pred = (p >= threshold).astype(int)
    cm = confusion_matrix(y_test, pred, labels=[0, 1])
    print(f"Threshold={threshold:.1f}")
    print(cm)
    print("Accuracy:", accuracy_score(y_test, pred))
    print("Precision:", precision_score(y_test, pred, zero_division=0))
    print("Recall:", recall_score(y_test, pred, zero_division=0))
    ConfusionMatrixDisplay(cm, display_labels=[0, 1]).plot(
        ax=ax, colorbar=False, cmap="Blues"
    )
    ax.set_title(f"Threshold = {threshold}")
fig.tight_layout()
fig.savefig("confusion_matrices.png", dpi=160)

# Plot fitted probabilities and held-out observed outcomes.
grid = pd.DataFrame({"SNS": np.linspace(0, 5, 300)})
fig, ax = plt.subplots(figsize=(8, 4.5))
ax.plot(grid["SNS"], model.predict_proba(grid)[:, 1],
        color="royalblue", lw=2.5, label="Fitted probability")
ax.scatter(X_test["SNS"], y_test, alpha=.5, color="black",
           label="Test outcomes")
for threshold, color in [(0.5, "orange"), (0.7, "purple")]:
    ax.axhline(threshold, ls="--", color=color, label=f"Threshold {threshold}")
ax.set(xlabel="SNS hours per day", ylabel="Probability / observed outcome",
       xlim=(0, 5), ylim=(-.05, 1.05))
ax.legend()
fig.tight_layout()
fig.savefig("logistic_probability.png", dpi=160)
plt.show()
