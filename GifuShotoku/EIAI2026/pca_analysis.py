"""EIAI 2026: PCA of fictional seven-subject scores."""
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA

URL = "https://raw.githubusercontent.com/luka3117/ClassData/master/GifuShotoku/score.csv"
df = pd.read_csv(URL)
subjects = ["japanese", "english", "social_studies", "math",
            "physics", "chemistry", "biology"]
X = df[subjects]
names = df["name"].astype(str)

def analyze(data, tag):
    # Retain every component to calculate cumulative explained variance.
    pca = PCA(svd_solver="full")
    scores = pca.fit_transform(data)
    weights = pca.components_.T.copy()

    # Choose a reproducible orientation matching the lecture.
    # The sign of a principal component is otherwise arbitrary.
    signs = np.ones(weights.shape[1])
    if weights[:, 0].sum() < 0:
        signs[0] = -1
    if weights[subjects.index("math"), 1] < 0:
        signs[1] = -1
    weights *= signs
    scores *= signs
    ratios = pca.explained_variance_ratio_

    # Correlation loadings, distinct from eigenvector weights.
    combined = np.column_stack([data, scores[:, :2]])
    loadings = np.corrcoef(combined, rowvar=False)[:len(subjects), -2:]
    print(f"\n--- {tag} ---")
    print("Explained variance ratios:", ratios.round(4))
    print("Cumulative ratios:", ratios.cumsum().round(4))
    print("Weights:\n", pd.DataFrame(weights[:, :2], index=subjects,
                                       columns=["PC1", "PC2"]).round(3))
    print("Correlation loadings:\n", pd.DataFrame(loadings, index=subjects,
                                       columns=["PC1", "PC2"]).round(3))
    pd.DataFrame(scores[:, :2], index=names, columns=["PC1", "PC2"]).to_csv(
        f"pca_scores_{tag}.csv")
    pd.DataFrame(weights[:, :2], index=subjects, columns=["PC1", "PC2"]).to_csv(
        f"pca_weights_{tag}.csv")
    pd.DataFrame(loadings, index=subjects, columns=["PC1", "PC2"]).to_csv(
        f"pca_loadings_{tag}.csv")

    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5))
    ax = axes[0]
    ax.scatter(scores[:, 0], scores[:, 1], color="royalblue")
    for name, (x, y) in zip(names, scores[:, :2]):
        ax.annotate(name, (x, y), xytext=(5, 5), textcoords="offset points")
    ax.axhline(0, color="gray", lw=.7)
    ax.axvline(0, color="gray", lw=.7)
    ax.set(xlabel=f"PC1 ({ratios[0]:.1%})", ylabel=f"PC2 ({ratios[1]:.1%})",
           title=f"Principal component scores: {tag}")
    ax.margins(.15)
    ax = axes[1]
    k = np.arange(1, len(ratios) + 1)
    ax.bar(k, ratios, color="royalblue", label="Individual")
    ax.plot(k, ratios.cumsum(), "o-", color="darkorange", label="Cumulative")
    ax.set(xlabel="Principal component", ylabel="Explained variance ratio",
           xticks=k, ylim=(0, 1.05))
    ax.legend()
    fig.tight_layout()
    fig.savefig(f"pca_summary_{tag}.png", dpi=160)

    fig, ax = plt.subplots(figsize=(7, 6))
    theta = np.linspace(0, 2*np.pi, 300)
    ax.plot(np.cos(theta), np.sin(theta), color="gray", lw=1)
    for subject, (x, y) in zip(subjects, loadings):
        ax.annotate("", xy=(x, y), xytext=(0, 0),
                    arrowprops=dict(arrowstyle="->", color="royalblue"))
        ax.annotate(subject, (x, y), xytext=(4, 4), textcoords="offset points",
                    fontsize=9)
    ax.axhline(0, color="gray", lw=.7)
    ax.axvline(0, color="gray", lw=.7)
    ax.set(xlabel="Correlation with PC1", ylabel="Correlation with PC2",
           xlim=(-1.2, 1.2), ylim=(-1.2, 1.2), aspect="equal",
           title=f"Correlation loadings: {tag}")
    fig.tight_layout()
    fig.savefig(f"pca_loadings_{tag}.png", dpi=160)
    return ratios

standardized = analyze(StandardScaler().fit_transform(X), "standardized")
unscaled = analyze(X.to_numpy(), "unscaled")  # PCA centers internally.
print("\nFirst two PCs, standardized:", standardized[:2].sum())
print("First two PCs, unscaled:", unscaled[:2].sum())
plt.show()
