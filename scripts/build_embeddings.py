"""Embed static/chunks.json with multilingual-e5-small (run in GitHub Actions; free).
Writes static/emb.bin (int8, row-major, value = round(v*127) of the L2-normalized vector) and static/emb_meta.json."""
import json
from pathlib import Path

import numpy as np
from sentence_transformers import SentenceTransformer

ROOT = Path(__file__).resolve().parent.parent
MODEL = "intfloat/multilingual-e5-small"
chunks = json.loads((ROOT / "static/chunks.json").read_text(encoding="utf-8"))
m = SentenceTransformer(MODEL, device="cpu")
v = m.encode(["passage: " + c["t"] for c in chunks], batch_size=32, normalize_embeddings=True, show_progress_bar=True)
q = np.clip(np.round(v * 127), -127, 127).astype(np.int8)
(ROOT / "static/emb.bin").write_bytes(q.tobytes())
(ROOT / "static/emb_meta.json").write_text(json.dumps({"model": MODEL, "browser_model": "Xenova/multilingual-e5-small",
                                                        "dim": int(q.shape[1]), "n": len(chunks), "scale": 127}))
print("embedded", q.shape)
