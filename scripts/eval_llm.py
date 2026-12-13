"""Benchmark the full RAG pipeline (e5 hybrid retrieval + Qwen2.5-1.5B via Ollama) on static/bench.json.
Runs in GitHub Actions; writes static/bench_llm.json. Scoring: key-fact match (same rule as the browser benchmark)."""
import json, re, statistics, tempfile, time
from pathlib import Path

from knowledgeai.index import KnowledgeIndex, STEmbedder
from knowledgeai.ingest import Chunk
from knowledgeai.rag import RAG
from knowledgeai.config import SETTINGS

ROOT = Path(__file__).resolve().parent.parent
BN = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
norm = lambda s: re.sub(r"(\d)[.,](\d)", r"\1\2", s.lower().translate(BN))

raw = json.loads((ROOT / "static/chunks.json").read_text(encoding="utf-8"))
chunks = [Chunk(c["id"], c["s"], c["s"], c.get("p"), None, c["l"], c["t"]) for c in raw]
ix = KnowledgeIndex(Path(tempfile.mkdtemp()), embedder=STEmbedder(SETTINGS.embed_model))
ix.build(chunks)
rag = RAG(ix)
rows = []
for b in json.loads((ROOT / "static/bench.json").read_text(encoding="utf-8")):
    t0 = time.time(); r = rag.ask(b["q"]); dt = time.time() - t0
    ans = bool(b["k"]); txt = norm(r["answer"])
    ok = (not r["abstained"] and any(norm(k) in txt for k in b["k"])) if ans else r["abstained"]
    rows.append({"id": b["id"], "q": b["q"], "answer": r["answer"], "abstained": r["abstained"], "path": r["path"],
                 "correct": ok, "answerable": ans, "tokens": r["tokens_in"] + r["tokens_out"], "s": round(dt, 2)})
    print(b["id"], ok, r["path"], r["answer"][:100].replace("\n", " "))
A = [r for r in rows if r["answerable"]]; U = [r for r in rows if not r["answerable"]]; done = [r for r in A if not r["abstained"]]
out = {"model": SETTINGS.llm_model, "embedder": SETTINGS.embed_model, "date": time.strftime("%Y-%m-%d"),
       "n": len(rows), "accuracy": sum(r["correct"] for r in A) / len(A), "coverage": len(done) / len(A),
       "selective_accuracy": sum(r["correct"] for r in done) / max(1, len(done)),
       "abstention": sum(r["abstained"] for r in U) / max(1, len(U)), "overall": sum(r["correct"] for r in rows) / len(rows),
       "median_s": statistics.median(r["s"] for r in rows), "avg_tokens": statistics.mean(r["tokens"] for r in rows),
       "runner": "GitHub Actions ubuntu-latest, CPU", "rows": rows}
(ROOT / "static/bench_llm.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print({k: v for k, v in out.items() if k != "rows"})
