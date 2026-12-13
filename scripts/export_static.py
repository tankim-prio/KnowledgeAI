"""Export chunks for the static browser demo.  python scripts/export_static.py [data/raw]"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from knowledgeai.config import ROOT, SETTINGS  # noqa: E402
from knowledgeai.ingest import ingest_dir  # noqa: E402

src = Path(sys.argv[1]) if len(sys.argv) > 1 else SETTINGS.raw_dir
chunks, fails = ingest_dir(src)
out = ROOT / "static" / "chunks.json"
out.write_text(json.dumps([{"id": c.chunk_id, "s": c.source, "p": c.page, "l": c.lang, "t": c.text}
                           for c in chunks], ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"{len(chunks)} chunks from {len({c.source for c in chunks})} files -> {out} ({out.stat().st_size // 1024} KB)")
for f in fails:
    print("FAILED:", f)
