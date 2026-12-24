/* app.js - user interface: pages, chat, uploads, settings, benchmark views.
 * Uses KA (js/core.js) for search and KAA (js/answer.js) for answers.
 */
const { NUMW, relevantSentences, quickAnswer, checkAnswer, followUps } = KAA;
{
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const pct = (x) => (100 * x).toFixed(0) + "%";
  const LIC = {
    "ADB_2019_Climate_Smart_Rice_BD_KH_NP.pdf": [
      "Climate-Smart Practices for Intensive Rice-Based Systems in Bangladesh, Cambodia, and Nepal (ADB, 2019)",
      "CC BY 3.0 IGO",
    ],
    "IRRI_GRiSP_2013_Rice_Almanac.pdf": ["Rice Almanac, 4th edition (GRiSP / IRRI, 2013)", "CC BY-NC-SA 3.0"],
    "Wikipedia_bn_Dhan.pdf": ["ধান, Bangla Wikipedia (OCR text)", "CC BY-SA 4.0"],
  };
  const PAGES = [
    ["dashboard", "Home", "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"],
    ["playground", "Ask", "M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z"],
    ["documents", "Your files", "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6"],
    ["knowledge", "Library", "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5"],
    ["compare", "Compare", "M7 4v16M17 4v16M3 8h8M13 16h8"],
    ["benchmarks", "Benchmarks", "M4 20V10M10 20V4M16 20v-7M22 20H2"],
    ["docs", "How it works", "M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM18 19v2H6"],
    [
      "config",
      "Settings",
      "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12h2M3 12h2M12 3v2M12 19v2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4",
    ],
  ];
  $("nav").innerHTML = PAGES.map(
    ([id, l, d]) =>
      `${id === "compare" ? '<div class="navh" data-t="n-rev">For reviewers</div>' : ""}<a href="#${id}" data-p="${id}" data-t="n-${id}x"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>${l}</a>`,
  ).join("");
  const icon = (d) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const P = Object.fromEntries(PAGES.map((p) => [p[0], p]));
  $("bnav").innerHTML =
    ["dashboard", "playground", "documents", "knowledge"]
      .map(
        (id) =>
          `<a href="#${id}" data-p="${id}">${icon(P[id][2])}<span data-t="n-${id}">${P[id][1].replace("Your f", "F")}</span></a>`,
      )
      .join("") +
    `<button type="button" id="morebtn">${icon("M4 6h16M4 12h16M4 18h16")}<span data-t="n-more">More</span></button>`;
  $("more").innerHTML = '<div class="navh" data-t="n-rev">For reviewers</div>' + ["compare", "benchmarks", "docs", "config"]
    .map((id) => `<a href="#${id}" data-t="n-${id}">${P[id][1]}</a>`)
    .join("");
  $("morebtn").onclick = () => $("more").classList.toggle("on");
  function route() {
    $("more").classList.remove("on");
    const h = (location.hash || "#dashboard").slice(1),
      id = PAGES.some((p) => p[0] === h) ? h : "dashboard";
    document.querySelectorAll(".page").forEach((p) => p.classList.toggle("on", p.id === "p-" + id));
    document.querySelectorAll(".nav a,.bnav a").forEach((a) => a.classList.toggle("on", a.dataset.p === id));
    window.scrollTo(0, 0);
  }
  addEventListener("hashchange", route);
  route();
  try {
    const st = JSON.parse(localStorage.getItem("ka-settings") || "{}");
    if (st.k) KA.S.topK = st.k;
    if (st.c) KA.S.minConf = st.c;
  } catch (e) {}
  const T = {
    bn: {
      side: "বিনামূল্যে, সার্ভার ছাড়া। সবকিছু আপনার ব্রাউজারে চলে।",
      "h-dash": "নলেজ হাব",
      "p-dash": "ধান চাষ নিয়ে বাংলা বা ইংরেজিতে যেকোনো প্রশ্ন করুন। প্রতিটি উত্তরে সোর্স দেখানো হয়।",
      ask: "জিজ্ঞাসা",
      "h-pg": "এআই প্লেগ্রাউন্ড",
      "p-pg": "উত্তর শুধু ডকুমেন্ট থেকে আসে, সোর্সসহ।",
      "ph-ask": "প্রশ্ন লিখুন…",
      "h-docs-up": "ডকুমেন্ট",
      "h-kb": "নলেজ বেস",
      "h-cmp": "তুলনা",
      "h-bm": "বেঞ্চমার্ক",
      "h-dc": "ডক্স",
      "h-set": "সেটিংস",
      "n-dashboard": "হোম",
      "n-playground": "প্রশ্ন",
      "n-documents": "ফাইল",
      "n-compare": "তুলনা",
      "n-rev": "রিভিউয়ারদের জন্য",
      "n-more": "আরও",
      "n-knowledge": "লাইব্রেরি",
      "n-benchmarks": "বেঞ্চমার্ক",
      "n-docs": "ডক্স",
      "n-config": "সেটিংস",
      "n-dashboardx": "ড্যাশবোর্ড",
      "n-playgroundx": "এআই প্লেগ্রাউন্ড",
      "n-documentsx": "ডকুমেন্ট",
      "n-knowledgex": "নলেজ বেস",
      "n-comparex": "তুলনা",
      "n-benchmarksx": "বেঞ্চমার্ক",
      "n-docsx": "ডক্স",
      "n-configx": "সেটিংস",
      "more-detail": "টেকনিক্যাল বিস্তারিত",
      "en-ai": "AI চালু করুন",
      "new-chat": "নতুন চ্যাট",
      "search-in": "খুঁজুন",
    },
  };
  const ORIG = new Map();
  let LANG = "en";
  try {
    LANG = localStorage.getItem("ka-lang") || "en";
  } catch (e) {}
  function applyLang() {
    document.querySelectorAll("[data-t]").forEach((e) => {
      const k = e.dataset.t;
      const svg = e.querySelector("svg");
      if (!ORIG.has(e)) ORIG.set(e, svg ? e.lastChild.textContent : e.textContent);
      const v = LANG === "bn" && T.bn[k] ? T.bn[k] : ORIG.get(e);
      if (svg) e.lastChild.textContent = v;
      else e.textContent = v;
    });
    document.querySelectorAll("[data-ph]").forEach((e) => {
      if (!ORIG.has(e)) ORIG.set(e, e.placeholder);
      e.placeholder = LANG === "bn" ? T.bn[e.dataset.ph] : ORIG.get(e);
    });
    document
      .querySelectorAll("[data-lang]")
      .forEach((b) => (b.textContent = LANG === "bn" ? "English" : "বাংলা"));
    document.documentElement.lang = LANG;
  }
  document.querySelectorAll("[data-lang]").forEach(
    (b) =>
      (b.onclick = () => {
        LANG = LANG === "bn" ? "en" : "bn";
        try {
          localStorage.setItem("ka-lang", LANG);
        } catch (e) {}
        applyLang();
        if (typeof drawChat === "function" && !chat.length) drawChat();
      }),
  );
  applyLang();
  let SWEEP = null,
    RELOAD = null,
    MID = null,
    MODEL = null,
    BENCH = [],
    RES = null,
    ENGINE = null,
    EMB = null,
    LLMB = null,
    QV = {};
  async function qvec(q) {
    if (!EMB) return null;
    try {
      const o = await EMB("query: " + q, { pooling: "mean", normalize: true });
      return o.data;
    } catch (e) {
      return null;
    }
  }
  async function loadEmb() {
    const st = $("emb-st");
    try {
      st.textContent = "Loading the semantic search model (about 120 MB, cached after the first time)…";
      const [tf, meta, buf] = await Promise.all([
        import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3"),
        fetch("emb_meta.json").then((r) => {
          if (!r.ok) throw Error("no embeddings file");
          return r.json();
        }),
        fetch("emb.bin").then((r) => r.arrayBuffer()),
      ]);
      const a = new Int8Array(buf),
        d = meta.dim;
      if (meta.n !== KA.S.chunks.filter((c) => c.o !== "uploaded").length)
        throw Error("embeddings are out of date");
      KA.S.chunks
        .filter((c) => c.o !== "uploaded")
        .forEach((c, i) => {
          const v = new Float32Array(d);
          for (let k = 0; k < d; k++) v[k] = a[i * d + k] / 127;
          c.v = v;
        });
      EMB = await tf.pipeline("feature-extraction", meta.browser_model, { dtype: "q8" });
      for (const c of KA.S.chunks)
        if (!c.v) {
          const o = await EMB("passage: " + c.t, { pooling: "mean", normalize: true });
          c.v = o.data;
        }
      st.textContent = "Semantic search is on (multilingual-e5-small vectors + BM25 hybrid).";
      await bench();
    } catch (e) {
      st.textContent =
        "Semantic model unavailable (" + e.message + "), so keyword + character n-gram search is used.";
    }
  }
  const SAMPLES = [
    "What is the yield of BRRI Dhan 75?",
    "How much less water does AWD need in Bangladesh?",
    "By how much did DSR reduce labor requirement in Nepal?",
    "ধানের বৈজ্ঞানিক নাম কী?",
    "ধান চাষ কত বছর আগে শুরু হয়েছিল?",
    "What is the current Bitcoin price?",
  ];
  const chips = (id, f) => {
    $(id).innerHTML = SAMPLES.map((s) => `<button type="button" class="chip">${esc(s)}</button>`).join("");
    $(id)
      .querySelectorAll(".chip")
      .forEach((b, i) => (b.onclick = () => f(SAMPLES[i])));
  };
  const docs = () => {
    const m = new Map();
    for (const c of KA.S.chunks) {
      const d = m.get(c.s) || { s: c.s, n: 0, l: new Set(), o: c.o || "preloaded" };
      d.n++;
      d.l.add(c.l);
      m.set(c.s, d);
    }
    return [...m.values()];
  };
  const srcHtml = (hits) =>
    hits
      .map(
        (h, i) =>
          `<div style="margin:8px 0"><span class="tag">S${i + 1}</span> <b class="small">${esc(h.c.s)}</b><span class="mut small">${h.c.p ? " · page " + esc(h.c.p) : ""}</span><div class="small mut">${esc(h.c.t.slice(0, 240))}…</div></div>`,
      )
      .join("");
  function health() {
    const d = docs();
    return [
      ["Index", KA.S.chunks.length ? "Ready, " + KA.S.chunks.length + " chunks" : "Empty"],
      ["Retrieval", "Hybrid BM25 + n-gram, RRF, rerank, top-K ≤ " + KA.S.topK],
      ["Verifier", "On, confidence ≥ " + KA.S.minConf.toFixed(2)],
      ["Embeddings", EMB ? "multilingual-e5-small (vector search)" : "Character n-grams (fallback)"],
      ["AI model", ENGINE ? "Qwen2.5-1.5B in your browser" : "Not loaded (quick mode)"],
      ["Documents", d.length + " (" + d.filter((x) => x.o === "uploaded").length + " uploaded)"],
    ]
      .map(
        ([a, b]) =>
          `<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:6px 0"><span class="mut">${a}</span><span>${esc(b)}</span></div>`,
      )
      .join("");
  }
  function renderAll() {
    const d = docs(),
      O = RES && RES.optimized,
      B = RES && RES.baseline;
    $("d-status").textContent = KA.S.chunks.length ? "Index ready" : "Index empty";
    const red = O && B.ctx ? 1 - O.ctx / B.ctx : 0;
    $("d-kpi").innerHTML = [
      ["Documents", d.length, "Bangla and English sources"],
      ["Sections", KA.S.chunks.length, "Searchable text sections (chunks)"],
      [
        "Quick-mode accuracy",
        O ? pct(O.acc) : "…",
        O
          ? `<span class="${O.acc >= B.acc ? "up" : "down"}">${O.acc >= B.acc ? "+" : ""}${((O.acc - B.acc) * 100).toFixed(0)} pts</span> vs baseline ${pct(B.acc)}`
          : "",
      ],
      [
        "AI-mode accuracy (holdout)",
        LLMB ? pct(LLMB.accuracy) : "–",
        LLMB ? `Qwen2.5-1.5B, ${LLMB.n} test questions, ${esc(LLMB.date)}` : "not measured yet",
      ],
    ]
      .map(
        ([l, v, s]) =>
          `<div class="card kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`,
      )
      .join("");
    if (O) {
      const m = [
        ["Answer accuracy", "acc"],
        ["Accuracy when it answers", "sel"],
        ["Refuses unanswerable questions", "abst"],
        ["Overall, all questions", "overall"],
      ];
      $("d-bars").innerHTML = m
        .map(
          ([l, k]) =>
            `<div style="margin:12px 0"><div class="row small" style="justify-content:space-between"><span>${l}</span><span><span class="mut">Baseline ${pct(B[k])}</span> · <b>Optimized ${pct(O[k])}</b></span></div><div class="bar" style="margin-top:5px"><i style="width:${100 * B[k]}%"></i></div><div class="bar g" style="margin-top:3px"><i style="width:${100 * O[k]}%"></i></div></div>`,
        )
        .join("");
      $("d-note").textContent =
        `Measured just now in your browser on ${O.n} development questions (${O.nA} answerable, ${O.nU} unanswerable). Grey is the baseline and green is optimized. Details are on the Benchmarks page.`;
    }
    $("d-health").innerHTML = health();
    $("s-health").innerHTML = health();
    const tb = $("kb-t").tBodies[0];
    tb.innerHTML = d
      .map(
        (x) =>
          `<tr><td><b>${esc(LIC[x.s] ? LIC[x.s][0] : x.s)}</b><div class="small mut">${esc(x.s)}</div></td><td>${x.n}</td><td>${esc([...x.l].join(", "))}</td><td><span class="tag ${x.o === "uploaded" ? "ok" : ""}">${x.o}</span></td><td class="small">${esc(LIC[x.s] ? LIC[x.s][1] : "Your file")}</td><td><button class="btn red" type="button" data-del="${esc(x.s)}">Remove</button></td></tr>`,
      )
      .join("");
    tb.querySelectorAll("[data-del]").forEach((b) => {
      // Two-step remove: the first click asks, the second deletes.
      b.onclick = () => {
        if (b.dataset.sure !== "1") {
          b.dataset.sure = "1";
          b.textContent = LANG === "bn" ? "নিশ্চিত?" : "Click again to remove";
          setTimeout(() => {
            b.dataset.sure = "";
            b.textContent = "Remove";
          }, 4000);
          return;
        }
        IDB.del(b.dataset.del);
        KA.S.chunks = KA.S.chunks.filter((c) => c.s !== b.dataset.del);
        KA.index();
        bench();
      };
    });
    const langs = new Set(KA.S.chunks.map((c) => c.l));
    $("kb-kpi").innerHTML = [
      ["Documents", d.length],
      ["Sections (chunks)", KA.S.chunks.length],
      ["Languages", [...langs].join(", ") || "–"],
      ["Index type", "Hybrid"],
    ]
      .map(
        ([l, v]) =>
          `<div class="card kpi"><div class="l">${l}</div><div class="v" style="font-size:24px">${esc(v)}</div></div>`,
      )
      .join("");
    $("src-list").innerHTML = Object.entries(LIC)
      .map(([f, [t, l]]) => `<p><b>${esc(t)}</b><br><span class="mut">${esc(f)} · ${esc(l)}</span></p>`)
      .join("");
    if (RES) renderBench();
  }
  function renderBench() {
    const B = RES.baseline,
      O = RES.optimized,
      L = LLMB;
    $("bm-simple").innerHTML = `<h2>Results in plain words</h2><div class="grid g4">${[
      [
        L ? pct(L.accuracy) : "–",
        "correct answers with the AI model",
        L ? `on ${L.n} test questions` : "not measured yet",
      ],
      [pct(O.acc), "correct in quick mode (no AI)", `vs ${pct(B.acc)} for basic search`],
      [
        pct(O.abst),
        "says “not found” when the answer is not in the documents",
        `basic search: ${pct(B.abst)}`,
      ],
      [pct(B.ctx ? 1 - O.ctx / B.ctx : 0), "less text sent to the AI", "saves time and tokens"],
    ]
      .map(
        ([v, l, s]) =>
          `<div><div class="big">${v}</div><div>${l}</div><div class="small mut">${s}</div></div>`,
      )
      .join(
        "",
      )}</div><p class="note">Measured on a small test set of rice-farming questions. Open the technical details for every metric and question.</p>`;
    $("bm-meta").innerHTML =
      `<div class="grid g4"><div><div class="mut small">Question set</div><b>${O.n} questions</b><div class="small">${O.nA} answerable (English and Bangla), ${O.nU} unanswerable</div></div><div><div class="mut small">Corpus</div><b>${docs().length} documents, ${KA.S.chunks.length} chunks</b></div><div><div class="mut small">Run</div><b>${esc(new Date().toLocaleString())}</b><div class="small">In this browser, deterministic</div></div><div><div class="mut small">Scoring</div><b>Key-fact match</b><div class="small">Correct if the answer contains the reference fact, or if the system abstains on an unanswerable question</div></div></div><p class="note">This is a development set, not a human-reviewed holdout test, so treat the scores as indicative. Current settings: top-K max ${KA.S.topK}, confidence ${KA.S.minConf.toFixed(2)}.</p>`;
    const M = [
      ["Recall@5", "recall", "Answerable questions whose evidence document is in the retrieved sources", 1],
      ["MRR", "mrr", "Mean reciprocal rank of the evidence document", 1],
      ["Answer accuracy", "acc", "Correct answers ÷ answerable questions", 1],
      ["Coverage", "coverage", "Answerable questions the system chose to answer", 1],
      ["Selective accuracy", "sel", "Correct ÷ answered", 1],
      ["Unanswerable abstention", "abst", "Unanswerable questions correctly refused", 1],
      ["Context tokens per answer", "ctx", "Estimated tokens a generator would read (lower is better)", 0],
      ["Median latency (ms)", "med", "Retrieval and answer time in this browser", 0],
      ["P95 latency (ms)", "p95", "95th percentile", 0],
    ];
    $("bm-t").innerHTML =
      `<thead><tr><th>Metric</th><th>Baseline (vector, top-5)</th><th>Optimized</th><th>Change</th></tr></thead><tbody>` +
      M.map(([l, k, d, p]) => {
        const b = B[k],
          o = O[k],
          diff = o - b,
          good = p ? diff >= 0 : diff <= 0,
          ch = p
            ? (diff >= 0 ? "+" : "") + (diff * 100).toFixed(0) + " pts"
            : b
              ? (diff >= 0 ? "+" : "") + ((diff / b) * 100).toFixed(0) + "%"
              : "–";
        return `<tr><td><b>${l}</b><div class="small mut">${d}</div></td><td>${p ? pct(b) : b.toFixed(k === "ctx" ? 0 : 1)}</td><td><b>${p ? pct(o) : o.toFixed(k === "ctx" ? 0 : 1)}</b></td><td class="${good ? "up" : "down"}">${ch}</td></tr>`;
      }).join("") +
      "</tbody>";
    // Full pipeline (AI mode) results, measured in GitHub Actions by scripts/eval_browser.mjs
    const kpis = (o) =>
      `<div class="grid g4">${[
        ["Answer accuracy", o.accuracy],
        ["Accuracy when it answers", o.selective_accuracy],
        ["Refuses unanswerable questions", o.abstention],
        ["Answers written by the AI", o.ai_answer_share],
      ]
        .map(([l, v]) => `<div class="card kpi"><div class="l">${l}</div><div class="v">${v == null ? "–" : pct(v)}</div></div>`)
        .join("")}</div>`;
    const fails = LLMB && LLMB.rows && LLMB.rows.test ? LLMB.rows.test.filter((r) => !r.correct) : [];
    $("bm-llm").innerHTML = LLMB
      ? `<h2>AI mode on the holdout set</h2>
         <p class="small mut">Same code as this website (js/core.js + js/answer.js), e5 search, ${esc(LLMB.model)} served by Ollama on a CPU runner, ${esc(LLMB.date)}. ${LLMB.n} questions written separately from the development set; one rule was later adjusted after seeing its results, see DECISIONS.md (${LLMB.n_answerable} answerable, ${LLMB.n_unanswerable} not in the documents).</p>
         ${kpis(LLMB)}
         ${LLMB.dev ? `<p class="note">Development set (used while building): ${pct(LLMB.dev.accuracy)} answer accuracy, ${pct(LLMB.dev.abstention)} correct refusals. The gap to the holdout shows how much the system was tuned to its own questions.</p>` : ""}
         ${fails.length ? `<details style="margin-top:10px"><summary class="small" style="cursor:pointer">Holdout questions it got wrong (${fails.length})</summary><ul class="small">${fails.map((r) => `<li><b>${esc(r.q)}</b><br><span class="mut">${r.abstained ? "Abstained" : esc(r.answer.slice(0, 160))}</span></li>`).join("")}</ul></details>` : ""}`
      : `<p class="small mut">AI-mode results have not been published yet. They are produced by the GitHub Actions evaluation (scripts/eval_browser.mjs).</p>`;
    if (SWEEP)
      $("bm-sweep").innerHTML = `<h3>How the confidence threshold was chosen</h3><p class="small mut">Quick mode on the development set only. Higher thresholds refuse more questions.</p><div class="scroll"><table><tr><th>Threshold</th><th>Accuracy</th><th>Refuses unanswerable</th></tr>${SWEEP.points.map((p) => `<tr${Math.abs(p.minConf - KA.S.minConf) < 0.001 ? ' style="font-weight:700"' : ""}><td>${p.minConf.toFixed(2)}</td><td>${pct(p.accuracy)}</td><td>${pct(p.abstention)}</td></tr>`).join("")}</table></div>`;
    $("bm-q").innerHTML =
      `<thead><tr><th>ID</th><th>Question</th><th>Answer given</th><th>Result</th></tr></thead><tbody>` +
      O.rows
        .map(
          (r) =>
            `<tr><td>${esc(r.id)}</td><td>${esc(r.q)}</td><td class="small">${r.abstained ? '<i class="mut">Abstained</i>' : esc(r.answer.slice(0, 180))}</td><td><span class="tag ${r.correct ? "ok" : "no"}">${r.correct ? "pass" : "fail"}</span></td></tr>`,
        )
        .join("") +
      "</tbody>";
  }
  async function bench() {
    if (BENCH.length && KA.S.chunks.length) {
      if (EMB) for (const b of BENCH) if (!QV[b.id]) QV[b.id] = await qvec(b.q);
      const sc = KA.S.scope;
      KA.S.scope = "all";
      RES = KA.bench(BENCH, EMB ? QV : null);
      KA.S.scope = sc;
    }
    renderAll();
  }
  const BN_SAMPLES = ["ধানের বৈজ্ঞানিক নাম কী?", "ধান চাষ কত বছর আগে শুরু হয়েছিল?", "AWD পদ্ধতিতে কত পানি বাঁচে?"];
  const FOLLOW =
    /^(and|also|what about|how about|why|it|its|that|this|they|there|those|আর|এটা|এটি|তাহলে|সেখানে|কেন|এর)\b/i;
  function inline(t) {
    return t
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\[S(\d+)\]/g, '<button type="button" class="cite" data-s="$1">S$1</button>');
  }
  function md(t, flag) {
    const L = esc(t).split("\n");
    let h = "",
      list = "",
      tbl = [];
    const close = () => {
      if (list) {
        h += `</${list}>`;
        list = "";
      }
      if (tbl.length) {
        h +=
          "<div class='scroll'><table>" +
          tbl
            .map(
              (r, i) =>
                "<tr>" +
                r.map((c) => (i ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`)).join("") +
                "</tr>",
            )
            .join("") +
          "</table></div>";
        tbl = [];
      }
    };
    for (let l of L) {
      let m;
      if (/^\s*\|.*\|\s*$/.test(l)) {
        if (list) {
          h += `</${list}>`;
          list = "";
        }
        if (!/^\s*\|[\s:|-]+\|\s*$/.test(l))
          tbl.push(
            l
              .trim()
              .slice(1, -1)
              .split("|")
              .map((c) => c.trim()),
          );
        continue;
      }
      if ((m = l.match(/^\s*[-*•]\s+(.*)/))) {
        if (tbl.length) close();
        if (list !== "ul") {
          close();
          h += "<ul>";
          list = "ul";
        }
        h += `<li>${fl(m[1])}</li>`;
        continue;
      }
      if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) {
        if (tbl.length) close();
        if (list !== "ol") {
          close();
          h += "<ol>";
          list = "ol";
        }
        h += `<li>${fl(m[1])}</li>`;
        continue;
      }
      close();
      if ((m = l.match(/^\s*#{1,4}\s+(.*)/))) h += `<h3>${inline(m[1])}</h3>`;
      else if (l.trim()) h += `<p>${fl(l)}</p>`;
    }
    close();
    return h;
    function fl(x) {
      return flag && flag.has(x.replace(/<[^>]+>/g, "").trim())
        ? `<span class="unv" title="Not clearly supported by the sources">${inline(x)}</span>`
        : inline(x);
    }
  }
  let ABORT = null;
  async function aiAnswer(q, hits, bn, detail, prev, regen, onTok) {
    const P = KAA.buildPrompt(q, hits, bn, detail, prev, regen);
    let out = "";
    const st = await ENGINE.chat.completions.create({
      messages: P.msgs,
      temperature: P.temperature,
      max_tokens: P.max_tokens,
      stream: true,
    });
    ABORT = () => {
      try {
        ENGINE.interruptGenerate();
      } catch (e) {}
    };
    for await (const c of st) {
      out += c.choices[0]?.delta?.content || "";
      onTok(out);
    }
    ABORT = null;
    return { out: out.trim(), ctx: P.ctx, k: P.use.length, use: P.use };
  }
  const chat = [];
  let BUSY = false;
  function welcome() {
    $("pg-out").innerHTML =
      `<div class="welcome"><div class="av" style="margin:0 auto;width:48px;height:48px;font-size:22px">K</div><h2>${LANG === "bn" ? "কী জানতে চান?" : "What would you like to know?"}</h2><p class="mut">${LANG === "bn" ? "ধান চাষ নিয়ে বাংলা বা ইংরেজিতে প্রশ্ন করুন। নিজের ফাইলও আপলোড করতে পারেন।" : "Ask about rice farming in Bangla or English, or upload your own files and ask about them."}</p><ol class="steps"><li>${LANG === "bn" ? "প্রশ্ন লিখুন" : "Type a question"}</li><li>${LANG === "bn" ? "উত্তরের নিচে সোর্স দেখুন" : "Check the sources under the answer"}</li><li>${LANG === "bn" ? "চাইলে উপরে AI চালু করুন" : "Optional: turn on AI above for written explanations"}</li></ol><div class="wgrid">${[...SAMPLES.slice(0, 3), ...BN_SAMPLES.slice(0, 1)].map((x) => `<button type="button" class="wcard">${esc(x)}</button>`).join("")}</div></div>`;
    $("pg-out")
      .querySelectorAll(".wcard")
      .forEach((b) => (b.onclick = () => ask(b.textContent)));
  }
  function drawChat() {
    if (!chat.length) return welcome();
    $("pg-out").innerHTML = chat
      .map(
        (
          m,
          i,
        ) => `<div class="q-bub">${esc(m.q)}</div><div class="msg"><div class="av">K</div><div class="mb"><div class="ans">${m.html}</div>${m.meta ? `<div class="note">${m.meta}</div>` : ""}
 ${
   m.done && m.hits.length
     ? `<div class="srcs">${m.hits
         .map(
           (h, j) =>
             `<button type="button" class="sc${m.open === j ? " on" : ""}" data-i="${i}" data-j="${j}">${j + 1} · ${esc(
               h.c.s
                 .replace(/\.(pdf|docx|txt|csv|md)$/i, "")
                 .replace(/_/g, " ")
                 .slice(0, 28),
             )}${h.c.p ? " p." + esc(h.c.p) : ""}</button>`,
         )
         .join("")}</div>`
     : ""
 }
 ${m.open != null && m.hits[m.open] ? `<div class="spanel">${hl(m.hits[m.open].c.t, m.q + " " + m.plain)}</div>` : ""}
 ${m.done ? `<div class="acts"><button type="button" data-a="copy" data-i="${i}">${LANG === "bn" ? "কপি" : "Copy"}</button><button type="button" data-a="regen" data-i="${i}">${LANG === "bn" ? "আবার লেখো" : "Regenerate"}</button>${m.detail ? "" : `<button type="button" data-a="more" data-i="${i}">${LANG === "bn" ? "আরও বিস্তারিত" : "More detail"}</button>`}</div>` : ""}
 ${m.done && i === chat.length - 1 && m.fups && m.fups.length ? `<div class="fups">${m.fups.map((f) => `<button type="button" class="chip">${esc(f)}</button>`).join("")}</div>` : ""}</div></div>`,
      )
      .join("");
    const O = $("pg-out");
    O.querySelectorAll(".sc").forEach(
      (b) =>
        (b.onclick = () => {
          const m = chat[+b.dataset.i],
            j = +b.dataset.j;
          m.open = m.open === j ? null : j;
          drawChat();
        }),
    );
    O.querySelectorAll(".cite").forEach(
      (b) =>
        (b.onclick = () => {
          const i = [...O.querySelectorAll(".msg")].indexOf(b.closest(".msg")),
            m = chat[i];
          if (m) {
            m.open = +b.dataset.s - 1;
            drawChat();
          }
        }),
    );
    O.querySelectorAll(".fups .chip").forEach((b) => (b.onclick = () => ask(b.textContent)));
    O.querySelectorAll("[data-a]").forEach(
      (b) =>
        (b.onclick = async () => {
          const m = chat[+b.dataset.i];
          if (b.dataset.a === "copy") {
            try {
              await navigator.clipboard.writeText(m.plain);
              b.textContent = "✓";
            } catch (e) {
              b.textContent = "Copy blocked";
            }
          } else if (!BUSY)
            ask(m.q, { detail: b.dataset.a === "more" || m.detail, regen: b.dataset.a === "regen" });
        }),
    );
  }
  function hl(t, q) {
    const w = new Set(KA.tok(q).filter((x) => x.length > 3 && !KA.STOP.has(x)));
    return esc(t)
      .split(/(\s+)/)
      .map((x) => (w.has(KA.tok(x)[0] || "") ? `<mark>${x}</mark>` : x))
      .join("");
  }
  const scrollEnd = () => {
    const c = $("pg-out").lastElementChild;
    if (c) c.scrollIntoView({ block: "end", behavior: "smooth" });
  };
  function setBusy(b) {
    BUSY = b;
    $("pg-send").classList.toggle("stop", b);
    $("pg-send").setAttribute("aria-label", b ? "Stop" : "Send");
    $("pg-send").innerHTML = b
      ? '<svg viewBox="0 0 24 24" width="16" height="16"><rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  }
  async function ask(q, o = {}) {
    q = q.trim();
    if (!q || BUSY) return;
    if (location.hash !== "#playground") location.hash = "#playground";
    $("pg-q").value = "";
    grow();
    setBusy(true);
    const prevM = chat.length ? chat[chat.length - 1] : null,
      isF = prevM && (KA.tok(q).length <= 5 || FOLLOW.test(q)),
      rq = isF ? prevM.q + " " + q : q;
    const k0 = KA.S.topK;
    if (o.detail) KA.S.topK = 8;
    const r = KA.answer(rq, "optimized", await qvec(rq));
    KA.S.topK = k0;
    const bn = KA.isBn(q);
    const NF =
      (bn
        ? "দুঃখিত, ডকুমেন্টে এই প্রশ্নের উত্তর পাইনি। এরকম কিছু জিজ্ঞেস করে দেখুন:"
        : "Sorry, I couldn't find this in the documents. You could try:") +
      "\n" +
      (bn ? BN_SAMPLES : SAMPLES.slice(0, 3)).map((x) => "- " + x).join("\n");
    const m = { q, html: "", meta: "", hits: r.hits, detail: !!o.detail, plain: "", done: false, open: null };
    if (o.regen || o.detail) {
      const i = chat.findIndex((x) => x.q === q);
      if (i >= 0 && i === chat.length - 1) chat.pop();
    }
    chat.push(m);
    const finish = (txt, meta, flag, hits) => {
      m.plain = txt;
      m.html = md(txt, flag);
      m.meta = meta;
      if (hits) m.hits = hits;
      m.done = true;
      m.fups = r.abstain ? [] : followUps(q, m.hits, txt);
      drawChat();
      scrollEnd();
      setBusy(false);
    };
    const quick = () => {
      const t = quickAnswer(q, r);
      if (!t) {
        m.hits = r.hits.slice(0, 3);
        return finish(
          NF,
          bn
            ? "উত্তর দেওয়ার মতো যথেষ্ট তথ্য নেই। কাছাকাছি সোর্সগুলো নিচে আছে।"
            : "Not enough evidence. The closest sources are listed below.",
        );
      }
      finish(
        t,
        (bn
          ? "দ্রুত মোড: ডকুমেন্ট থেকে সরাসরি বাক্য"
          : "Quick mode: sentences taken directly from the documents") + ` · ${r.ms.toFixed(0)} ms`,
      );
    };
    if (ENGINE && KAA.shouldAskAI(r)) {
      m.html =
        '<span class="dots" aria-label="Thinking"><span></span><span></span><span></span></span> <span class="mut small">' +
        (bn ? "সোর্স পড়ছি…" : "Reading the sources…") +
        "</span>";
      drawChat();
      scrollEnd();
      try {
        const gen = () =>
          aiAnswer(q, r.hits, bn, o.detail, isF ? { q: prevM.q, a: prevM.plain } : null, o.regen, (t) => {
            m.html = md(t);
            drawChat();
          });
        let a;
        try {
          a = await gen();
        } catch (e) {
          if (!/disposed|deleted|lost/i.test(String(e)) || !RELOAD) throw e;
          console.warn("Reloading the AI model after:", e);
          m.html =
            '<span class="dots"><span></span><span></span><span></span></span> <span class="mut small">' +
            (bn ? "AI আবার চালু হচ্ছে…" : "Restarting the AI…") +
            "</span>";
          drawChat();
          ENGINE = await RELOAD();
          a = await gen();
        }
        const d = KAA.decide(q, r, a.out, { ctx: a.ctx, use: a.use });
        if (d.kind === "notfound") {
          m.hits = r.hits.slice(0, 3);
          return finish(
            NF,
            bn ? "AI সোর্সগুলো পড়েছে, কিন্তু উত্তর পায়নি।" : "The AI read the sources and found no answer in them.",
          );
        }
        if (d.kind === "fallback")
          return finish(
            d.text,
            bn
              ? "AI-এর উত্তর সোর্সের সাথে যথেষ্ট মেলেনি, তাই ডকুমেন্টের বাক্য দেখানো হলো।"
              : "The AI's answer did not match the sources well enough, so the document's own sentences are shown.",
          );
        const txt = d.text,
          c = { share: d.share, bad: d.bad };
        finish(
          txt,
          (bn ? "AI উত্তর" : "AI answer") +
            ` · ${a.k} ${bn ? "টি সোর্স পড়া হয়েছে" : "sources read"} · ${Math.round(100 * c.share)}% ${bn ? "যাচাই করা" : "verified"}` +
            (c.bad.size
              ? bn
                ? " · ডটেড দাগের অংশ সোর্সে পরিষ্কার পাওয়া যায়নি"
                : " · dotted parts were not clearly found in the sources"
              : ""),
          c.bad,
          a.use,
        );
      } catch (e) {
        console.error("AI answer failed", e);
        if (/disposed|device|lost/i.test(String(e))) {
          ENGINE = null;
          $("pg-ai").disabled = false;
          $("s-ai").disabled = false;
          $("pg-model").disabled = false;
          $("pg-ai").textContent = "Enable AI";
          $("pg-mode").textContent = "Quick mode";
          $("pg-ai-st").textContent =
            "The AI model stopped (the graphics memory was reset). Press Enable AI to load it again; it is saved, so it loads faster.";
        }
        quick();
      }
    } else quick();
  }
  const grow = () => {
    const t = $("pg-q");
    t.style.height = "auto";
    t.style.height = Math.min(200, t.scrollHeight) + "px";
  };
  $("pg-q").oninput = grow;
  $("pg-q").onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      $("pg-form").requestSubmit();
    }
  };
  $("pg-form").onsubmit = (e) => {
    e.preventDefault();
    if (BUSY) {
      if (ABORT) ABORT();
      return;
    }
    ask($("pg-q").value);
  };
  $("pg-new").onclick = () => {
    if (BUSY) return;
    chat.length = 0;
    drawChat();
  };
  $("scope").onchange = (e) => {
    KA.S.scope = e.target.value;
  };
  $("d-form").onsubmit = (e) => {
    e.preventDefault();
    const q = $("d-q").value;
    $("d-q").value = "";
    ask(q);
  };
  welcome();
  async function compare(q) {
    q = q.trim();
    if (!q) return;
    const qv = await qvec(q),
      b = KA.answer(q, "baseline", qv),
      o = KA.answer(q, "optimized", qv),
      bn = KA.isBn(q);
    const card = (
      t,
      r,
      tag,
      good,
    ) => `<div class="card" style="${good ? "border:2px solid var(--acc)" : ""}"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${t}</h2><span class="tag ${good ? "ok" : ""}">${tag}</span></div><div class="ans" style="margin:12px 0">${r.abstain ? `<span style="color:var(--warn)">${bn ? "পর্যাপ্ত তথ্য পাওয়া যায়নি, তাই উত্তর দেয়নি।" : "Not enough evidence, so it abstained."}</span>` : esc(r.text)}</div>
 <div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${[
   ["Latency", r.ms.toFixed(0) + " ms"],
   ["Text read (tokens)", r.ctx],
   ["Sources", r.hits.length],
 ]
   .map(
     ([l, v]) =>
       `<div class="card kpi" style="padding:10px"><div class="l">${l}</div><div class="v" style="font-size:20px">${v}</div></div>`,
   )
   .join("")}</div>
 <details style="margin-top:10px"><summary class="small" style="cursor:pointer">Retrieved sources</summary>${srcHtml(r.hits)}</details></div>`;
    $("cp-out").innerHTML =
      `<p class="small" style="grid-column:1/-1;margin:0">${LANG === "bn" ? "বাঁয়ে সাধারণ সার্চ, ডানে (সবুজ) KnowledgeAI। একই প্রশ্ন, একই ডকুমেন্ট।" : "Left: basic search. Right (green): KnowledgeAI. Same question, same documents."}</p>` +
      card("Basic search", b, "Vector search, top 5, no checks", false) +
      card("KnowledgeAI", o, "Hybrid search, rerank, answer check", true) +
      `<p class="note" style="grid-column:1/-1">Context tokens are what a generator would have to read. For this question the optimized pipeline sends ${b.ctx ? Math.round(100 * (1 - o.ctx / b.ctx)) : 0}% fewer tokens.</p>`;
  }
  $("cp-form").onsubmit = (e) => {
    e.preventDefault();
    compare($("cp-q").value);
  };
  chips("cp-chips", (q) => {
    $("cp-q").value = q;
    compare(q);
  });
  $("bm-run").onclick = bench;
  $("kb-reindex").onclick = () => {
    KA.S.chunks.forEach((c) => {
      c.tk = null;
      c.g = null;
    });
    KA.index();
    bench();
  };
  $("bm-copy").onclick = async (e) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(RES, null, 1));
      e.target.textContent = "Copied";
    } catch (x) {
      e.target.textContent = "Copy is blocked here";
    }
  };
  const sk = $("s-k"),
    sc = $("s-c"),
    sv = () => {
      $("s-k-v").textContent = KA.S.topK;
      $("s-c-v").textContent = KA.S.minConf.toFixed(2);
    };
  sk.value = KA.S.topK;
  sc.value = Math.round(KA.S.minConf * 100);
  sv();
  const save = () => {
    try {
      localStorage.setItem("ka-settings", JSON.stringify({ k: KA.S.topK, c: KA.S.minConf }));
    } catch (e) {}
  };
  sk.oninput = () => {
    KA.S.topK = +sk.value;
    sv();
  };
  sc.oninput = () => {
    KA.S.minConf = sc.value / 100;
    sv();
  };
  sk.onchange = sc.onchange = () => {
    save();
    bench();
  };
  $("pg-ai").onclick = () => $("s-ai").click();
  function pickModel(ad) {
    const v = $("pg-model").value,
      mem = navigator.deviceMemory || 8,
      big = ad && ad.limits && ad.limits.maxBufferSize >= 2 ** 31;
    return v === "auto" ? (mem <= 4 ? "0.5" : big && mem >= 8 ? "3" : "1.5") : v;
  }
  $("s-ai").onclick = async () => {
    const st = {
      set textContent(t) {
        $("s-ai-st").textContent = t;
        $("pg-ai-st").textContent = t;
      },
    };
    if (!navigator.gpu) {
      st.textContent =
        "This browser has no WebGPU, so AI answers need desktop Chrome or Edge. Quick mode still answers with sentences from the documents.";
      return;
    }
    $("s-ai").disabled = true;
    $("pg-ai").disabled = true;
    $("pg-model").disabled = true;
    try {
      st.textContent = "Loading the AI library…";
      const w = await import("https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2/+esm");
      const ad = await navigator.gpu.requestAdapter(),
        f16 = ad && ad.features.has("shader-f16");
      let size = pickModel(ad);
      const load = (sz) =>
        w.CreateMLCEngine((MID = `Qwen2.5-${sz}B-Instruct-${f16 ? "q4f16_1" : "q4f32_1"}-MLC`), {
          initProgressCallback: (p) => {
            st.textContent = `Downloading ${sz}B model: ${Math.round(100 * p.progress)}% (saved for next time)`;
            $("pg-prog").style.display = "block";
            $("pg-prog").firstChild.style.width = Math.round(100 * p.progress) + "%";
          },
        });
      RELOAD = () => load(size);
      try {
        ENGINE = await load(size);
      } catch (e) {
        if (size === "3" && $("pg-model").value === "auto") {
          size = "1.5";
          ENGINE = await load(size);
        } else throw e;
      }
      MODEL = size;
      st.textContent = `AI is ready (Qwen2.5 ${size}B). Ask anything about the documents.`;
      $("pg-mode").textContent = `AI mode · ${size}B`;
      $("pg-ai").textContent = "AI is on";
      $("pg-prog").style.display = "none";
      renderAll();
    } catch (e) {
      $("s-ai").disabled = false;
      $("pg-ai").disabled = false;
      $("pg-model").disabled = false;
      ENGINE = null;
      $("pg-prog").style.display = "none";
      st.textContent =
        "The AI model could not load here (" +
        e.message +
        "). Quick mode still works. Try the Light model or another browser.";
    }
  };
  function chunkText(name, pages) {
    const out = [];
    for (const [p, t] of pages) {
      const w = t.replace(/\s+/g, " ").trim().split(" ");
      if (w.length < 5) continue;
      for (let i = 0; i < Math.max(1, w.length - 60); i += 240) {
        const s = w.slice(i, i + 300).join(" ");
        if (s.split(" ").length < 5) continue;
        out.push({
          id: name + "-" + out.length,
          s: name,
          p,
          l: KA.isBn(s) ? "bn" : "en",
          t: s,
          o: "uploaded",
        });
      }
    }
    return out;
  }
  const IDB = {
    db: null,
    async o() {
      if (this.db) return this.db;
      return (this.db = await new Promise((res, rej) => {
        const r = indexedDB.open("knowledgeai", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("files");
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      }));
    },
    async tx(mode, f) {
      const d = await this.o();
      return new Promise((res, rej) => {
        const t = d.transaction("files", mode),
          q = f(t.objectStore("files"));
        t.oncomplete = () => res(q && q.result);
        t.onerror = () => rej(t.error);
      });
    },
    put(k, v) {
      return this.tx("readwrite", (s) => s.put(v, k)).catch(() => {});
    },
    del(k) {
      return this.tx("readwrite", (s) => s.delete(k)).catch(() => {});
    },
    all() {
      return this.tx("readonly", (s) => s.getAll()).catch(() => []);
    },
  };
  const Q = [];
  const kb = (n) =>
    n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
  const ST = {
    wait: ["", "Added, ready to process"],
    run: ["", "Working…"],
    ok: ["ok", "Ready to use"],
    err: ["no", "Could not read"],
  };
  function drawQ() {
    $("q-list").innerHTML = Q.length
      ? Q.map(
          (q, i) =>
            `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="row" style="justify-content:space-between"><b style="overflow-wrap:anywhere">${esc(q.f.name)}</b><span class="mut">${kb(q.f.size)}</span></div><div class="row" style="justify-content:space-between;margin-top:4px"><span><span class="tag ${ST[q.st][0]}">${ST[q.st][1]}</span> ${esc(q.msg || "")}</span>${q.st === "wait" ? `<button class="btn ghost" type="button" data-rm="${i}" aria-label="Remove ${esc(q.f.name)}" style="min-height:36px;padding:4px 10px">Remove</button>` : ""}</div>${q.st === "run" ? `<div class="bar g" style="margin-top:6px"><i style="width:${q.pct || 5}%"></i></div>` : ""}</div>`,
        ).join("")
      : '<p class="mut">No files yet. Add files with the box above or on the left.</p>';
    $("q-list")
      .querySelectorAll("[data-rm]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            Q.splice(+b.dataset.rm, 1);
            drawQ();
          }),
      );
    $("q-go").disabled = !Q.some((q) => q.st === "wait");
    $("q-ask").style.display = Q.some((q) => q.st === "ok") ? "" : "none";
  }
  function addFiles(fs) {
    for (const f of fs) {
      const ext = f.name.split(".").pop().toLowerCase();
      if (!["pdf", "docx", "txt", "csv", "md"].includes(ext)) {
        Q.push({ f, st: "err", msg: "This file type is not supported. Use PDF, DOCX, TXT, CSV or MD." });
        continue;
      }
      if (f.size > 50 * 1048576) {
        Q.push({ f, st: "err", msg: "The file is larger than 50 MB." });
        continue;
      }
      Q.push({ f, st: "wait" });
    }
    drawQ();
  }
  let OCRW = null;
  async function ocr(page, q, i, n) {
    if (!OCRW) {
      q.msg = "Getting the text reader ready (first time only)…";
      drawQ();
      if (!window.Tesseract)
        await new Promise((res, rej) => {
          const s = document.createElement("script");
          s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
          s.onload = res;
          s.onerror = () => rej(Error("the text reader could not load"));
          document.head.appendChild(s);
        });
      OCRW = await Tesseract.createWorker(["ben", "eng"]);
    }
    q.msg = `This page is an image, reading it (page ${i} of ${n})…`;
    drawQ();
    const v = page.getViewport({ scale: 2 }),
      c = document.createElement("canvas");
    c.width = v.width;
    c.height = v.height;
    await page.render({ canvasContext: c.getContext("2d"), viewport: v }).promise;
    return (await OCRW.recognize(c)).data.text;
  }
  async function extract(f, q) {
    const ext = f.name.split(".").pop().toLowerCase();
    if (ext === "pdf") {
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise,
        pages = [],
        n = pdf.numPages;
      for (let i = 1; i <= n; i++) {
        const pg = await pdf.getPage(i);
        let t = (await pg.getTextContent()).items.map((x) => x.str).join(" ");
        if (t.replace(/\s/g, "").length < 20) t = await ocr(pg, q, i, n);
        pages.push([i, t]);
        q.pct = Math.round((90 * i) / n);
        if (!/image/.test(q.msg || "")) q.msg = `Reading page ${i} of ${n}…`;
        drawQ();
      }
      return pages;
    }
    if (ext === "docx") {
      const r = await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() });
      return [[null, r.value]];
    }
    return [[null, await f.text()]];
  }
  async function processQ() {
    $("q-go").disabled = true;
    for (const q of Q.filter((q) => q.st === "wait")) {
      q.st = "run";
      q.pct = 5;
      q.msg = "Opening the file…";
      drawQ();
      try {
        const t0 = performance.now(),
          pages = await extract(q.f, q),
          ch = chunkText(q.f.name, pages);
        if (!ch.length) throw Error("No readable text was found in this file.");
        q.msg = "Adding it to the knowledge base…";
        q.pct = 95;
        drawQ();
        if (EMB)
          for (const c of ch) c.v = (await EMB("passage: " + c.t, { pooling: "mean", normalize: true })).data;
        KA.S.chunks = KA.S.chunks.filter((c) => c.s !== q.f.name).concat(ch);
        KA.index();
        IDB.put(
          q.f.name,
          ch.map(({ id, s, p, l, t, o }) => ({ id, s, p, l, t, o })),
        );
        q.st = "ok";
        q.msg = `${ch.length} section${ch.length > 1 ? "s" : ""} added from ${pages.length} page${pages.length > 1 ? "s" : ""} in ${((performance.now() - t0) / 1000).toFixed(0)} s. You can ask questions about it now.`;
      } catch (e) {
        q.st = "err";
        q.msg = e.message;
      }
      drawQ();
    }
    $("scope").value = "up";
    await bench();
  }
  $("q-go").onclick = processQ;
  $("up").onchange = (e) => {
    addFiles(e.target.files);
    e.target.value = "";
  };
  const dr = $("drop");
  dr.ondragover = (e) => {
    e.preventDefault();
    dr.style.borderColor = "var(--pri)";
  };
  dr.ondragleave = () => (dr.style.borderColor = "");
  dr.ondrop = (e) => {
    e.preventDefault();
    dr.style.borderColor = "";
    addFiles(e.dataTransfer.files);
  };
  $("arch").innerHTML =
    `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">${[
      ["1. Ingest", "PDF, DOCX, TXT, CSV with validation; OCR fallback in the local version"],
      [
        "2. Clean and chunk",
        "Header removal, deduplication, language detection, ~300-word chunks with source and page",
      ],
      ["3. Index", "BM25 and n-grams in the browser; e5 embeddings, FAISS and SQLite locally"],
      ["4. Retrieve", "Hybrid search, RRF fusion, rerank, dynamic top-K"],
      ["5. Answer", "Extractive router, or an LLM under a token budget"],
      ["6. Verify", "Citations and numbers checked; abstains when evidence is weak"],
      ["7. Evaluate", "Baseline vs optimized on recall, MRR, accuracy, tokens and latency"],
    ]
      .map(
        ([t, d], i) =>
          `<div class="card" style="padding:12px;${i === 5 ? "border:2px solid var(--acc)" : ""}"><b>${t}</b><div class="small mut">${d}</div></div>`,
      )
      .join("")}</div>`;
  fetch("sweep.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      SWEEP = j;
      if (RES) renderBench();
    })
    .catch(() => {});
  fetch("bench_llm.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      LLMB = j;
      if (RES) renderBench();
    })
    .catch(() => {});
  Promise.all([fetch("chunks.json").then((r) => r.json()), fetch("bench.json").then((r) => r.json())])
    .then(async ([c, b]) => {
      let up = [];
      try {
        up = ((await IDB.all()) || []).flat();
      } catch (e) {}
      KA.S.chunks = c.concat(up);
      KA.index();
      BENCH = b;
      await bench();
      loadEmb();
    })
    .catch((e) => {
      $("d-status").textContent = "Could not load data: " + e.message;
      renderAll();
    });
}
