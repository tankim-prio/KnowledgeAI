"""Phase 6: baseline vs optimized on the same questions. Writes CSV + JSON to reports/.
Benchmark file: JSONL rows {id, question, answer, lang, answerable, evidence_source}.
Auto-scores are approximate (token F1); keep a human_ok column for manual review."""
import csv
import json
import statistics
import time
from pathlib import Path

from .index import tokenize
from .rag import RAG
from .retrieve import search


def f1(pred: str, ref: str) -> float:
    p, r = tokenize(pred), tokenize(ref)
    common = sum(min(p.count(t), r.count(t)) for t in set(p))
    if not common:
        return 0.0
    prec, rec = common / len(p), common / len(r)
    return 2 * prec * rec / (prec + rec)


def peak_ram_mb() -> float | None:
    try:
        import psutil
        return round(psutil.Process().memory_info().rss / 1e6, 1)
    except ImportError:
        try:
            import resource
            return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024, 1)
        except ImportError:
            return None


def load_bench(path: Path) -> list[dict]:
    return [json.loads(l) for l in path.read_text(encoding="utf-8").splitlines() if l.strip()]


def evaluate(rag: RAG, bench: list[dict], out_dir: Path, k: int = 5, correct_f1: float = 0.5) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    rows, summary = [], {}
    for mode in ("baseline", "optimized"):
        rag.cache.clear()
        lat, tin, tout, rr, rec, answered, correct, abst_ok, unans = [], [], [], [], [], 0, 0, 0, 0
        for q in bench:
            # retrieval metrics (answerable only)
            if q.get("answerable", True) and q.get("evidence_source"):
                hits = search(rag.ix, q["question"], mode="vector" if mode == "baseline" else "hybrid", top_k=k)
                srcs = [h["source"] for h in hits]
                rec.append(q["evidence_source"] in srcs)
                rr.append(1 / (srcs.index(q["evidence_source"]) + 1) if q["evidence_source"] in srcs else 0)
            t0 = time.time()
            res = rag.ask(q["question"], mode=mode)
            lat.append(time.time() - t0)
            tin.append(res["tokens_in"]); tout.append(res["tokens_out"])
            score = f1(res["answer"], q.get("answer", "")) if not res["abstained"] else 0.0
            if q.get("answerable", True):
                if not res["abstained"]:
                    answered += 1
                    correct += score >= correct_f1
            else:
                unans += 1
                abst_ok += res["abstained"]
            rows.append({"mode": mode, "id": q["id"], "lang": q.get("lang"), "question": q["question"],
                         "answer": res["answer"], "reference": q.get("answer", ""), "f1": round(score, 3),
                         "abstained": res["abstained"], "path": res["path"], "tokens_in": res["tokens_in"],
                         "tokens_out": res["tokens_out"], "latency_s": round(lat[-1], 3), "human_ok": ""})
        n_ans = sum(1 for q in bench if q.get("answerable", True))
        lat_sorted = sorted(lat)
        summary[mode] = {
            "questions": len(bench),
            f"recall@{k}": round(sum(rec) / len(rec), 3) if rec else None,
            "mrr": round(sum(rr) / len(rr), 3) if rr else None,
            "coverage": round(answered / n_ans, 3) if n_ans else None,
            "accuracy_all_answerable": round(correct / n_ans, 3) if n_ans else None,
            "selective_accuracy": round(correct / answered, 3) if answered else None,
            "unanswerable_abstain_rate": round(abst_ok / unans, 3) if unans else None,
            "avg_tokens_total": round(statistics.mean(a + b for a, b in zip(tin, tout)), 1),
            "median_latency_s": round(statistics.median(lat), 3),
            "p95_latency_s": round(lat_sorted[int(0.95 * (len(lat) - 1))], 3),
        }
    summary["peak_ram_mb"] = peak_ram_mb()
    summary["note"] = f"Correct = token F1 >= {correct_f1} vs reference (approximate; confirm with human_ok)."
    with open(out_dir / "results.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader(); w.writerows(rows)
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False))
    return summary
