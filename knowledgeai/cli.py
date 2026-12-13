"""Usage:
  python -m knowledgeai.cli build [data/raw]
  python -m knowledgeai.cli ask "question" [--baseline]
  python -m knowledgeai.cli eval data/benchmark/development/dev.jsonl
"""
import json
import sys
from pathlib import Path

from .config import ROOT, SETTINGS
from .index import KnowledgeIndex


def main(argv=None):
    a = argv or sys.argv[1:]
    if not a:
        print(__doc__); return
    ix = KnowledgeIndex()
    if a[0] == "build":
        from .ingest import ingest_dir
        chunks, fails = ingest_dir(Path(a[1]) if len(a) > 1 else SETTINGS.raw_dir)
        print(json.dumps(ix.build(chunks), indent=2))
        for f in fails:
            print("FAILED:", f)
        return
    ix.load()
    from .rag import RAG, to_json
    rag = RAG(ix)
    if a[0] == "ask":
        print(to_json(rag.ask(a[1], mode="baseline" if "--baseline" in a else "optimized")))
    elif a[0] == "eval":
        from .evaluate import evaluate, load_bench
        print(json.dumps(evaluate(rag, load_bench(Path(a[1])), ROOT / "reports" / "benchmark"), indent=2))


if __name__ == "__main__":
    main()
