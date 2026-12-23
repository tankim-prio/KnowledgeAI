/* core.js - search engine of KnowledgeAI (no UI code).
 * Tokenizing (Bangla + English), BM25 keyword search, vector search (e5 embeddings, or
 * character 3-grams as a fallback), Reciprocal Rank Fusion, reranking, dynamic top-K,
 * the extractive answer used by quick mode, and the live benchmark.
 */
var KA = {};
{
  const PUN = /[।॥,.;:!?"'()\[\]{}|/\\\-–—_*#<>=+%]/g;
  const BD = "০১২৩৪৫৬৭৮৯";
  const normNum = (s) => s.replace(/[০-৯]/g, (d) => BD.indexOf(d)).replace(/(\d)[.,](\d)/g, "$1$2");
  const tok = (s) => normNum(s.toLowerCase()).replace(PUN, " ").split(/\s+/).filter(Boolean);
  const isBn = (s) => (s.match(/[ঀ-৿]/g) || []).length > s.replace(/\s/g, "").length * 0.3;
  const sents = (t) => t.split(/(?<=[.!?।])\s+/).filter((x) => x.trim().length > 3);
  const estTok = (s) => {
    const b = (s.match(/[ঀ-৿]/g) || []).length;
    return Math.ceil((s.length - b) / 4 + b / 2);
  };
  function grams(s) {
    const m = new Map();
    s = " " + s.toLowerCase() + " ";
    for (let i = 0; i < s.length - 2; i++) {
      const g = s.substr(i, 3);
      m.set(g, (m.get(g) || 0) + 1);
    }
    let n = 0;
    for (const v of m.values()) n += v * v;
    m.n = Math.sqrt(n);
    return m;
  }
  function cos(a, b) {
    if (!a.n || !b.n) return 0;
    let d = 0;
    const [x, y] = a.size < b.size ? [a, b] : [b, a];
    for (const [k, v] of x) if (y.has(k)) d += v * y.get(k);
    return d / (a.n * b.n);
  }
  const STOP = new Set(
    "a an the of for in on to is are was were what which how much many when where who why does do did can and or with by per from at it its this that under between than be been use used using কি কী কত কোন কে কবে কোথায় কেন কিভাবে কীভাবে এর এই ও এবং হয় হবে করে জন্য থেকে একটি".split(
      " ",
    ),
  );
  const QUANT =
    /\b(how much|how many|how long|by how much|what (is|was) the (yield|rate|amount|number|share|percentage|seed|growth|methane))|share of|percentage|কত/i;
  const DIG = /[0-9০-৯]/,
    DEF = /^\s*(what|who)\s+(is|are)\b|কী\s*\??$|কি\s*\??$/i;
  const S = { chunks: [], df: new Map(), avg: 1, topK: 5, minConf: 0.5, scope: "all" };
  const dot = (a, b) => {
    let d = 0;
    for (let j = 0; j < a.length; j++) d += a[j] * b[j];
    return d;
  };
  const useV = (qv) => !!qv && S.chunks.length > 0 && S.chunks.every((c) => c.v);
  const sn = (sm, v) => (v ? Math.max(0, Math.min(1, (sm - 0.72) / 0.16)) : Math.min(1, sm * 2));
  KA.useV = useV;
  KA.S = S;
  KA.STOP = STOP;
  KA.tok = tok;
  KA.isBn = isBn;
  KA.estTok = estTok;
  KA.normNum = normNum;
  KA.index = function () {
    S.df = new Map();
    let tot = 0;
    for (const c of S.chunks) {
      c.tk = c.tk || tok(c.t);
      c.g = c.g || grams(c.t);
      tot += c.tk.length;
      for (const w of new Set(c.tk)) S.df.set(w, (S.df.get(w) || 0) + 1);
    }
    S.avg = tot / Math.max(1, S.chunks.length);
  };
  const idf = (w) => {
    const d = S.df.get(w) || 0;
    return Math.log(1 + (S.chunks.length - d + 0.5) / (d + 0.5));
  };
  function bm25(q, c) {
    const k = 1.5,
      b = 0.75;
    let s = 0;
    const tf = new Map();
    for (const w of c.tk) tf.set(w, (tf.get(w) || 0) + 1);
    for (const w of q) {
      const f = tf.get(w) || 0;
      if (f) s += (idf(w) * f * (k + 1)) / (f + k * (1 - b + (b * c.tk.length) / S.avg));
    }
    return s;
  }
  const has = (set, w) =>
    set.has(w) ||
    (w.length > 2 &&
      !DIG.test(w) &&
      [...set].some((x) => x.length > 2 && (x.startsWith(w) || w.startsWith(x))));
  function cov(q, text, W) {
    const st = new Set(tok(text));
    let s = 0;
    for (const w of q) if (has(st, w)) s += idf(w);
    return s / W;
  }
  KA.search = function (query, mode, qv) {
    const qg = grams(query),
      q = tok(query),
      V = useV(qv),
      inS = (i) => S.scope !== "up" || S.chunks[i].o === "uploaded";
    const sem = S.chunks
      .map((c, i) => [i, inS(i) ? (V ? dot(qv, c.v) : cos(qg, c.g)) : -9])
      .filter((x) => x[1] > -9)
      .sort((a, b) => b[1] - a[1]);
    if (mode === "baseline")
      return sem.slice(0, 5).map(([i, s]) => ({ c: S.chunks[i], sem: s, sn: sn(s, V) }));
    const semTop = sem.slice(0, 30),
      semMap = new Map(sem);
    const kw = S.chunks
      .map((c, i) => [i, inS(i) ? bm25(q, c) : 0])
      .filter((x) => x[1] > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30);
    const f = new Map();
    [kw, semTop].forEach((r) => r.forEach(([i], rk) => f.set(i, (f.get(i) || 0) + 1 / (61 + rk))));
    const qs = q.filter((w) => !STOP.has(w)),
      W = qs.reduce((a, w) => a + idf(w), 0) || 1;
    const hits = [...f]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([i]) => {
        const c = S.chunks[i],
          sm = semMap.get(i) || 0;
        return { c, sem: sm, sn: sn(sm, V), rr: 0.5 * cov(qs, c.t, W) + 0.5 * sn(sm, V) };
      });
    hits.sort((a, b) => b.rr - a.rr);
    const best = hits.length ? hits[0].rr : 0;
    const keep = hits.filter((h) => h.rr >= 0.7 * best).slice(0, S.topK);
    return keep.length >= 2 ? keep : hits.slice(0, 2);
  };
  function bestSentence(query, hits, strict) {
    const q = [...new Set(tok(query))].filter((w) => !STOP.has(w)),
      W = q.reduce((a, w) => a + idf(w), 0) || 1,
      quant = QUANT.test(query),
      qn = q.filter((w) => DIG.test(w));
    let best = null;
    hits.forEach((h, n) => {
      const ss = sents(h.c.t),
        cc = cov(q, h.c.t, W);
      ss.forEach((x, i) => {
        const s = (x.split(/\s+/).length < 8 && i > 0 ? ss[i - 1] + " " : "") + x,
          st = tok(s);
        let sc = 0.6 * cov(q, s, W) + 0.4 * cc;
        if (strict) {
          const nums = (normNum(x).match(/\d+/g) || []).filter((d) => !qn.includes(d));
          if (quant && nums.length) sc += 0.15;
          sc -= 0.002 * st.length;
          if (qn.some((d) => !st.includes(d))) sc -= 0.3;
        }
        if (!best || sc > best.sc) best = { s, sc, n: n + 1 };
      });
    });
    return { best, qlen: q.length };
  }
  KA.answer = function (query, mode, qv) {
    const t0 = performance.now(),
      hits = KA.search(query, mode, qv);
    let res;
    if (mode === "baseline") {
      const { best } = bestSentence(query, hits, false);
      res = { text: best ? best.s : "", n: 1, conf: best ? best.sc : 0, abstain: !best, why: "" };
      res.ctx = hits.reduce((a, h) => a + estTok(h.c.t), 0);
    } else {
      const { best, qlen } = bestSentence(query, hits, true),
        ok = qlen > 0 && !!best && best.sc >= S.minConf && hits[0].sn >= 0.24;
      res = {
        text: ok ? best.s : "",
        n: ok ? best.n : 0,
        conf: best ? Math.max(0, best.sc) : 0,
        abstain: !ok,
        why: ok ? "" : qlen ? "evidence too weak" : "no searchable terms",
      };
      let ctx = 0;
      for (const h of hits) {
        if (ctx && ctx + estTok(h.c.t) > 1200) break;
        ctx += estTok(h.c.t);
      }
      res.ctx = res.abstain ? 0 : ctx;
    }
    res.hits = hits;
    res.ms = performance.now() - t0;
    return res;
  };
  KA.verify = function (out, ctx, k) {
    const cites = [...out.matchAll(/\[S(\d+)\]/g)].map((m) => +m[1]);
    const nums = normNum(out.replace(/\[S\d+\]/g, "")).match(/\d+/g) || [],
      cn = normNum(ctx);
    if (out.includes("NOT_FOUND")) return "the model found no answer";
    if (cites.some((c) => c < 1 || c > k)) return "invalid citation";
    const bad = nums.filter((x) => !cn.includes(x));
    if (bad.length) return "number " + bad[0] + " is not in the sources";
    return cites.length ? "" : "nocite";
  };
  KA.cite = function (out, hits) {
    const t = new Set(tok(out));
    let bi = 0,
      bs = -1;
    hits.forEach((h, i) => {
      let s = 0;
      for (const w of new Set(tok(h.c.t))) if (t.has(w)) s++;
      if (s > bs) {
        bs = s;
        bi = i;
      }
    });
    return out.replace(/\s*$/, " [S" + (bi + 1) + "]");
  };
  KA.bench = function (B, QV) {
    const out = {};
    for (const mode of ["baseline", "optimized"]) {
      const rows = [];
      for (const b of B) {
        const r = KA.answer(b.q, mode, QV && QV[b.id]),
          srcs = r.hits.map((h) => h.c.s),
          ans = b.k.length > 0;
        const rank = ans ? srcs.indexOf(b.src) + 1 : 0,
          txt = normNum(r.text.toLowerCase());
        const right = ans ? !r.abstain && b.k.some((k) => txt.includes(normNum(k.toLowerCase()))) : r.abstain;
        rows.push({
          id: b.id,
          q: b.q,
          lang: b.lang,
          answerable: ans,
          answer: r.text,
          abstained: r.abstain,
          correct: right,
          rank,
          ctx: r.ctx,
          ms: r.ms,
        });
      }
      const A = rows.filter((r) => r.answerable),
        U = rows.filter((r) => !r.answerable),
        answered = A.filter((r) => !r.abstained),
        ms = rows.map((r) => r.ms).sort((a, b) => a - b);
      out[mode] = {
        rows,
        n: rows.length,
        nA: A.length,
        nU: U.length,
        recall: A.filter((r) => r.rank > 0).length / A.length,
        mrr: A.reduce((a, r) => a + (r.rank ? 1 / r.rank : 0), 0) / A.length,
        acc: A.filter((r) => r.correct).length / A.length,
        coverage: answered.length / A.length,
        sel: answered.length ? answered.filter((r) => r.correct).length / answered.length : 0,
        abst: U.length ? U.filter((r) => r.abstained).length / U.length : 0,
        overall: rows.filter((r) => r.correct).length / rows.length,
        ctx: A.reduce((a, r) => a + r.ctx, 0) / A.length,
        med: ms[Math.floor(ms.length / 2)],
        p95: ms[Math.floor(0.95 * (ms.length - 1))],
      };
    }
    return out;
  };
}
