"""Phase 1: validate, extract, clean, dedupe, detect language, chunk."""
import csv
import hashlib
import re
import unicodedata
from dataclasses import dataclass, asdict
from pathlib import Path

from .config import SETTINGS

BN_RE = re.compile(r"[ঀ-৿]")


@dataclass
class Chunk:
    chunk_id: str
    doc_id: str
    source: str
    page: int | None
    section: str | None
    lang: str
    text: str

    def to_dict(self):
        return asdict(self)


def detect_lang(text: str) -> str:
    letters = [c for c in text if c.isalpha()]
    if not letters:
        return "unknown"
    bn = sum(1 for c in letters if BN_RE.match(c))
    return "bn" if bn / len(letters) > 0.3 else "en"


def clean(text: str) -> str:
    text = unicodedata.normalize("NFC", text)
    text = text.replace("­", "")
    text = re.sub(r"-\n(?=\w)", "", text)          # join hyphenated line breaks
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def validate(path: Path) -> None:
    if path.suffix.lower() not in SETTINGS.allowed_ext:
        raise ValueError(f"Unsupported file type: {path.suffix}")
    if path.stat().st_size > SETTINGS.max_file_mb * 1024 * 1024:
        raise ValueError(f"File too large: {path.name}")


def extract(path: Path) -> list[tuple[int | None, str]]:
    """Return [(page_number, text)]. Never executes file content."""
    ext = path.suffix.lower()
    if ext == ".pdf":
        import pymupdf
        with pymupdf.open(path) as doc:
            return [(i + 1, p.get_text()) for i, p in enumerate(doc)]
    if ext == ".docx":
        import docx
        d = docx.Document(str(path))
        parts = [p.text for p in d.paragraphs]
        for t in d.tables:
            parts += [" | ".join(c.text for c in r.cells) for r in t.rows]
        return [(None, "\n".join(parts))]
    if ext == ".csv":
        with open(path, newline="", encoding="utf-8", errors="replace") as f:
            rows = list(csv.reader(f))
        if not rows:
            return [(None, "")]
        head = rows[0]
        lines = ["; ".join(f"{h}: {v}" for h, v in zip(head, r)) for r in rows[1:]]
        return [(None, "\n".join(lines))]
    return [(None, path.read_text(encoding="utf-8", errors="replace"))]


HEADING_RE = re.compile(r"^(#{1,6} .+|[A-Z0-9][^\n.!?]{2,80}:?|\d+(\.\d+)*\s+\S.{0,80})$")


def split_sections(text: str) -> list[tuple[str | None, str]]:
    sections, head, buf = [], None, []
    for line in text.split("\n"):
        s = line.strip()
        if s and len(s.split()) <= 10 and HEADING_RE.match(s) and not s.endswith("."):
            if buf:
                sections.append((head, "\n".join(buf)))
            head, buf = s.lstrip("# ").rstrip(":"), []
        else:
            buf.append(line)
    if buf:
        sections.append((head, "\n".join(buf)))
    return sections


def window(words: list[str], size: int, overlap: int):
    step = max(1, size - overlap)
    for i in range(0, max(1, len(words) - overlap), step):
        yield words[i:i + size]


def chunk_document(path: Path) -> list[Chunk]:
    validate(path)
    doc_id = hashlib.sha1(path.name.encode()).hexdigest()[:10]
    chunks, seen = [], set()
    for page, raw in extract(path):
        for section, body in split_sections(clean(raw)):
            words = body.split()
            if len(words) < 5:
                continue
            for w in window(words, SETTINGS.chunk_words, SETTINGS.overlap_words):
                text = " ".join(w)
                h = hashlib.sha1(text.lower().encode()).hexdigest()
                if h in seen:  # exact duplicate within doc
                    continue
                seen.add(h)
                chunks.append(Chunk(f"{doc_id}-{len(chunks):04d}", doc_id, path.name,
                                    page, section, detect_lang(text), text))
    return chunks


def ingest_dir(folder: Path) -> tuple[list[Chunk], list[str]]:
    """Ingest every supported file; return chunks and a list of failures."""
    all_chunks, failures, seen = [], [], set()
    for p in sorted(folder.rglob("*")):
        if not p.is_file() or p.suffix.lower() not in SETTINGS.allowed_ext:
            continue
        try:
            for c in chunk_document(p):
                h = hashlib.sha1(c.text.lower().encode()).hexdigest()
                if h not in seen:  # cross-document exact duplicates
                    seen.add(h)
                    all_chunks.append(c)
        except Exception as e:  # record, don't crash the batch
            failures.append(f"{p.name}: {e}")
    return all_chunks, failures
