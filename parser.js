(function (root) {
  const NOM = ["SERVICIO", "UNIDAD", "DESDE", "HASTA", "ROTA"];
  const med = a => { a = a.slice().sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };

  async function leer(lib, data) {
    const doc = await lib.getDocument({ data }).promise, pags = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const tc = await (await doc.getPage(p)).getTextContent();
      pags.push(tc.items.filter(i => i.str && i.str.trim()).map(i => ({
        s: i.str.trim(), x: i.transform[4], y: i.transform[5], w: i.width,
        h: Math.hypot(i.transform[2], i.transform[3])
      })));
    }
    return pags;
  }

  function pagina(it) {
    if (!it.length) return [];
    const hs = med(it.map(i => i.h));
    const hdr = [];
    it.filter(i => i.s === "SERVICIO").forEach(sv => {
      const c = NOM.map(n => {
        const k = it.filter(i => i.s === n && Math.abs(i.y - sv.y) < 1.5 && i.x >= sv.x - 1).sort((a, b) => a.x - b.x)[0];
        return k && k.x + k.w / 2;
      });
      if (c.every(v => v != null)) hdr.push({ y: sv.y, c, b: [1, 2, 3, 4].map(k => (c[k - 1] + c[k]) / 2), cx: (c[0] + c[4]) / 2 });
    });
    if (!hdr.length) return [];
    const sc = (hdr[0].c[4] - hdr[0].c[0]) / 108.3;

    // Títulos: texto de mayor tamaño agrupado por línea
    const tit = [];
    it.filter(i => i.h > hs * 1.25).sort((a, b) => b.y - a.y || a.x - b.x).forEach(b => {
      const g = tit.find(t => Math.abs(t.y - b.y) < 1.5 && b.x - t.xe < 40 * sc && b.x >= t.xs);
      if (g) { g.s += " " + b.s; g.xe = b.x + b.w; g.its.push(b); }
      else tit.push({ s: b.s, y: b.y, xs: b.x, xe: b.x + b.w, its: [b] });
    });
    const ban = tit.find(t => /^CONDUCCI[ÓO]N INTERVENTORES$/i.test(t.s));
    const tits = tit.filter(t => /^[A-Z]+\d+/.test(t.s));
    [ban, ...tits].forEach(t => t && t.its.forEach(i => i.used = true));

    const colDe = t => { const tc = (t.xs + t.xe) / 2; return hdr.reduce((m, h) => Math.abs(h.cx - tc) < Math.abs(m.cx - tc) ? h : m, hdr[0]); };
    const out = [];
    tits.forEach(t => {
      const ref = colDe(t);
      const own = hdr.filter(h => Math.abs(h.cx - ref.cx) < 2 * sc && h.y < t.y && h.y > t.y - 22 * sc).sort((a, b) => b.y - a.y)[0];
      const startY = own ? own.y - 2 * sc : t.y - 2 * sc;
      const sig = tits.filter(u => u !== t && Math.abs(colDe(u).cx - ref.cx) < 2 * sc && u.y < t.y).sort((a, b) => b.y - a.y)[0];
      const lim = sig ? sig.y + 4 * sc : -Infinity;
      const reg = it.filter(i => !i.used && i.y < startY && i.y > lim &&
        i.x + i.w / 2 > ref.c[0] - 14 * sc && i.x + i.w / 2 < ref.c[4] + 14 * sc);
      const an = reg.filter(i => i.x + i.w / 2 < ref.b[0]).sort((a, b) => b.y - a.y);
      const filas = [];
      if (!an.length) {
        const tx = reg.sort((a, b) => b.y - a.y || a.x - b.x).map(i => i.s).join(" ");
        if (tx) filas.push(["", "", tx, "", ""]);
      } else {
        const pit = an.length > 1 ? med(an.slice(1).map((a, k) => an[k].y - a.y)) : 8.6 * sc;
        an.forEach((a, k) => {
          const top = k ? (an[k - 1].y + a.y) / 2 : a.y + pit / 2;
          const bot = k < an.length - 1 ? (a.y + an[k + 1].y) / 2 : a.y - pit / 2;
          const cel = [[], [], [], [], []], vc = [];
          reg.filter(i => i.y <= top && i.y > bot).forEach(i => {
            if (/^VUELTA COMPLETA/i.test(i.s)) { vc.push(i); return; }
            const cx = i.x + i.w / 2; let q = 0; while (q < 4 && cx > ref.b[q]) q++;
            cel[q].push(i);
          });
          const tx = l => l.sort((a, b) => b.y - a.y || a.x - b.x).map(i => i.s).join(" ").replace(/\s+/g, " ").trim();
          let [sv, un, de, ha, ro] = cel.map(tx);
          if (un === "0") un = "";
          let nota = "", rota = ro, m = /^(\d+)\s+(.+)$/.exec(ro);
          if (m) { rota = m[1]; nota = m[2]; } else if (ro && !/^\d+$/.test(ro)) { rota = ""; nota = ro; }
          const rec = vc.length ? tx(vc) : [de, ha].filter(Boolean).join(" → ");
          if (sv || un || rec || rota || nota) filas.push([sv, un, rec, rota, nota]);
        });
      }
      out.push({ y: t.y, x: t.xs, grupo: ban && t.y < ban.y ? "Conducción Interventores" : "Conductores",
        codigo: /^([A-Z]+\d+)/.exec(t.s)[1], titulo: t.s, s: filas });
    });
    return out;
  }

  async function parsePdf(lib, data) {
    const pags = await leer(lib, data), res = [];
    pags.forEach(p => res.push(...pagina(p)));
    res.sort((a, b) => Math.abs(a.y - b.y) < 3 ? a.x - b.x : b.y - a.y);
    return res.map(({ grupo, codigo, titulo, s }) => ({ grupo, codigo, titulo, s }));
  }
  root.parsePdf = parsePdf;
  if (typeof module !== "undefined") module.exports = { parsePdf };
})(typeof window !== "undefined" ? window : globalThis);
