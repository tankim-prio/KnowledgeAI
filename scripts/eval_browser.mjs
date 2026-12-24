// Evaluate the exact browser pipeline (static/js/core.js + static/js/answer.js) on the
// development set (static/bench.json) and the locked holdout set (static/bench_test.json).
//
// Retrieval uses the same e5 model as the browser (transformers.js, Xenova/multilingual-e5-small).
// Answers come from the same Qwen2.5-1.5B model, served by Ollama instead of WebLLM,
// with the same prompt (KAA.buildPrompt) and the same acceptance rules (KAA.decide).
//
// Usage (GitHub Actions does this): node scripts/eval_browser.mjs
// Writes static/bench_llm.json (holdout numbers at the top level) and static/sweep.json.
import fs from "node:fs";
import vm from "node:vm";
import { performance } from "node:perf_hooks";
import { pipeline } from "@huggingface/transformers";

const S = (p) => new URL(`../static/${p}`, import.meta.url);
const read = (p) => fs.readFileSync(S(p), "utf8");
const ctx = vm.createContext({ performance, console });
vm.runInContext(read("js/core.js") + read("js/answer.js") + ";this.KA=KA;this.KAA=KAA;", ctx);
const { KA, KAA } = ctx;

const OLLAMA = process.env.OLLAMA_URL || "http://localhost:11434";
const MODEL = process.env.LLM_MODEL || "qwen2.5:1.5b";

// ---- knowledge base with the precomputed int8 chunk vectors -----------------------------
const chunks = JSON.parse(read("chunks.json"));
const meta = JSON.parse(read("emb_meta.json"));
const eb = fs.readFileSync(S("emb.bin")),
  emb = new Int8Array(eb.buffer, eb.byteOffset, eb.length);
chunks.forEach((c, i) => (c.v = Float32Array.from(emb.subarray(i * meta.dim, (i + 1) * meta.dim), (x) => x / 127)));
KA.S.chunks = chunks;
KA.index();

let embed = null;
try {
  embed = await pipeline("feature-extraction", meta.browser_model, { dtype: "q8" });
} catch (e) {
  console.warn("e5 model unavailable, falling back to character n-grams:", e.message);
}
const qvec = async (q) => (embed ? (await embed("query: " + q, { pooling: "mean", normalize: true })).data : null);

async function generate(P) {
  try {
    const r = await fetch(`${OLLAMA}/api/chat`, {
      method: "POST",
      body: JSON.stringify({
        model: MODEL,
        messages: P.msgs,
        stream: false,
        options: { temperature: P.temperature, num_predict: P.max_tokens, num_ctx: 4096 },
      }),
    });
    return r.ok ? (await r.json()).message.content : null;
  } catch {
    return null;
  }
}

const norm = (s) => KA.normNum(String(s).toLowerCase());
const isRight = (b, text, abstained) =>
  b.k.length ? !abstained && b.k.some((k) => norm(text).includes(norm(k))) : abstained;

async function run(set) {
  const B = JSON.parse(read(set)),
    QV = {},
    rows = [];
  for (const b of B) QV[b.id] = await qvec(b.q);
  const quick = KA.bench(B, QV); // retrieval + quick mode, baseline vs optimized
  for (const b of B) {
    const t0 = performance.now(),
      r = KA.answer(b.q, "optimized", QV[b.id]),
      bn = KA.isBn(b.q);
    let text = "",
      kind = "notfound",
      tokens = 0;
    if (KAA.shouldAskAI(r)) {
      const P = KAA.buildPrompt(b.q, r.hits, bn, false, null, false),
        out = await generate(P);
      if (out === null) {
        text = KAA.quickAnswer(b.q, r) || "";
        kind = text ? "quick" : "notfound";
      } else {
        const d = KAA.decide(b.q, r, out, P);
        kind = d.kind;
        text = d.text || "";
        tokens = KAA.qtok(P.msgs.map((m) => m.content).join(" ") + out);
      }
    }
    const abstained = kind === "notfound" || !text;
    rows.push({ id: b.id, q: b.q, lang: b.lang, answerable: b.k.length > 0, kind, abstained,
      correct: isRight(b, text, abstained), answer: text.slice(0, 300), s: +((performance.now() - t0) / 1000).toFixed(2), tokens });
    console.log(set, b.id, rows.at(-1).correct ? "PASS" : "FAIL", kind, text.slice(0, 90).replace(/\n/g, " "));
  }
  const A = rows.filter((r) => r.answerable),
    U = rows.filter((r) => !r.answerable),
    done = A.filter((r) => !r.abstained),
    secs = rows.map((r) => r.s).sort((a, b) => a - b);
  return {
    n: rows.length, n_answerable: A.length, n_unanswerable: U.length,
    accuracy: A.filter((r) => r.correct).length / A.length,
    coverage: done.length / A.length,
    selective_accuracy: done.length ? done.filter((r) => r.correct).length / done.length : 0,
    abstention: U.length ? U.filter((r) => r.abstained).length / U.length : 0,
    overall: rows.filter((r) => r.correct).length / rows.length,
    ai_answer_share: rows.filter((r) => r.kind === "ai").length / rows.length,
    median_s: secs[Math.floor(secs.length / 2)],
    avg_tokens: rows.reduce((a, r) => a + r.tokens, 0) / rows.length,
    quick_mode: Object.fromEntries(["baseline", "optimized"].map((m) => [m, { accuracy: quick[m].acc, abstention: quick[m].abst, recall_at_5: quick[m].recall, mrr: quick[m].mrr }])),
    rows,
  };
}

// ---- threshold sweep on the development set only (never on the holdout) ------------------
async function sweep() {
  const B = JSON.parse(read("bench.json")),
    QV = {};
  for (const b of B) QV[b.id] = await qvec(b.q);
  const points = [];
  for (let c = 0.3; c <= 0.801; c += 0.05) {
    KA.S.minConf = +c.toFixed(2);
    const o = KA.bench(B, QV).optimized;
    points.push({ minConf: KA.S.minConf, accuracy: o.acc, abstention: o.abst, overall: o.overall });
  }
  KA.S.minConf = 0.5;
  return { set: "bench.json (development)", metric: "quick mode, optimized pipeline", points };
}

const dev = await run("bench.json");
const test = await run("bench_test.json");
const out = {
  model: MODEL, embedder: meta.model, runner: "GitHub Actions ubuntu-latest, CPU", date: new Date().toISOString().slice(0, 10),
  headline: "holdout test set (static/bench_test.json)", pipeline: "static/js/core.js + static/js/answer.js (same code as the website)",
  ...Object.fromEntries(Object.entries(test).filter(([k]) => k !== "rows")),
  dev: Object.fromEntries(Object.entries(dev).filter(([k]) => k !== "rows")),
  rows: { dev: dev.rows, test: test.rows },
};
fs.writeFileSync(S("bench_llm.json"), JSON.stringify(out, null, 1));
fs.writeFileSync(S("sweep.json"), JSON.stringify(await sweep(), null, 1));
console.log("TEST", { accuracy: test.accuracy, abstention: test.abstention, ai_share: test.ai_answer_share }, "DEV", { accuracy: dev.accuracy });
