from pathlib import Path
import pytest
from knowledgeai.ingest import chunk_document, ingest_dir, detect_lang, validate
from knowledgeai.index import KnowledgeIndex, HashEmbedder
from knowledgeai.retrieve import search, rrf
from knowledgeai.rag import RAG, support

FIX = Path(__file__).parent / "fixtures"


@pytest.fixture
def ix(tmp_path):
    chunks, fails = ingest_dir(FIX)
    assert not fails
    i = KnowledgeIndex(tmp_path, embedder=HashEmbedder())
    i.build(chunks)
    return i


def test_lang_and_chunks():
    assert detect_lang("এটি বাংলা") == "bn" and detect_lang("hello") == "en"
    cs = chunk_document(FIX / "sample_en.txt")
    assert cs and all(c.source == "sample_en.txt" and c.chunk_id for c in cs)
    assert any(c.section for c in cs)  # short sections are merged, headings kept as metadata


def test_validate_rejects_exe(tmp_path):
    p = tmp_path / "x.exe"; p.write_text("x")
    with pytest.raises(ValueError):
        validate(p)


def test_rrf():
    assert rrf([[(1, .9), (2, .5)], [(2, 3.0), (3, 1.0)]], 60)[0][0] == 2


def test_hybrid_traceable(ix):
    hits = search(ix, "urea per hectare Alpha")
    assert hits[0]["source"] == "sample_en.txt" and hits[0]["chunk_id"]


def test_reload_and_corruption_check(ix):
    j = KnowledgeIndex(ix.folder, embedder=HashEmbedder())
    assert j.load()["chunks"] == len(ix.rows)


def test_support_rejects_invented_number():
    assert support("Duration is 999 days.", "growth duration is 140 days") == 0.0
    assert support("Growth duration is 140 days.", "its growth duration is 140 days") == 1.0


def test_grounded_answer(ix):
    fake = lambda p, s: "Apply 120 kg of urea per hectare in three splits [S1]."
    r = RAG(ix, generate=fake).ask("How much urea for Alpha per hectare?")
    assert not r["abstained"] and r["sources"]


def test_hallucination_abstains(ix):
    fake = lambda p, s: "Apply 500 kg of potash weekly [S1]."
    r = RAG(ix, generate=fake).ask("How much urea for Alpha per hectare?")
    assert r["abstained"]


def test_bad_citation_abstains(ix):
    fake = lambda p, s: "Apply 120 kg of urea per hectare [S9]."
    assert RAG(ix, generate=fake).ask("How much urea for Alpha?")["abstained"]


def test_llm_offline_falls_back(ix):
    def down(p, s): raise ConnectionError("offline")
    r = RAG(ix, generate=down).ask("What is the growth duration of Alpha?")
    assert r["path"] in ("extractive", "extractive-fallback", "abstain")


def test_bangla_query(ix):
    hits = search(ix, "বিটা জাতের জীবনকাল")
    assert hits[0]["source"] == "sample_bn.txt"


def test_cache_and_delete(ix):
    rag = RAG(ix, generate=lambda p, s: "NOT_FOUND")
    rag.ask("anything here"); assert rag.ask("anything here")["cached"]
    ix.delete_document("sample_bn.txt")
    assert all(r["source"] != "sample_bn.txt" for r in ix.rows)
