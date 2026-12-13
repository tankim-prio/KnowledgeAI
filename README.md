---
title: KnowledgeAI
emoji: 📚
colorFrom: blue
colorTo: green
sdk: gradio
app_file: app.py
pinned: false
license: mit
---

# KnowledgeAI

Evidence-grounded question answering over your own documents. It returns an answer with sources when
the evidence supports it and says "not found" when it does not. It works in Bangla and English, runs on
a CPU, and costs nothing (no paid APIs or cards).

## How it works
```
Documents -> extract/clean -> chunk (+source, page, section, lang) -> embed -> FAISS + BM25 + SQLite
Question  -> cache -> hybrid search (RRF) -> rerank -> dynamic top-K -> router
          -> [easy: extractive answer, 0 LLM tokens] | [else: token budget -> local LLM]
          -> verify claims & citations -> answer + sources  |  abstain (one retry max)
```
| Baseline | Optimized |
|---|---|
| vector search, fixed top-5, always LLM, no checks | hybrid + rerank + dynamic top-K + router + budget + verification |

## Setup (Windows, CPU)
```powershell
py -3.12 -m venv .venv; .venv\Scripts\activate
pip install -r requirements.txt
pip install sentence-transformers psutil   # neural multilingual embeddings (~0.5 GB model download)
# LLM: install Ollama (free) from ollama.com, then:
ollama pull qwen2.5:1.5b
```
Without sentence-transformers the system falls back to a hashing embedder, which is weaker but has no dependencies.
Without Ollama, the optimized mode still answers from the extractive path, and the baseline mode reports an error.

## Use
```powershell
python -m knowledgeai.cli build data/raw          # index your documents
python -m knowledgeai.cli ask "your question"     # add --baseline to compare
python -m knowledgeai.cli eval data/benchmark/development/dev.jsonl
python app.py                                     # UI: Playground, Documents, Compare, Benchmarks
pytest -q
```

## Benchmark format (JSONL)
`{"id","question","answer","lang","answerable","evidence_source"}`. See `data/benchmark/development/dev_template.jsonl`.
Reported metrics are recall@5, MRR, coverage, accuracy, selective accuracy, unanswerable-abstain rate,
tokens, median/P95 latency, and RAM. Accuracy is scored automatically with token F1, which is only an
approximation, so review the `human_ok` column in `reports/benchmark/results.csv` by hand.
Keep `data/benchmark/test/` as a holdout and use it only for the final run.

## Results
No results have been published yet. Every number here will come from `cli eval` and will state the dataset, its size, the models, and the date.

## Limitations
- The 1.5B LLM on a CPU takes several seconds per answer, and its Bangla generation is weaker than its English.
- Claim verification is lexical (word and number overlap), so it can miss paraphrased support.
- Conflict detection is a heuristic that compares the numbers in the top sources.
- Token counts are estimates (no tokenizer).
- The unit tests use fictional sample files (`tests/fixtures`). The demo corpus is real; see SOURCES.md.
- Scanned PDFs need the tesseract CLI with `ben` and `eng` data for OCR.
- `data/benchmark/development/dev.jsonl` is a 9-question seed set, not a full benchmark yet.

## Live demo
**https://tankim-prio.github.io/KnowledgeAI/**

The full pipeline (e5 + FAISS + BM25 hybrid retrieval, Qwen2.5-1.5B via Ollama, verification) was measured on the 30-question development set in GitHub Actions on 2026-12-13. It scored 80% answer accuracy on answerable questions and 80% correct abstention on unanswerable ones, with a median of 12.8 s per question on a CPU runner (`static/bench_llm.json`). This is a small development set scored by key-fact matching, not a human-reviewed holdout.

 is free and needs no account, key or server. GitHub Actions embeds the chunks with multilingual-e5-small, runs the LLM benchmark with Qwen2.5-1.5B, and deploys `static/` to GitHub Pages on every push. In the browser, the app runs hybrid vector + BM25 retrieval, and Qwen2.5-1.5B (WebLLM, WebGPU) reads the top chunks and writes a cited, verified answer.

The full web app (8 pages: Dashboard, AI Playground, Documents upload, Knowledge Base, Compare, Benchmarks, Docs, Settings) is in `static/`, and its benchmark runs live in the browser. On the 30-question development set (`static/bench.json`), the optimized pipeline scored 76% answer accuracy against 28% for the baseline, refused 80% of the unanswerable questions, and used 47% fewer context tokens. These scores come from key-fact matching, not a human-reviewed test.

It is a static, serverless page. Hybrid retrieval and extractive answers run in the browser over the corpus in [SOURCES.md](SOURCES.md). Rebuild it with `python scripts/export_static.py data/raw`, then upload `static/index.html` and `static/chunks.json`.

## Free public demo (Gradio alternative)
Push this repo to a Hugging Face Space (Gradio SDK, free CPU). Before you do, check the current terms
and remember that the Space has no Ollama, so it runs in extractive mode unless you add a small model.
