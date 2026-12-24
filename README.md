# KnowledgeAI

**Ask questions about rice-farming documents in Bangla or English and get answers that show where every fact came from.**
Free, open source, no server. The search and the AI model both run in your browser.

**Live demo:** https://tankim-prio.github.io/KnowledgeAI/

## What it does

- **Ask.** It answers from three documents (ADB 2019 climate-smart rice report, IRRI Rice Almanac 2013, Bangla Wikipedia "ধান").
- **Cite.** Every answer has source chips. Click one to see the passage with the matching words highlighted.
- **Refuse.** It says so when the documents do not contain the answer, instead of guessing.
- **Upload.** You can add your own PDF, DOCX, TXT or CSV files. Scanned PDFs are read with OCR. Files stay on your device.
- **Measure.** A Compare page shows a basic search beside the full pipeline, and a Benchmarks page shows how often it is right.

## How it works

```
documents ─► extract text (PyMuPDF, OCR) ─► clean, drop headers/footers ─► ~300-word chunks
                                                                     │
                                         e5 embeddings (int8) + BM25 index
                                                                     │
question ─► e5 vector search + BM25 ─► Reciprocal Rank Fusion ─► rerank ─► dynamic top-K
                                                                     │
           ┌──────────── AI mode: Qwen2.5 (WebLLM, WebGPU) writes an answer from the top sources
           │                         │
           │             answer check: each line's facts and numbers must appear in its cited source
           │                         │ fails?
           └── quick mode ◄──────────┘  answer built from the documents' own sentences
```

| Folder | What is inside |
|---|---|
| `static/` | The website. `js/core.js` holds search, `js/answer.js` builds prompts and checks answers, `js/app.js` is the UI, and `css/app.css` the styles. |
| `knowledgeai/` | Python tools that turn documents into chunks (PDF/DOCX/CSV extraction, OCR fallback, header removal, deduplication). |
| `scripts/` | `export_static.py` makes `chunks.json`, `build_embeddings.py` makes the e5 vectors, and `eval_browser.mjs` runs the benchmark. |
| `tests/` | pytest tests for ingestion, retrieval and verification. |
| `.github/workflows/` | They build the embeddings, run the evaluation and deploy to GitHub Pages. |

## Results

The evaluation runs the **same JavaScript as the website** (`scripts/eval_browser.mjs`) on two question sets:

- `static/bench.json`: 30 development questions, used while building and tuning.
- `static/bench_test.json`: 25 holdout questions, written separately and never used for tuning. They include 6 questions whose answers are not in the documents.

An answer counts as correct when it contains the reference fact. For a question with no answer in the documents, refusing counts as correct. The latest numbers are on the [Benchmarks page](https://tankim-prio.github.io/KnowledgeAI/#benchmarks) and in `static/bench_llm.json` after each evaluation run.

Latest run (GitHub Actions, 2026-12-24, Qwen2.5-1.5B via Ollama, e5 search):

| | Holdout (25) | Development (30) |
|---|---|---|
| Answer accuracy (answerable questions) | 63% | 80% |
| Accuracy when it answers | 71% | – |
| Refuses unanswerable questions | 100% | 100% |
| Answers written by the AI (the rest fall back to document sentences) | 52% | – |
| Median time per question (CPU runner) | 9.2 s | – |

For comparison, quick mode (no AI) on the holdout set gets 58% accuracy and 83% refusals, and a basic vector-search baseline gets 58% and 0%.
The gap between development and holdout accuracy shows the system fits its own development questions better than new ones.
Most holdout misses are range answers ("25–50%"), a share figure from the Rice Almanac, and one Bangla question.
The numbers come from automatic key-fact matching on small sets, so treat them as indicative.

## Limitations

- The free in-browser model (Qwen2.5 1.5B) writes short, simple answers, and its Bangla is weaker than its English. When its answer fails the check, the app shows document sentences instead.
- AI mode needs a computer browser with WebGPU (Chrome or Edge) and a one-time download of about 1 GB. Phones use quick mode.
- The answer check compares words and numbers. It cannot judge meaning, so a wrong combination of true facts can occasionally pass.
- The Bangla document was read with OCR and contains recognition errors.

## Run it yourself

```bash
pip install -r requirements.txt
python scripts/export_static.py data/raw       # documents -> static/chunks.json
python scripts/build_embeddings.py             # -> static/emb.bin (needs internet once)
cd static && python -m http.server 8000        # open http://localhost:8000
pytest -q
```

## How I built this

I designed the system, made its decisions and tested it. I used an AI coding assistant (Claude) to write and refactor much of the code. The main decisions, and the bugs found while testing the live site, are in [DECISIONS.md](DECISIONS.md).

Sources and licenses: [SOURCES.md](SOURCES.md). Code license: MIT.
