# KnowledgeAI — instructions for Claude (keep short)
Goal: free, CPU-only RAG with citations, verification, abstention, Bangla+English, measured benchmarks.
Hardware: i3 8th gen, 8 GB RAM, HDD, no GPU, Windows. No paid API/service/card. Full spec: docs/spec (read only if needed).

Layout: static/ (website: js/core.js search, js/answer.js prompts+checks, js/app.js UI), knowledgeai/ (Python ingestion), scripts/ (export, embeddings, eval_browser.mjs), tests/.
Flow: ingest -> chunk -> embed (e5-small or hash fallback) -> FAISS+BM25+SQLite -> hybrid RRF + rerank
-> dynamic top-K -> router (extractive skips LLM) -> token budget -> Ollama qwen2.5:1.5b -> verify -> answer|abstain.

Rules:
- Targeted edits only; never rewrite unchanged files. Read a file before editing it.
- Settings live in config.py. Add a test for every behaviour change; run `pytest -q`.
- Never report a score that did not come from `cli eval` on a documented benchmark.
- Keep data/benchmark/test untouched until final evaluation.
- Reply in simple Bengali; code and docs in English. Summaries: files changed + test result only.
