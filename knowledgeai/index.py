"""Phase 2: embeddings, FAISS (semantic), BM25 (keyword), SQLite (metadata + embedding cache)."""
import hashlib
import json
import re
import sqlite3
import time
from pathlib import Path

import faiss
import numpy as np
from rank_bm25 import BM25Okapi

from .config import SETTINGS
from .ingest import Chunk

PUNCT = re.compile(r"[।॥,.;:!?\"'()\[\]{}|/\\\-–—_*#<>=+]")


def tokenize(text: str) -> list[str]:
    return PUNCT.sub(" ", re.sub(r"(\d)[.,](\d)", r"\1\2", text.lower())).split()


class HashEmbedder:
    """Dependency-free fallback: character 3-gram hashing. Works for Bangla and English.
    Weaker than a neural model; used for tests and when no model is available."""
    name, dim = "hash-char3-512", 512

    def encode(self, texts, kind="passage"):
        out = np.zeros((len(texts), self.dim), dtype="float32")
        for i, t in enumerate(texts):
            t = f" {t.lower()} "
            for j in range(len(t) - 2):
                h = int(hashlib.md5(t[j:j + 3].encode()).hexdigest()[:8], 16)
                out[i, h % self.dim] += 1.0
        faiss.normalize_L2(out)
        return out


class STEmbedder:
    """sentence-transformers model (e5 expects 'query:'/'passage:' prefixes)."""
    def __init__(self, model_name):
        from sentence_transformers import SentenceTransformer
        self.model = SentenceTransformer(model_name, device="cpu")
        self.name, self.dim = model_name, self.model.get_sentence_embedding_dimension()

    def encode(self, texts, kind="passage"):
        prefix = "query: " if kind == "query" else "passage: "
        v = self.model.encode([prefix + t for t in texts], batch_size=SETTINGS.embed_batch,
                              normalize_embeddings=True, show_progress_bar=False)
        return np.asarray(v, dtype="float32")


def get_embedder(backend=None):
    backend = backend or SETTINGS.embed_backend
    if backend in ("auto", "st"):
        try:
            return STEmbedder(SETTINGS.embed_model)
        except Exception:
            if backend == "st":
                raise
    return HashEmbedder()


class KnowledgeIndex:
    def __init__(self, folder: Path | None = None, embedder=None):
        self.folder = Path(folder or SETTINGS.artifacts_dir)
        self.folder.mkdir(parents=True, exist_ok=True)
        self.embedder = embedder or get_embedder()
        self.db = sqlite3.connect(self.folder / "metadata.sqlite", check_same_thread=False)
        self.db.executescript("""
            CREATE TABLE IF NOT EXISTS chunks(row INTEGER PRIMARY KEY, chunk_id TEXT UNIQUE,
              doc_id TEXT, source TEXT, page INTEGER, section TEXT, lang TEXT, text TEXT);
            CREATE TABLE IF NOT EXISTS emb_cache(h TEXT, model TEXT, vec BLOB, PRIMARY KEY(h, model));""")
        self.faiss = None
        self.bm25 = None
        self.rows: list[dict] = []

    # ---------- build ----------
    def _embed_cached(self, texts):
        """Skip re-embedding unchanged text (keyed by text hash + model)."""
        name, out, todo = self.embedder.name, [None] * len(texts), []
        for i, t in enumerate(texts):
            h = hashlib.sha1(t.encode()).hexdigest()
            r = self.db.execute("SELECT vec FROM emb_cache WHERE h=? AND model=?", (h, name)).fetchone()
            if r:
                out[i] = np.frombuffer(r[0], dtype="float32")
            else:
                todo.append((i, h))
        for s in range(0, len(todo), SETTINGS.embed_batch):  # small batches for 8 GB RAM
            part = todo[s:s + SETTINGS.embed_batch]
            vecs = self.embedder.encode([texts[i] for i, _ in part])
            for (i, h), v in zip(part, vecs):
                out[i] = v
                self.db.execute("INSERT OR REPLACE INTO emb_cache VALUES(?,?,?)", (h, name, v.tobytes()))
        self.db.commit()
        return np.vstack(out).astype("float32") if out else np.zeros((0, self.embedder.dim), "float32")

    def build(self, chunks: list[Chunk]) -> dict:
        t0 = time.time()
        self.db.execute("DELETE FROM chunks")
        self.db.executemany("INSERT INTO chunks VALUES(?,?,?,?,?,?,?,?)",
                            [(i, c.chunk_id, c.doc_id, c.source, c.page, c.section, c.lang, c.text)
                             for i, c in enumerate(chunks)])
        self.db.commit()
        vecs = self._embed_cached([c.text for c in chunks])
        self.faiss = faiss.IndexFlatIP(self.embedder.dim)
        if len(vecs):
            self.faiss.add(vecs)
        faiss.write_index(self.faiss, str(self.folder / "faiss.index"))
        manifest = {"embed_model": self.embedder.name, "dim": self.embedder.dim,
                    "chunks": len(chunks), "docs": len({c.doc_id for c in chunks}),
                    "built_at": time.strftime("%Y-%m-%d %H:%M:%S"),
                    "build_seconds": round(time.time() - t0, 2)}
        (self.folder / "manifest.json").write_text(json.dumps(manifest, indent=2))
        self._load_rows()
        return manifest

    # ---------- load ----------
    def _load_rows(self):
        cur = self.db.execute("SELECT row,chunk_id,doc_id,source,page,section,lang,text FROM chunks ORDER BY row")
        keys = ["row", "chunk_id", "doc_id", "source", "page", "section", "lang", "text"]
        self.rows = [dict(zip(keys, r)) for r in cur]
        self.bm25 = BM25Okapi([tokenize(r["text"]) for r in self.rows]) if self.rows else None

    def load(self):
        m = json.loads((self.folder / "manifest.json").read_text())
        if m["embed_model"] != self.embedder.name:
            raise RuntimeError(f"Index built with {m['embed_model']}, loaded with {self.embedder.name}. Rebuild.")
        self.faiss = faiss.read_index(str(self.folder / "faiss.index"))
        self._load_rows()
        if self.faiss.ntotal != len(self.rows):
            raise RuntimeError("Corrupted index: FAISS and SQLite counts differ. Rebuild.")
        return m

    def delete_document(self, source: str) -> list[Chunk]:
        """Remove a document; caller rebuilds from remaining chunks (embeddings are cached)."""
        keep = [Chunk(r["chunk_id"], r["doc_id"], r["source"], r["page"], r["section"], r["lang"], r["text"])
                for r in self.rows if r["source"] != source]
        self.build(keep)
        return keep
