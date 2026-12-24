"""Central settings. Change values here, not in code."""
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


@dataclass
class Settings:
    raw_dir: Path = ROOT / "data" / "raw"
    artifacts_dir: Path = ROOT / "artifacts"
    # Chunking (words approximate tokens on CPU without a tokenizer)
    chunk_words: int = 300
    overlap_words: int = 60
    min_chunk_words: int = 120
    max_file_mb: int = 50
    # Embeddings: "auto" tries sentence-transformers, falls back to hashing
    embed_model: str = "intfloat/multilingual-e5-small"
    embed_backend: str = "auto"  # auto | st | hash
    embed_batch: int = 16
    # Retrieval
    top_k_max: int = 8
    top_k_min: int = 2
    rrf_k: int = 60
    # Generation: Ollama on your own computer (free, local)
    llm_model: str = "qwen2.5:1.5b"
    ollama_url: str = "http://localhost:11434"
    temperature: float = 0.1
    max_answer_tokens: int = 384
    context_token_budget: int = 1200
    # Verification / abstention
    min_support: float = 0.5      # fraction of answer sentences supported
    min_retrieval_score: float = 0.15
    allowed_ext: tuple = field(default=(".pdf", ".docx", ".txt", ".csv", ".md"))


SETTINGS = Settings()
