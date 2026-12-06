(() => {
  const O = "mad009a", REPO = "mad009a.github.io", BR = "main", TK = "mada_tok";
  const M = window.MADA;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v != null ? v : "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b2a = (u) => {
    let s = "";
    const a = new Uint8Array(u);
    for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768));
    return btoa(s);
  };
  const a2b = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
  const b64txt = (t) => b2a(enc.encode(t));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const SV = { research: "\u0628\u062D\u0648\u062B \u0627\u0644\u062A\u062E\u0631\u062C", report: "\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631", pres: "\u0627\u0644\u0639\u0631\u0648\u0636 \u0627\u0644\u062A\u0642\u062F\u064A\u0645\u064A\u0629", type: "\u0627\u0644\u062A\u0646\u0636\u064A\u062F", edu: "\u0627\u0644\u0623\u0639\u0645\u0627\u0644 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629", cv: "\u0627\u0644\u0633\u064A\u0631 \u0627\u0644\u0630\u0627\u062A\u064A\u0629", inv: "\u0627\u0644\u062F\u0639\u0648\u0627\u062A" };
  let TOK = "";
  try {
    TOK = localStorage.getItem(TK) || "";
  } catch (e) {
  }
  let D = null, base = null, tab = "works", wsv = "report", dirty = false, busy = false;
  const PEND = {};
  const PREV = {};
  const DEL = /* @__PURE__ */ new Set();
  const api = (p, o = {}) => fetch(`https://api.github.com/repos/${O}/${REPO}${p ? "/" + p : ""}`, { ...o, cache: "no-store", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + TOK, ...o.body ? { "Content-Type": "application/json" } : {} } });
  async function check() {
    if (!TOK) return false;
    try {
      const r = await api("");
      if (!r.ok) return false;
      const j = await r.json();
      return !!(j.permissions && j.permissions.push);
    } catch (e) {
      return false;
    }
  }
  async function pwKey(pw, salt) {
    const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 4e5, hash: "SHA-256" }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function seal(pw, tok) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await pwKey(pw, salt), enc.encode(tok));
    return { v: 1, salt: b2a(salt), iv: b2a(iv), ct: b2a(ct) };
  }
  async function unseal(pw) {
    const r = await fetch("auth.json?x=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return "";
    const j = await r.json();
    try {
      return dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: a2b(j.iv) }, await pwKey(pw, a2b(j.salt)), a2b(j.ct)));
    } catch (e) {
      return "";
    }
  }
  const hasAuth = () => fetch("auth.json?x=" + Date.now(), { cache: "no-store" }).then((r) => r.ok).catch(() => false);
  const normPw = (s) => s.normalize("NFKC").trim();
  async function blob(b64) {
    const r = await api("git/blobs", { method: "POST", body: JSON.stringify({ content: b64, encoding: "base64" }) });
    if (!r.ok) throw new Error("blob " + r.status);
    return (await r.json()).sha;
  }
  async function commit(msg2, files) {
    const ref = await (await api("git/ref/heads/" + BR)).json();
    const head = ref.object.sha;
    const hc = await (await api("git/commits/" + head)).json();
    const tr = await api("git/trees", { method: "POST", body: JSON.stringify({ base_tree: hc.tree.sha, tree: files.map((f) => ({ path: f.path, mode: "100644", type: "blob", sha: f.sha })) }) });
    if (!tr.ok) throw new Error("tree " + tr.status);
    const cm = await api("git/commits", { method: "POST", body: JSON.stringify({ message: msg2, tree: (await tr.json()).sha, parents: [head] }) });
    if (!cm.ok) throw new Error("commit " + cm.status);
    const up = await api("git/refs/heads/" + BR, { method: "PATCH", body: JSON.stringify({ sha: (await cm.json()).sha }) });
    if (!up.ok) throw new Error("ref " + up.status);
  }
  const strip = (d) => {
    const c = clone(d);
    for (const k in c.works) c.works[k] = c.works[k].map((w) => ({ t: w.t, ar: w.ar, en: w.en, far: w.far, fen: w.fen, lang: w.lang, pages: w.pages }));
    return c;
  };
  async function save() {
    if (busy) return;
    busy = true;
    msg("\u062C\u0627\u0631\u0650 \u0627\u0644\u062D\u0641\u0638\u2026");
    try {
      const used = new Set(Object.values(D.works).flat().flatMap((w) => w.pages));
      const files = [{ path: "content.json", sha: await blob(b64txt(JSON.stringify(strip(D), null, 1))) }];
      for (const p in PEND) if (used.has(p)) files.push({ path: p, sha: PEND[p] });
      for (const p of DEL) if (!used.has(p) && !PEND[p]) files.push({ path: p, sha: null });
      await commit("\u062A\u062D\u062F\u064A\u062B \u0645\u0648\u0642\u0639 \u0645\u062F\u0649 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u0639\u062F\u064A\u0644", files);
      for (const p in PEND) delete PEND[p];
      DEL.clear();
      base = clone(D);
      dirty = false;
      M.apply(clone(D));
      M.render();
      msg("\u2705 \u0627\u0646\u062D\u0641\u0638. \u0627\u0644\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u062A\u0628\u064A\u0646 \u0628\u0627\u0644\u0645\u0648\u0642\u0639 \u062E\u0644\u0627\u0644 \u062F\u0642\u064A\u0642\u0629 \u062A\u0642\u0631\u064A\u0628\u0627\u064B.");
    } catch (e) {
      msg("\u274C \u0645\u0627 \u0627\u0646\u062D\u0641\u0638. \u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0625\u0646\u062A\u0631\u0646\u062A \u0648\u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u062B\u0627\u0646\u064A\u0629.");
      console.error(e);
    }
    busy = false;
    draw();
  }
  let pdfjs = null;
  async function loadPdf() {
    if (pdfjs) return pdfjs;
    await new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      s.onload = ok;
      s.onerror = no;
      document.head.appendChild(s);
    });
    pdfjs = window.pdfjsLib;
    pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    return pdfjs;
  }
  const toJpeg = (c) => new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.82));
  const blobB64 = (b) => new Promise((ok) => {
    const r = new FileReader();
    r.onload = () => ok(r.result.split(",")[1]);
    r.readAsDataURL(b);
  });
  async function filesToPages(files, onp) {
    const out = [];
    for (const f of files) {
      if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
        const lib = await loadPdf();
        const doc = await lib.getDocument({ data: await f.arrayBuffer() }).promise;
        for (let i = 1; i <= doc.numPages; i++) {
          onp(`\u0623\u062D\u0648\u0651\u0644 \u0627\u0644\u0635\u0641\u062D\u0629 ${i} \u0645\u0646 ${doc.numPages}\u2026`);
          const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), land = v0.width > v0.height;
          const v = pg.getViewport({ scale: (land ? 1280 : 900) / v0.width });
          const c = document.createElement("canvas");
          c.width = Math.round(v.width);
          c.height = Math.round(v.height);
          const x = c.getContext("2d");
          x.fillStyle = "#fff";
          x.fillRect(0, 0, c.width, c.height);
          await pg.render({ canvasContext: x, viewport: v }).promise;
          out.push({ blob: await toJpeg(c), land });
        }
      } else if (f.type.startsWith("image/")) {
        onp("\u0623\u062C\u0647\u0651\u0632 \u0627\u0644\u0635\u0648\u0631\u0629\u2026");
        const bm = await createImageBitmap(f), sc = Math.min(1, 1400 / bm.width);
        const c = document.createElement("canvas");
        c.width = Math.round(bm.width * sc);
        c.height = Math.round(bm.height * sc);
        const x = c.getContext("2d");
        x.fillStyle = "#fff";
        x.fillRect(0, 0, c.width, c.height);
        x.drawImage(bm, 0, 0, c.width, c.height);
        out.push({ blob: await toJpeg(c), land: bm.width > bm.height });
      }
    }
    return out;
  }
  async function addSample(files) {
    if (!files.length || busy) return;
    busy = true;
    try {
      const pages = await filesToPages([...files], msg);
      if (!pages.length) {
        msg("\u274C \u0627\u0644\u0645\u0644\u0641 \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 PDF \u0623\u0648 \u0635\u0648\u0631.");
        busy = false;
        return;
      }
      const id = wsv + "-" + Date.now().toString(36), paths = [];
      for (let i = 0; i < pages.length; i++) {
        msg(`\u0623\u0631\u0641\u0639 \u0627\u0644\u0635\u0641\u062D\u0629 ${i + 1} \u0645\u0646 ${pages.length}\u2026`);
        const p = `works/${id}-${i + 1}.jpg`;
        PEND[p] = await blob(await blobB64(pages[i].blob));
        PREV[p] = URL.createObjectURL(pages[i].blob);
        paths.push(p);
      }
      const name = (files[0].name || "").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      const t = pages.length === 1 && !/\.pdf$/i.test(files[0].name) ? "img" : pages[0].land ? "deck" : "doc";
      D.works[wsv].push({ t, ar: name, en: name, far: "", fen: "", lang: t === "img" ? "" : "EN", pages: paths });
      dirty = true;
      msg("\u2705 \u0627\u0646\u0636\u0627\u0641 \u0627\u0644\u0646\u0645\u0648\u0630\u062C. \u0639\u062F\u0651\u0644 \u0627\u0633\u0645\u0647 \u062A\u062D\u062A\u060C \u0648\u0628\u0639\u062F\u064A\u0646 \u0627\u0636\u063A\u0637 \xAB\u062D\u0641\u0638 \u0648\u0646\u0634\u0631\xBB.");
    } catch (e) {
      msg("\u274C \u0635\u0627\u0631 \u062E\u0637\u0623 \u0628\u0627\u0644\u0631\u0641\u0639. \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u062B\u0627\u0646\u064A\u0629.");
      console.error(e);
    }
    busy = false;
    draw();
  }
  const css = `
#ed{position:fixed;inset:0;z-index:200;background:#f6f1ef;color:#00142d;overflow:auto;font:16px/1.6 "IBM Plex Sans Arabic",system-ui,sans-serif;direction:rtl}
#ed *{box-sizing:border-box}
#ed .top{position:sticky;top:0;z-index:2;background:#00142d;color:#fff;display:flex;align-items:center;gap:10px;padding:10px 14px}
#ed .top h2{font:700 18px Alexandria,sans-serif;margin:0;flex:1}
#ed .x{width:44px;height:44px;border-radius:12px;border:0;background:rgba(255,255,255,.12);color:#fff;font-size:22px;cursor:pointer}
#ed .tb{display:flex;gap:6px;overflow-x:auto;padding:10px 14px;background:#00142d}
#ed .tb button{flex:none;min-height:40px;padding:0 16px;border-radius:10px;border:0;background:rgba(255,255,255,.1);color:#dfe6f2;font:600 15px inherit;font-family:inherit;cursor:pointer}
#ed .tb button.on{background:#fe4240;color:#fff}
#ed .bd{max-width:860px;margin:0 auto;padding:16px 14px 120px}
#ed .card{background:#fff;border:1px solid #f1dcd8;border-radius:16px;padding:16px;margin-bottom:14px}
#ed h3{font:700 17px Alexandria,sans-serif;margin:0 0 10px}
#ed label{display:block;font-size:13px;color:#53607a;margin:8px 0 3px}
#ed input,#ed select{width:100%;min-height:44px;border:1.5px solid #e6d6d2;border-radius:10px;padding:8px 10px;font:16px inherit;font-family:inherit;background:#fff;color:#00142d}
#ed input:focus,#ed select:focus{outline:none;border-color:#fe4240}
#ed .g2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#ed .g3{display:grid;grid-template-columns:1fr 1fr 1.2fr auto;gap:6px;align-items:end;margin-bottom:6px}
#ed .b{min-height:44px;padding:0 16px;border-radius:10px;border:1.5px solid #00142d;background:#fff;color:#00142d;font:600 15px inherit;font-family:inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none}
#ed .b.p{background:#fe4240;border-color:#fe4240;color:#fff}
#ed .b.s{min-height:38px;padding:0 10px;font-size:14px}
#ed .b.d{border-color:#e8322f;color:#e8322f}
#ed .b:disabled{opacity:.5}
#ed .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#ed .wk2{display:grid;grid-template-columns:96px 1fr;gap:12px;align-items:start}
#ed .wk2 img{width:96px;border-radius:8px;border:1px solid #eee;background:#fff}
#ed .drop{border:2px dashed #fda09a;border-radius:16px;padding:22px;text-align:center;background:#fff8f6;cursor:pointer}
#ed .drop b{display:block;font:700 17px Alexandria,sans-serif;margin-bottom:4px}
#ed .bar{position:fixed;inset:auto 0 0 0;z-index:3;background:#fff;border-top:1px solid #f1dcd8;padding:10px 14px calc(10px + env(safe-area-inset-bottom));display:flex;gap:10px;align-items:center}
#ed .msg{flex:1;font-size:14px;color:#53607a}
#ed .gate{max-width:440px;margin:40px auto;text-align:center}
#ed .gate img{width:80px}
#ed ol{text-align:start;padding-inline-start:20px;font-size:15px}
#ed .pw{position:relative}
#ed .pw input{padding-right:52px}
#ed .eye{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:44px;height:40px;border:0;background:none;color:#53607a;cursor:pointer;display:grid;place-items:center;border-radius:8px}
#ed .eye:hover{color:#fe4240}
#ed .chip{display:inline-block;font-size:12px;padding:2px 8px;border-radius:99px;background:#00142d;color:#fff}
@media(max-width:560px){#ed .g2{grid-template-columns:1fr}#ed .g3{grid-template-columns:1fr 1fr 1fr auto}}
`;
  let ed, msgTxt = "";
  function msg(t) {
    msgTxt = t;
    const m = $("#ed .msg");
    if (m) m.textContent = t;
  }
  const EYE_ON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l18 18M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.8 0 3.4-.5 4.8-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  function eyes() {
    ed.querySelectorAll("input[type=password]").forEach((inp) => {
      if (inp.parentNode.classList.contains("pw")) return;
      const w = document.createElement("div");
      w.className = "pw";
      inp.parentNode.insertBefore(w, inp);
      w.appendChild(inp);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "eye";
      b.setAttribute("aria-label", "\u0625\u0638\u0647\u0627\u0631 \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631");
      b.innerHTML = EYE_ON;
      b.addEventListener("click", () => {
        const show = inp.type === "password";
        inp.type = show ? "text" : "password";
        b.innerHTML = show ? EYE_OFF : EYE_ON;
        b.setAttribute("aria-label", show ? "\u0625\u062E\u0641\u0627\u0621 \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631" : "\u0625\u0638\u0647\u0627\u0631 \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631");
        inp.focus();
      });
      w.appendChild(b);
    });
  }
  function shell(inner, bar = true) {
    setTimeout(eyes);
    ed.innerHTML = `<div class="top"><h2>\u0644\u0648\u062D\u0629 \u062A\u0639\u062F\u064A\u0644 \u0645\u062F\u0649</h2><button class="x" data-a="close" aria-label="\u0625\u063A\u0644\u0627\u0642">\xD7</button></div>${inner}${bar ? `<div class="bar"><span class="msg">${esc(msgTxt || (dirty ? "\u0623\u0643\u0648 \u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0645\u0627 \u0627\u0646\u062D\u0641\u0638\u062A" : "\u0643\u0644 \u0634\u064A \u0645\u062D\u0641\u0648\u0638"))}</span><button class="b p" data-a="save" ${busy || !dirty ? "disabled" : ""}>\u062D\u0641\u0638 \u0648\u0646\u0634\u0631</button></div>` : ""}`;
  }
  function gate(first) {
    shell(`<div class="bd"><div class="gate"><img src="icon.png" alt=""><h3 style="margin-top:12px">${first ? "\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u062A\u0639\u062F\u064A\u0644 \u0644\u0623\u0648\u0644 \u0645\u0631\u0629" : "\u062F\u062E\u0648\u0644 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u0639\u062F\u064A\u0644"}</h3>
  ${first ? `<p style="color:#53607a;font-size:15px">\u0646\u0633\u0648\u064A\u0647\u0627 \u0645\u0631\u0629 \u0648\u062D\u062F\u0629 \u0628\u0633. \u062A\u062D\u062A\u0627\u062C \xAB\u0645\u0641\u062A\u0627\u062D\xBB \u0645\u0646 \u062D\u0633\u0627\u0628 GitHub \u0645\u0627\u0644 \u0645\u062F\u0649:</p>
  <ol><li>\u0627\u0641\u062A\u062D <a class="b s" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">\u0635\u0641\u062D\u0629 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0645\u0641\u062A\u0627\u062D</a> \u0648\u0627\u0646\u062A \u062F\u0627\u062E\u0644 \u0628\u062D\u0633\u0627\u0628 mad009a.</li>
  <li>Token name: \u0627\u0643\u062A\u0628 <b dir="ltr">MADA editor</b>\u060C \u0648 Expiration: \u0627\u062E\u062A\u0627\u0631 <b dir="ltr">No expiration</b>.</li>
  <li>Repository access: \u0627\u062E\u062A\u0627\u0631 <b dir="ltr">Only select repositories</b> \u0648\u0628\u0639\u062F\u064A\u0646 <b dir="ltr">mad009a.github.io</b>.</li>
  <li>Permissions \u2190 Repository permissions \u2190 <b dir="ltr">Contents</b>: \u0627\u062E\u062A\u0627\u0631 <b dir="ltr">Read and write</b>.</li>
  <li>\u0627\u0636\u063A\u0637 <b dir="ltr">Generate token</b>\u060C \u0627\u0646\u0633\u062E \u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0648\u0627\u0644\u0635\u0642\u0647 \u0647\u0646\u0627.</li></ol>
  <label for="ftok">\u0627\u0644\u0645\u0641\u062A\u0627\u062D</label><input id="ftok" dir="ltr" autocomplete="off" spellcheck="false">
  <label for="np1">\u0627\u062E\u062A\u0627\u0631 \u0643\u0644\u0645\u0629 \u0633\u0631 \u0644\u0644\u0648\u062D\u0629 (8 \u0623\u062D\u0631\u0641 \u0623\u0648 \u0623\u0643\u062B\u0631)</label><input id="np1" type="password" dir="ltr" autocomplete="new-password">
  <label for="np2">\u0639\u064A\u062F \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631</label><input id="np2" type="password" dir="ltr" autocomplete="new-password">
  <p><button class="b p" data-a="setup" style="width:100%;margin-top:12px">\u062A\u0641\u0639\u064A\u0644</button></p>` : `<p style="color:#53607a">\u0627\u0643\u062A\u0628 \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631. \u062A\u0646\u062D\u0641\u0638 \u0628\u0647\u0630\u0627 \u0627\u0644\u062C\u0647\u0627\u0632 \u0648\u0645\u0627 \u062A\u062D\u062A\u0627\u062C \u062A\u0643\u062A\u0628\u0647\u0627 \u0643\u0644 \u0645\u0631\u0629.</p>
  <label for="pw">\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631</label><input id="pw" type="password" dir="ltr" autocomplete="current-password">
  <p><button class="b p" data-a="login" style="width:100%;margin-top:12px">\u062F\u062E\u0648\u0644</button></p>`}
  <p class="msg" style="color:#e8322f">${esc(msgTxt)}</p></div></div>`, false);
  }
  function draw() {
    if (!D) return;
    const tabs = [["works", "\u0627\u0644\u0623\u0639\u0645\u0627\u0644 \u0627\u0644\u0633\u0627\u0628\u0642\u0629"], ["prices", "\u0627\u0644\u0623\u0633\u0639\u0627\u0631"], ["svcs", "\u0627\u0644\u062E\u062F\u0645\u0627\u062A"], ["set", "\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A"]];
    let body = "";
    if (tab === "works") {
      const list = D.works[wsv] || [];
      body = `<div class="card"><label for="wsv">\u0627\u0644\u062E\u062F\u0645\u0629</label><select id="wsv" data-a="wsv">${D.svcs.map((s) => `<option value="${s.id}" ${s.id === wsv ? "selected" : ""}>${esc(s.ar[0])} (${(D.works[s.id] || []).length})</option>`).join("")}</select></div>
    <label class="drop" for="fin"><b>\uFF0B \u0625\u0636\u0627\u0641\u0629 \u0646\u0645\u0648\u0630\u062C</b>\u0645\u0644\u0641 PDF (\u062A\u0642\u0631\u064A\u0631 \u0623\u0648 \u0628\u0631\u0632\u0646\u062A\u064A\u0634\u0646) \u0623\u0648 \u0635\u0648\u0631 \u062A\u0635\u0645\u064A\u0645. \u064A\u062A\u062D\u0648\u0644 \u0644\u0635\u0648\u0631 \u0648\u064A\u0646\u0631\u0641\u0639 \u0644\u062D\u0627\u0644\u0647.<input id="fin" type="file" accept="application/pdf,image/*" multiple hidden ${busy ? "disabled" : ""}></label>
    <p style="font-size:13px;color:#53607a">\u0645\u0644\u0627\u062D\u0638\u0629: \u0625\u0630\u0627 \u0628\u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0623\u0633\u0645\u0627\u0621 \u0637\u0644\u0627\u0628\u060C \u063A\u0637\u0651\u064A\u0647\u0627 \u0642\u0628\u0644 \u0627\u0644\u0631\u0641\u0639.</p>
    ${list.map((w, i) => `<div class="card wk2"><img src="${esc(PREV[w.pages[0]] || w.pages[0])}" alt=""><div>
      <div class="row" style="justify-content:space-between"><span class="chip">${w.t === "deck" ? "\u0628\u0631\u0632\u0646\u062A\u064A\u0634\u0646" : w.t === "img" ? "\u062A\u0635\u0645\u064A\u0645" : "\u0645\u0644\u0641"} \xB7 ${w.pages.length} ${w.t === "deck" ? "\u0633\u0644\u0627\u064A\u062F" : "\u0635\u0641\u062D\u0629"}</span>
      <span class="row"><button class="b s" data-a="up" data-i="${i}" ${i ? "" : "disabled"} aria-label="\u0644\u0641\u0648\u0642">\u2191</button><button class="b s" data-a="dn" data-i="${i}" ${i < list.length - 1 ? "" : "disabled"} aria-label="\u0644\u062C\u0648\u0647">\u2193</button><button class="b s d" data-a="del" data-i="${i}">\u062D\u0630\u0641</button></span></div>
      <div class="g2"><div><label>\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0628\u0627\u0644\u0639\u0631\u0628\u064A</label><input data-w="${i}" data-k="ar" value="${esc(w.ar)}"></div><div><label>\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0628\u0627\u0644\u0625\u0646\u0643\u0644\u064A\u0632\u064A</label><input data-w="${i}" data-k="en" dir="ltr" value="${esc(w.en)}"></div>
      <div><label>\u0627\u0644\u0627\u062E\u062A\u0635\u0627\u0635 \u0628\u0627\u0644\u0639\u0631\u0628\u064A</label><input data-w="${i}" data-k="far" value="${esc(w.far)}"></div><div><label>\u0627\u0644\u0627\u062E\u062A\u0635\u0627\u0635 \u0628\u0627\u0644\u0625\u0646\u0643\u0644\u064A\u0632\u064A</label><input data-w="${i}" data-k="fen" dir="ltr" value="${esc(w.fen)}"></div>
      <div><label>\u0627\u0644\u0646\u0648\u0639</label><select data-w="${i}" data-k="t"><option value="doc" ${w.t === "doc" ? "selected" : ""}>\u0645\u0644\u0641 (\u062A\u0642\u0631\u064A\u0631/\u0628\u062D\u062B)</option><option value="deck" ${w.t === "deck" ? "selected" : ""}>\u0628\u0631\u0632\u0646\u062A\u064A\u0634\u0646</option><option value="img" ${w.t === "img" ? "selected" : ""}>\u062A\u0635\u0645\u064A\u0645/\u0635\u0648\u0631\u0629</option></select></div>
      <div><label>\u0644\u063A\u0629 \u0627\u0644\u0645\u0644\u0641</label><select data-w="${i}" data-k="lang"><option value="AR" ${w.lang === "AR" ? "selected" : ""}>\u0639\u0631\u0628\u064A</option><option value="EN" ${w.lang === "EN" ? "selected" : ""}>\u0625\u0646\u0643\u0644\u064A\u0632\u064A</option><option value="" ${!w.lang ? "selected" : ""}>\u0628\u062F\u0648\u0646</option></select></div></div></div></div>`).join("") || '<p style="text-align:center;color:#53607a">\u0645\u0627\u0643\u0648 \u0646\u0645\u0627\u0630\u062C \u0644\u0647\u0627\u064A \u0627\u0644\u062E\u062F\u0645\u0629 \u0628\u0639\u062F.</p>'}`;
    } else if (tab === "prices") {
      const tbl = (k, u, ttl) => `<div class="card"><h3>${ttl}</h3>${D[k].map((r, i) => `<div class="g3"><div><label>\u0645\u0646 (${u})</label><input type="number" inputmode="numeric" data-p="${k}" data-i="${i}" data-j="0" value="${r[0]}"></div><div><label>\u0625\u0644\u0649</label><input type="number" inputmode="numeric" data-p="${k}" data-i="${i}" data-j="1" value="${r[1]}"></div><div><label>\u0627\u0644\u0633\u0639\u0631 (\u0623\u0644\u0641)</label><input type="number" inputmode="numeric" data-p="${k}" data-i="${i}" data-j="2" value="${r[2]}"></div><button class="b s d" data-a="rdel" data-k="${k}" data-i="${i}" aria-label="\u062D\u0630\u0641 \u0627\u0644\u0635\u0641">\xD7</button></div>`).join("")}<button class="b s" data-a="radd" data-k="${k}">\uFF0B \u0635\u0641 \u062C\u062F\u064A\u062F</button></div>`;
      body = tbl("reports", "\u0635\u0641\u062D\u0629", "\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631") + tbl("pres", "\u0633\u0644\u0627\u064A\u062F", "\u0627\u0644\u0639\u0631\u0648\u0636 \u0627\u0644\u062A\u0642\u062F\u064A\u0645\u064A\u0629") + `<div class="card"><h3>\u0628\u062D\u062B \u0627\u0644\u062A\u062E\u0631\u062C \u0645\u0646 \u0627\u0644\u0635\u0641\u0631</h3><div class="g2"><div><label>\u0628\u0627\u0644\u0639\u0631\u0628\u064A</label><input data-g="ar" value="${esc(D.grad.ar)}"></div><div><label>\u0628\u0627\u0644\u0625\u0646\u0643\u0644\u064A\u0632\u064A</label><input data-g="en" dir="ltr" value="${esc(D.grad.en)}"></div></div></div>`;
    } else if (tab === "svcs") {
      body = D.svcs.map((s, i) => {
        var _a, _b;
        return `<div class="card"><h3>${esc(s.ar[0])}</h3><div class="g2"><div><label>\u0627\u0644\u0627\u0633\u0645 \u0628\u0627\u0644\u0639\u0631\u0628\u064A</label><input data-s="${i}" data-l="ar" data-j="0" value="${esc(s.ar[0])}"></div><div><label>\u0627\u0644\u0627\u0633\u0645 \u0628\u0627\u0644\u0625\u0646\u0643\u0644\u064A\u0632\u064A</label><input data-s="${i}" data-l="en" data-j="0" dir="ltr" value="${esc(s.en[0])}"></div>
    <div><label>\u0627\u0644\u0648\u0635\u0641 \u0628\u0627\u0644\u0639\u0631\u0628\u064A</label><input data-s="${i}" data-l="ar" data-j="1" value="${esc(s.ar[1])}"></div><div><label>\u0627\u0644\u0648\u0635\u0641 \u0628\u0627\u0644\u0625\u0646\u0643\u0644\u064A\u0632\u064A</label><input data-s="${i}" data-l="en" data-j="1" dir="ltr" value="${esc(s.en[1])}"></div>
    <div><label>\u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0644\u064A \u064A\u0637\u0644\u0639 \u0628\u0627\u0644\u0643\u0627\u0631\u062A (\u0639\u0631\u0628\u064A)</label><input data-s="${i}" data-l="ar" data-pr="1" placeholder="\u062A\u0644\u0642\u0627\u0626\u064A" value="${esc(((_a = s.pr) == null ? void 0 : _a.ar) || "")}"></div><div><label>\u0627\u0644\u0633\u0639\u0631 (\u0625\u0646\u0643\u0644\u064A\u0632\u064A)</label><input data-s="${i}" data-l="en" data-pr="1" dir="ltr" placeholder="auto" value="${esc(((_b = s.pr) == null ? void 0 : _b.en) || "")}"></div></div></div>`;
      }).join("");
    } else {
      body = `<div class="card"><h3>\u0631\u0627\u0628\u0637 \u0627\u0644\u0637\u0644\u0628 (\u0627\u0646\u0633\u062A\u063A\u0631\u0627\u0645)</h3><label for="ig">\u0627\u0644\u0631\u0627\u0628\u0637 \u0627\u0644\u0644\u064A \u062A\u0641\u062A\u062D\u0647 \u0623\u0632\u0631\u0627\u0631 \xAB\u0627\u0637\u0644\u0628\xBB</label><input id="ig" data-ig="1" dir="ltr" value="${esc(D.ig)}"></div>
    <div class="card"><h3>\u062A\u063A\u064A\u064A\u0631 \u0643\u0644\u0645\u0629 \u0633\u0631 \u0627\u0644\u0644\u0648\u062D\u0629</h3><div class="g2"><div><label>\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 \u0627\u0644\u062C\u062F\u064A\u062F\u0629</label><input id="cp1" type="password" dir="ltr" autocomplete="new-password"></div><div><label>\u0639\u064A\u062F\u0647\u0627</label><input id="cp2" type="password" dir="ltr" autocomplete="new-password"></div></div><p><button class="b" data-a="chpw">\u062A\u063A\u064A\u064A\u0631</button></p></div>
    <div class="card"><h3>\u0647\u0630\u0627 \u0627\u0644\u062C\u0647\u0627\u0632</h3><p style="color:#53607a;font-size:15px">\u0632\u0631 \xAB\u270F\uFE0F \u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0645\u0648\u0642\u0639\xBB \u064A\u0637\u0644\u0639 \u0628\u0633 \u0628\u0627\u0644\u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u0644\u064A \u062F\u062E\u0644\u062A \u0628\u064A\u0647\u0627 \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631.</p><button class="b d" data-a="logout">\u0637\u0644\u0648\u0639 \u0645\u0646 \u0647\u0630\u0627 \u0627\u0644\u062C\u0647\u0627\u0632</button></div>`;
    }
    shell(`<div class="tb">${tabs.map(([k, n]) => `<button data-a="tab" data-k="${k}" class="${k === tab ? "on" : ""}">${n}</button>`).join("")}</div><div class="bd">${body}</div>`);
  }
  function mark() {
    dirty = true;
    msgTxt = "";
    const b = $("#ed [data-a=save]");
    if (b) b.disabled = busy;
    const m = $("#ed .msg");
    if (m) m.textContent = "\u0623\u0643\u0648 \u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0645\u0627 \u0627\u0646\u062D\u0641\u0638\u062A";
  }
  async function loadContent() {
    const r = await api("contents/content.json?ref=" + BR);
    if (r.ok) {
      const j = await r.json();
      return JSON.parse(dec.decode(a2b(j.content.replace(/\n/g, ""))));
    }
    return clone(M.C0);
  }
  async function enter() {
    msgTxt = "\u062C\u0627\u0631\u0650 \u0627\u0644\u062A\u062D\u0645\u064A\u0644\u2026";
    shell('<div class="bd"><p style="text-align:center">\u062C\u0627\u0631\u0650 \u0627\u0644\u062A\u062D\u0645\u064A\u0644\u2026</p></div>', false);
    try {
      D = await loadContent();
    } catch (e) {
      D = clone(M.C);
    }
    for (const s of D.svcs) if (!D.works[s.id]) D.works[s.id] = [];
    base = clone(D);
    dirty = false;
    msgTxt = "";
    wsv = M.cur || "report";
    draw();
  }
  async function open() {
    if (!ed) {
      const st = document.createElement("style");
      st.textContent = css;
      document.head.appendChild(st);
      ed = document.createElement("div");
      ed.id = "ed";
      document.body.appendChild(ed);
      bind();
    }
    ed.hidden = false;
    document.body.classList.add("editing");
    document.body.style.overflow = "hidden";
    if (D) {
      draw();
      return;
    }
    shell('<div class="bd"><p style="text-align:center">\u0644\u062D\u0638\u0629\u2026</p></div>', false);
    if (await check()) return enter();
    gate(!await hasAuth());
  }
  function close() {
    if (dirty && !confirm("\u0623\u0643\u0648 \u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0645\u0627 \u0627\u0646\u062D\u0641\u0638\u062A. \u062A\u0637\u0644\u0639 \u0628\u062F\u0648\u0646 \u062D\u0641\u0638\u061F")) {
      location.hash = "edit";
      return;
    }
    if (dirty) {
      D = clone(base);
      dirty = false;
    }
    ed.hidden = true;
    document.body.classList.remove("editing");
    document.body.style.overflow = "";
    if (location.hash === "#edit") history.replaceState(null, "", location.pathname);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
  function bind() {
    ed.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-a]");
      if (!b || b.tagName === "SELECT") return;
      const a = b.dataset.a, i = +b.dataset.i;
      if (a === "close") return close();
      if (a === "save") return save();
      if (a === "tab") {
        tab = b.dataset.k;
        msgTxt = "";
        return draw();
      }
      const L = D && D.works[wsv];
      if (a === "up" && i > 0) {
        [L[i - 1], L[i]] = [L[i], L[i - 1]];
        dirty = true;
        return draw();
      }
      if (a === "dn" && i < L.length - 1) {
        [L[i + 1], L[i]] = [L[i], L[i + 1]];
        dirty = true;
        return draw();
      }
      if (a === "del") {
        if (!confirm("\u062A\u062D\u0630\u0641 \u0647\u0630\u0627 \u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0645\u0646 \u0627\u0644\u0645\u0648\u0642\u0639\u061F")) return;
        const w = L.splice(i, 1)[0];
        w.pages.forEach((p) => PEND[p] ? delete PEND[p] : DEL.add(p));
        dirty = true;
        return draw();
      }
      if (a === "radd") {
        const k = b.dataset.k, last = D[k][D[k].length - 1] || [0, 0, 0];
        D[k].push([last[1] + 1, last[1] + 5, last[2] + 5]);
        dirty = true;
        return draw();
      }
      if (a === "rdel") {
        D[b.dataset.k].splice(i, 1);
        dirty = true;
        return draw();
      }
      if (a === "login") {
        msg("\u062C\u0627\u0631\u0650 \u0627\u0644\u062A\u062D\u0642\u0642\u2026");
        TOK = await unseal(normPw($("#pw").value));
        if (TOK && await check()) {
          try {
            localStorage.setItem(TK, TOK);
          } catch (x) {
          }
          msgTxt = "";
          return enter();
        }
        TOK = "";
        msgTxt = "\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 \u063A\u0644\u0637";
        return gate(false);
      }
      if (a === "setup") {
        const tk = $("#ftok").value.trim(), p1 = normPw($("#np1").value), p2 = normPw($("#np2").value);
        if (p1.length < 8) return msg("\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 \u0644\u0627\u0632\u0645 8 \u0623\u062D\u0631\u0641 \u0623\u0648 \u0623\u0643\u062B\u0631");
        if (p1 !== p2) return msg("\u0627\u0644\u0643\u0644\u0645\u062A\u064A\u0646 \u0645\u0648 \u0646\u0641\u0633 \u0627\u0644\u0634\u064A");
        msg("\u062C\u0627\u0631\u0650 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0645\u0641\u062A\u0627\u062D\u2026");
        TOK = tk;
        if (!await check()) {
          TOK = "";
          return msg("\u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0645\u0627 \u064A\u0634\u062A\u063A\u0644. \u062A\u0623\u0643\u062F \u0625\u0646\u0647 \u0628\u0635\u0644\u0627\u062D\u064A\u0629 Contents: Read and write \u0639\u0644\u0649 mad009a.github.io");
        }
        try {
          await commit("\u062A\u0641\u0639\u064A\u0644 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u0639\u062F\u064A\u0644", [{ path: "auth.json", sha: await blob(b64txt(JSON.stringify(await seal(p1, TOK)))) }]);
        } catch (x) {
          return msg("\u0645\u0627 \u0627\u0646\u062D\u0641\u0638\u060C \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u062B\u0627\u0646\u064A\u0629");
        }
        try {
          localStorage.setItem(TK, TOK);
        } catch (x) {
        }
        msgTxt = "\u2705 \u062A\u0641\u0639\u0651\u0644\u062A \u0627\u0644\u0644\u0648\u062D\u0629.";
        return enter();
      }
      if (a === "chpw") {
        const p1 = normPw($("#cp1").value), p2 = normPw($("#cp2").value);
        if (p1.length < 8) return msg("\u0644\u0627\u0632\u0645 8 \u0623\u062D\u0631\u0641 \u0623\u0648 \u0623\u0643\u062B\u0631");
        if (p1 !== p2) return msg("\u0627\u0644\u0643\u0644\u0645\u062A\u064A\u0646 \u0645\u0648 \u0646\u0641\u0633 \u0627\u0644\u0634\u064A");
        busy = true;
        msg("\u062C\u0627\u0631\u0650 \u0627\u0644\u062D\u0641\u0638\u2026");
        try {
          await commit("\u062A\u063A\u064A\u064A\u0631 \u0643\u0644\u0645\u0629 \u0633\u0631 \u0627\u0644\u0644\u0648\u062D\u0629", [{ path: "auth.json", sha: await blob(b64txt(JSON.stringify(await seal(p1, TOK)))) }]);
          msgTxt = "\u2705 \u062A\u063A\u064A\u0651\u0631\u062A \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631.";
        } catch (x) {
          msgTxt = "\u274C \u0645\u0627 \u062A\u063A\u064A\u0651\u0631\u062A\u060C \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u062B\u0627\u0646\u064A\u0629.";
        }
        busy = false;
        return draw();
      }
      if (a === "logout") {
        if (!confirm("\u062A\u0637\u0644\u0639 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u0639\u062F\u064A\u0644 \u0628\u0647\u0630\u0627 \u0627\u0644\u062C\u0647\u0627\u0632\u061F")) return;
        try {
          localStorage.removeItem(TK);
        } catch (x) {
        }
        TOK = "";
        D = null;
        dirty = false;
        return close();
      }
    });
    ed.addEventListener("input", (e) => {
      const x = e.target;
      if (x.dataset.w != null) {
        const w = D.works[wsv][+x.dataset.w];
        w[x.dataset.k] = x.value;
        return mark();
      }
      if (x.dataset.p) {
        D[x.dataset.p][+x.dataset.i][+x.dataset.j] = +x.value || 0;
        return mark();
      }
      if (x.dataset.g) {
        D.grad[x.dataset.g] = x.value;
        return mark();
      }
      if (x.dataset.s != null) {
        const s = D.svcs[+x.dataset.s];
        if (x.dataset.pr) {
          s.pr = s.pr || {};
          s.pr[x.dataset.l] = x.value;
          if (!s.pr.ar && !s.pr.en) delete s.pr;
        } else s[x.dataset.l][+x.dataset.j] = x.value;
        return mark();
      }
      if (x.dataset.ig) {
        D.ig = x.value.trim();
        return mark();
      }
    });
    ed.addEventListener("change", (e) => {
      const x = e.target;
      if (x.id === "wsv") {
        wsv = x.value;
        return draw();
      }
      if (x.id === "fin") {
        const f = [...x.files];
        x.value = "";
        return addSample(f);
      }
      if (x.tagName === "SELECT" && x.dataset.w != null) {
        D.works[wsv][+x.dataset.w][x.dataset.k] = x.value;
        mark();
        draw();
      }
    });
    ed.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.id === "pw") $("#ed [data-a=login]").click();
    });
    addEventListener("beforeunload", (e) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }
  window.MADA_ADMIN = { open };
  open();
})();
