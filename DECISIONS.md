# Decisions and lessons

These are short notes on why the system is built the way it is. Each entry gives the decision, the
alternatives considered, and the reason.

## Architecture

**1. Run everything in the browser, with no server.**
The alternatives were a FastAPI backend and a Hugging Face Gradio Space. The project had to cost
nothing and require no card, and the free Gradio and Docker Spaces turned out to need payment. GitHub
Pages is free for public repositories, and running in the browser also keeps uploaded files private.
The cost is that AI mode needs WebGPU and a one-time model download.

**2. Hybrid retrieval: e5 vectors plus BM25, fused with Reciprocal Rank Fusion.**
Vector search finds paraphrases, and BM25 finds exact names and numbers such as "BRRI Dhan 75". RRF
merges the two rankings by position, so their scores, which use different scales, never need to be
calibrated against each other. On the development set, hybrid retrieval reached 100% Recall@5 against
92% for vectors alone.

**3. multilingual-e5-small, stored as int8.**
It is small enough for a browser, handles Bangla and English, and can match a Bangla question to an
English passage. Storing 660 chunk vectors as int8 takes about 250 KB instead of 1 MB.

**4. A small local model (Qwen2.5, 0.5B to 3B) instead of a hosted API.**
Hosted APIs need keys and can bill. Small models make mistakes, so the design assumes the model can be
wrong and checks its answer (decision 6).

**5. Two answer modes.**
Quick mode builds the answer from the documents' own sentences, which is instant and works everywhere.
AI mode writes an explanation. If the AI's answer fails the check, quick mode is shown instead, so the
user never gets nothing.

**6. Check every answer line against its cited source.**
Each line's content words must appear in the cited chunk, and so must every number. When a line
contains several numbers, they must all come from the same chunk. At least 70% of lines must pass, and
for "how much / কত" questions the key number from the documents must appear. This is lexical, not
semantic. It is a guard, not proof.

**7. Small prompts.**
Only the top 4 chunks (6 in "More detail") are sent, trimmed to a token budget. Compared with a fixed
top-5, this sends roughly half the text, which matters on 4096-token models.

## Evaluation

**8. Two question sets.**
`bench.json` (30 questions) was used during development. `bench_test.json` (25 questions) was written
later, covers the Rice Almanac, and is never used for tuning. Holdout accuracy is lower than
development accuracy, which shows that some tuning fitted the development questions.

**9. A fair baseline.**
The first baseline only read the top chunk and could never refuse, which flattered the comparison.
It now takes the best sentence from the top 5 vector results.

**10. Evaluate the code users actually run.**
An earlier evaluation used the Python pipeline, which differed from the website. `eval_browser.mjs`
now loads `core.js` and `answer.js` directly. Only the model runtime differs: Ollama in CI instead of
WebLLM in the browser, with the same Qwen2.5 weights.

**11. Choose thresholds on the development set.**
`sweep.json` lists accuracy and refusal rate for each confidence threshold, and the Benchmarks page
shows the table.

**12. Only ask the model when search found evidence.**
The first CI run on the holdout set showed AI mode refusing only 50% of unanswerable questions,
against 83% in quick mode. The model was being called even when retrieval said the evidence was weak.
Now the model is called only when quick mode would answer. This change was motivated by holdout
results, so the holdout set is no longer completely untouched. A fresh holdout set is the next step.

## Bugs found by testing the live site

- **Bangla answers silently failed.** Bangla text uses about three times more tokens per character
  than English. Four chunks went over the model's 4096-token context, so every Bangla AI answer threw
  an error and fell back to quick mode. The fix is a token estimate per script and a prompt budget.
- **A false fact passed the check.** The model joined "173.3" and "0.66" from different sentences into
  one false claim, and both numbers were somewhere in the sources. Now numbers must come from the
  line's own cited source, together.
- **Citations were missing.** The 1.5B model often omits [S1] tags, and the first checker rejected
  every such answer. Now the best-matching source is attached, and the check still runs.
- **The GPU device was lost.** In a hidden browser tab the WebGPU device can be reset. The engine is
  now recreated and the request retried once.
- **Headers polluted chunks.** Repeated page headers ("Climate-Smart Practices … 4") matched many
  questions. Lines that repeat on at least 30% of pages are now removed.
- **Decimals were split.** "5.11" was tokenized as "5" and "11". Decimals are now joined before
  tokenizing.
