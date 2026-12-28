(function (root) {
  const med = a => { a = a.slice().sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
  const U = s => String(s).toUpperCase().trim();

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

  // Columnas de salida a partir de las cabeceras del PDF, en el mismo orden.
  // DESDE y HASTA se unen en "Recorrido"; ROTA se divide en "Rota" y "Nota"; el resto se conserva tal cual.
  function especificar(names) {
    const cols = []; let rec = false;
    names.forEach((n, k) => {
      const u = U(n);
      if (u === "SERVICIO") cols.push({ t: "s", n: "Servicio" });
      else if (u === "UNIDAD") cols.push({ t: "u", n: "Unidad" });
      else if (u === "DESDE" || u === "HASTA") { if (!rec) { rec = true; cols.push({ t: "rec", n: "Recorrido" }); } }
      else if (u === "ROTA") { cols.push({ t: "rota", n: "Rota" }); cols.push({ t: "nota", n: "Nota" }); }
      else cols.push({ t: "x", n, k });
    });
    return cols;
  }

  // Nombre de columna extra tal como viene en el PDF (si está todo en mayúsculas, se pasa a "Mayúscula inicial")
  const bonito = n => n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[ .])([a-záéíóúñ])/g, (m, a, c) => a + c.toUpperCase()) : n;

  const TITULO = /^(?:INTERVENTOR\s+)?([A-Z]+\d+)/;

  function pagina(it) {
    if (!it.length) return { turnos: [], avisos: [] };
    const hs = med(it.map(i => i.h));
    const sy = hs / 3.96;                                   // escala vertical: sigue al tamaño de la letra
    const grande = i => i.h > hs * 1.25;
    const sv = it.filter(i => i.s === "SERVICIO");
    const dif = [];
    sv.forEach(a => { const o = sv.filter(b => Math.abs(b.y - a.y) < 1.5 && b.x > a.x + 1).sort((p, q) => p.x - q.x)[0]; if (o) dif.push(o.x - a.x); });
    const sx = dif.length ? med(dif) / 142.2 : 1;           // escala horizontal: sigue a la separación entre bloques

    // Cabeceras: cada bloque empieza en un "SERVICIO" y llega hasta "ROTA" (incluidas las columnas extra intermedias)
    const hdr = [];
    sv.forEach(s0 => {
      const sig = sv.filter(o => Math.abs(o.y - s0.y) < 1.5 && o.x > s0.x + 1).sort((a, b) => a.x - b.x)[0];
      let fila = it.filter(i => Math.abs(i.y - s0.y) < 1.5 && i.x >= s0.x - 1 && (!sig || i.x < sig.x - 1)).sort((a, b) => a.x - b.x);
      const iR = fila.findIndex(i => U(i.s) === "ROTA");
      if (iR >= 0) fila = fila.slice(0, iR + 1);
      else { const r = [fila[0]]; for (let k = 1; k < fila.length; k++) { const q = r[r.length - 1]; if (fila[k].x - (q.x + q.w) > 30 * sx) break; r.push(fila[k]); } fila = r; }
      if (fila.length < 2) return;
      const c = fila.map(i => i.x + i.w / 2);
      hdr.push({ y: s0.y, names: fila.map(i => i.s), c, b: c.slice(1).map((v, k) => (c[k] + v) / 2), cx: (c[0] + c[c.length - 1]) / 2 });
    });
    if (!hdr.length) return { turnos: [], avisos: [] };

    // Títulos de turno (con o sin la palabra INTERVENTOR delante): texto de mayor tamaño agrupado por línea
    const tit = [];
    it.filter(grande).sort((a, b) => b.y - a.y || a.x - b.x).forEach(b => {
      const g = tit.find(t => Math.abs(t.y - b.y) < 1.5 && b.x - t.xe < 40 * sx && b.x >= t.xs);
      if (g) { g.s += " " + b.s; g.xe = b.x + b.w; g.its.push(b); }
      else tit.push({ s: b.s, y: b.y, xs: b.x, xe: b.x + b.w, its: [b] });
    });
    const ban = tit.find(t => /^CONDUCCI[ÓO]N INTERVENTORES$/i.test(t.s));
    const tits = tit.filter(t => TITULO.test(t.s));
    [ban, ...tits].forEach(t => t && t.its.forEach(i => i.used = true));
    tits.forEach(t => t.cc = (t.xs + t.xe) / 2);

    const out = [];
    tits.forEach(t => {
      const cand = hdr.filter(h => h.y < t.y && h.y > t.y - 22 * sy).sort((a, b) => Math.abs(a.cx - t.cc) - Math.abs(b.cx - t.cc))[0];
      const own = cand && Math.abs(cand.cx - t.cc) < 40 * sx ? cand : null;
      const ref = own || hdr.reduce((m, h) => Math.abs(h.cx - t.cc) < Math.abs(m.cx - t.cc) ? h : m, hdr[0]);
      const cols = especificar(ref.names);
      const startY = own ? own.y - 2 * sy : t.y - 2 * sy;
      const sig = tits.filter(u => u !== t && Math.abs(u.cc - t.cc) < 60 * sx && u.y < t.y).sort((a, b) => b.y - a.y)[0];
      const lim = sig ? sig.y + 4 * sy : -Infinity;
      const n = ref.c.length;
      const xl = ref.c[0] - (ref.b[0] - ref.c[0]) - 2, xr = ref.c[n - 1] + (ref.c[n - 1] - ref.b[n - 2]) + 2;
      const reg0 = it.filter(i => !i.used && i.y < startY && i.y > lim && i.x + i.w / 2 > xl && i.x + i.w / 2 < xr);
      const reg = reg0.filter(i => !grande(i));
      const an = reg.filter(i => i.x + i.w / 2 < ref.b[0]).sort((a, b) => b.y - a.y);
      const nm = ref.names.map(U), ix = k => nm.indexOf(k);
      const tx = l => l.sort((a, b) => b.y - a.y || a.x - b.x).map(i => i.s).join(" ").replace(/\s+/g, " ").trim();
      const ent = [];   // filas con su posición vertical, para ordenarlas al final

      // Rótulos que ocupan toda una fila dentro del bloque (p. ej. "SI HAY C711"): texto grande con algún servicio por debajo
      const bandas = reg0.filter(i => grande(i) && (!an.length || an.some(a => a.y < i.y))).sort((a, b) => b.y - a.y || a.x - b.x);
      bandas.forEach(i => i.used = true);
      const lineas = [];
      bandas.forEach(i => { const g = lineas.find(l => Math.abs(l.y - i.y) < 1.5); if (g) g.s += " " + i.s; else lineas.push({ y: i.y, s: i.s }); });
      lineas.forEach(l => ent.push({ y: l.y, fila: [l.s] }));

      if (!an.length) {
        const texto = tx(reg.slice());
        if (texto) ent.push({ y: startY, fila: cols.map(c => c.t === "rec" ? texto : "") });
      } else {
        const pit = an.length > 1 ? med(an.slice(1).map((a, k) => an[k].y - a.y)) : 8.6 * sy;
        an.forEach((a, k) => {
          const top = k ? (an[k - 1].y + a.y) / 2 : a.y + pit / 2;
          const bot = k < an.length - 1 ? (a.y + an[k + 1].y) / 2 : a.y - pit / 2;
          const cel = ref.names.map(() => []), vc = [];
          reg.filter(i => i.y <= top && i.y > bot).forEach(i => {
            if (/^VUELTA COMPLETA/i.test(i.s)) { vc.push(i); return; }
            const cx = i.x + i.w / 2; let q = 0; while (q < ref.b.length && cx > ref.b[q]) q++;
            cel[q].push(i);
          });
          const T = cel.map(tx), g = k2 => ix(k2) >= 0 ? T[ix(k2)] : "";
          let un = g("UNIDAD"); if (un === "0") un = "";
          const ro = g("ROTA"); let rota = ro, nota = "", m = /^(\d+)\s+(.+)$/.exec(ro);
          if (m) { rota = m[1]; nota = m[2]; } else if (ro && !/^\d+$/.test(ro)) { rota = ""; nota = ro; }
          const rec = vc.length ? tx(vc) : [g("DESDE"), g("HASTA")].filter(Boolean).join(" → ");
          const fila = cols.map(c => c.t === "s" ? g("SERVICIO") : c.t === "u" ? un : c.t === "rec" ? rec
            : c.t === "rota" ? rota : c.t === "nota" ? nota : (T[c.k] === "0" ? "" : T[c.k]));
          if (fila.some(Boolean)) ent.push({ y: a.y, fila });
        });
      }
      ent.sort((a, b) => b.y - a.y);
      const codigo = TITULO.exec(t.s)[1];
      const interv = ban ? t.y < ban.y : /^[A-Z]+4\d{2}$/.test(codigo);   // sin banner: los turnos 4xx son de interventores
      out.push({ y: t.y, x: t.xs, grupo: interv ? "Conducción Interventores" : "Conductores",
        codigo, titulo: t.s.replace(/^INTERVENTOR\s+/i, ""), cols: cols.map(c => c.t === "x" ? bonito(c.n) : c.n), s: ent.map(e => e.fila) });
    });

    // Avisos generales de la hoja: texto grande que no es título, ni rótulo de un bloque, ni el de "Conducción interventores"
    let avisos = [...new Set(it.filter(i => grande(i) && !i.used).sort((a, b) => b.y - a.y || a.x - b.x).map(i => i.s))];
    avisos = avisos.filter(a => !avisos.some(o => o !== a && U(o).includes(U(a))));   // fragmentos cortados de otro aviso

    // Orden de lectura: por franjas horizontales (de arriba abajo) y de izquierda a derecha dentro de cada franja
    out.sort((a, b) => b.y - a.y);
    const orden = []; let banda = [], y0 = null;
    out.forEach(r => {
      if (y0 === null || y0 - r.y > 6 * sy) { orden.push(...banda.sort((a, b) => a.x - b.x)); banda = []; y0 = r.y; }
      banda.push(r);
    });
    orden.push(...banda.sort((a, b) => a.x - b.x));
    return { turnos: orden, avisos };
  }

  async function parsePdf(lib, data) {
    const pags = await leer(lib, data), res = [], avisos = [];
    pags.forEach(p => { const r = pagina(p); res.push(...r.turnos); r.avisos.forEach(a => { if (!avisos.includes(a)) avisos.push(a); }); });
    const lista = res.map(({ grupo, codigo, titulo, cols, s }) => ({ grupo, codigo, titulo, cols, s }));
    // Los avisos generales viajan como un turno especial del grupo "Avisos" (la app los muestra aparte)
    if (avisos.length) lista.unshift({ grupo: "Avisos", codigo: "AVISOS", titulo: "Avisos", cols: ["Aviso"], s: avisos.map(a => [a]) });
    return lista;
  }
  root.parsePdf = parsePdf;
  if (typeof module !== "undefined") module.exports = { parsePdf };
})(typeof window !== "undefined" ? window : globalThis);
