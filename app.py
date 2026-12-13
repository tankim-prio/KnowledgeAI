"""Gradio UI: Playground, Documents, Compare, Benchmarks.  Run: python app.py"""
import json
import shutil
from pathlib import Path

import gradio as gr

from knowledgeai.config import ROOT, SETTINGS
from knowledgeai.index import KnowledgeIndex
from knowledgeai.ingest import ingest_dir
from knowledgeai.rag import RAG

ix = KnowledgeIndex()
try:
    ix.load()
except Exception:  # first start (e.g. on the Space): build from bundled documents
    SETTINGS.raw_dir.mkdir(parents=True, exist_ok=True)
    ix.build(ingest_dir(SETTINGS.raw_dir)[0])
rag = RAG(ix)


def fmt(res):
    src = "\n".join(f"- [S{s['n']}] {s['source']} p.{s['page'] or '-'} ({s['chunk_id']})" for s in res["sources"])
    meta = (f"path: {res['path']} | confidence: {res['confidence']} | tokens: "
            f"{res['tokens_in']}+{res['tokens_out']} | {res['latency_s']}s")
    note = f"\n\n> {res['note']}" if res.get("note") else ""
    return f"{res['answer']}{note}\n\n**Sources**\n{src or '-'}\n\n`{meta}`"


def ask(q):
    return fmt(rag.ask(q)) if q.strip() else ""


def compare(q):
    return (fmt(rag.ask(q, "baseline")), fmt(rag.ask(q, "optimized"))) if q.strip() else ("", "")


def upload(files):
    for f in files or []:
        shutil.copy(f, SETTINGS.raw_dir / Path(f).name)
    chunks, fails = ingest_dir(SETTINGS.raw_dir)
    m = ix.build(chunks)
    rag.cache.clear()
    return json.dumps({**m, "failures": fails}, indent=2), doc_table()


def remove(name):
    p = SETTINGS.raw_dir / name
    if p.exists():
        p.unlink()
    ix.delete_document(name)
    rag.cache.clear()
    return doc_table()


def doc_table():
    counts = {}
    for r in ix.rows:
        counts.setdefault(r["source"], [0, r["lang"]])[0] += 1
    return [[s, c, l] for s, (c, l) in sorted(counts.items())]


def bench():
    p = ROOT / "reports" / "benchmark" / "summary.json"
    return p.read_text() if p.exists() else "No benchmark yet. Run: python -m knowledgeai.cli eval <file>"


with gr.Blocks(title="KnowledgeAI") as demo:
    gr.Markdown("# KnowledgeAI\nEvidence-grounded answers with sources. Bangla + English. Runs locally, free.")
    with gr.Tab("Playground"):
        q = gr.Textbox(label="Question / প্রশ্ন")
        out = gr.Markdown()
        q.submit(ask, q, out)
        gr.Button("Ask").click(ask, q, out)
    with gr.Tab("Documents"):
        files = gr.File(file_count="multiple", file_types=list(SETTINGS.allowed_ext))
        status = gr.Code(language="json")
        table = gr.Dataframe(headers=["source", "chunks", "lang"], value=doc_table())
        gr.Button("Upload & index").click(upload, files, [status, table])
        name = gr.Textbox(label="File name to remove")
        gr.Button("Remove").click(remove, name, table)
    with gr.Tab("Compare"):
        cq = gr.Textbox(label="Question")
        with gr.Row():
            b, o = gr.Markdown(label="Baseline"), gr.Markdown(label="Optimized")
        gr.Button("Compare").click(compare, cq, [b, o])
    with gr.Tab("Benchmarks"):
        gr.Markdown("Metrics: recall@k / MRR = retrieval quality; coverage = share answered; "
                    "selective_accuracy = correct among answered; tokens & latency per question.")
        bj = gr.Code(value=bench(), language="json")
        gr.Button("Refresh").click(bench, None, bj)

if __name__ == "__main__":
    demo.launch()
