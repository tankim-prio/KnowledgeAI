"""Phase 2/4: semantic + BM25 hybrid search, RRF fusion, light rerank, dynamic top-K."""
import numpy as np

from .config import SETTINGS
from .index import KnowledgeIndex, tokenize


def _semantic(ix: KnowledgeIndex, query: str, n: int):
    q = ix.embedder.encode([query], kind="query")
    scores, ids = ix.faiss.search(q, min(n, ix.faiss.ntotal))
    return [(int(i), float(s)) for i, s in zip(ids[0], scores[0]) if i >= 0]


def _keyword(ix: KnowledgeIndex, query: str, n: int):
    s = ix.bm25.get_scores(tokenize(query))
    top = np.argsort(-s)[:n]
    return [(int(i), float(s[i])) for i in top if s[i] > 0]


def rrf(rankings: list[list[tuple[int, float]]], k: int):
    fused = {}
    for ranking in rankings:
        for rank, (i, _) in enumerate(ranking):
            fused[i] = fused.get(i, 0.0) + 1.0 / (k + rank + 1)
    return sorted(fused.items(), key=lambda x: -x[1])


def search(ix: KnowledgeIndex, query: str, mode: str = "hybrid", top_k: int | None = None,
           lang: str | None = None, source: str | None = None) -> list[dict]:
    """mode: 'vector' (baseline) or 'hybrid' (optimized). Every hit carries source + chunk IDs."""
    if not ix.rows:
        return []
    n = SETTINGS.top_k_max * 4
    sem = _semantic(ix, query, n)
    sem_score = dict(sem)
    if mode == "vector":
        ranked = sem
    else:
        ranked = rrf([sem, _keyword(ix, query, n)], SETTINGS.rrf_k)
    hits = []
    for i, fused in ranked:
        r = ix.rows[i]
        if (lang and r["lang"] != lang) or (source and r["source"] != source):
            continue
        hits.append({**r, "score": fused, "semantic": sem_score.get(i, 0.0)})

    if mode == "vector":
        return hits[: top_k or 5]  # baseline: fixed top-K

    # Light rerank: query-term coverage + semantic similarity (no extra model, CPU-cheap)
    qt = set(tokenize(query))
    for h in hits:
        cov = len(qt & set(tokenize(h["text"]))) / max(1, len(qt))
        h["rerank"] = 0.5 * cov + 0.5 * max(h["semantic"], 0.0)
    hits.sort(key=lambda h: -h["rerank"])

    # Dynamic top-K: keep only hits close to the best one
    if top_k:
        return hits[:top_k]
    best = hits[0]["rerank"] if hits else 0
    keep = [h for h in hits if h["rerank"] >= 0.6 * best][: SETTINGS.top_k_max]
    return keep if len(keep) >= SETTINGS.top_k_min else hits[: SETTINGS.top_k_min]
