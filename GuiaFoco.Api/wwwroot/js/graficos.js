// GuiaFoco — gráficos em SVG puro (sem bibliotecas externas) e mapa da trilha.
(function (global) {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (v, casas = 0) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
  const dataCurta = (iso) => { const [, m, d] = iso.split("-"); return `${d}/${m}`; };
  const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const diaSemana = (iso) => DIAS[new Date(iso + "T12:00:00").getDay()];

  // ------------------------------------------------------------ tooltip
  function tip() { return document.getElementById("chartTip"); }
  function mostrarTip(ev, html) {
    const el = tip(); if (!el) return;
    el.innerHTML = html;
    el.classList.add("show");
    const pad = 14, w = el.offsetWidth, h = el.offsetHeight;
    let x = ev.clientX + pad, y = ev.clientY - h - pad;
    if (x + w > innerWidth - 8) x = ev.clientX - w - pad;
    if (y < 8) y = ev.clientY + pad;
    el.style.left = x + "px";
    el.style.top = y + "px";
  }
  function esconderTip() { const el = tip(); if (el) el.classList.remove("show"); }

  // ------------------------------------------------------------ base do gráfico
  let W = 640;
  const H = 230, M = { t: 14, r: 14, b: 30, l: 44 };
  // Largura real do contêiner: o texto fica sempre do mesmo tamanho (não "encolhe" junto com o SVG).
  const registrados = new Map();
  function medir(el, redesenhar) {
    registrados.set(el, redesenhar);
    W = Math.max(300, Math.round(el.clientWidth || 640));
  }
  let tResize = null;
  window.addEventListener("resize", () => {
    clearTimeout(tResize);
    tResize = setTimeout(() => registrados.forEach((fn, el) => {
      if (!el.isConnected) registrados.delete(el); else if (el.clientWidth) fn();
    }), 150);
  });

  function base(el, maxY, ticks, sufixo) {
    const iw = W - M.l - M.r, ih = H - M.t - M.b;
    const y = (v) => M.t + ih - (v / maxY) * ih;
    let g = "";
    ticks.forEach((t) => {
      g += `<line class="c-grid" x1="${M.l}" x2="${W - M.r}" y1="${y(t)}" y2="${y(t)}"/>`;
      g += `<text class="c-axis" x="${M.l - 8}" y="${y(t) + 4}" text-anchor="end">${fmt(t)}${sufixo}</text>`;
    });
    return { iw, ih, y, g };
  }

  function rotulosX(labels, x) {
    const cabem = Math.max(2, Math.floor((W - M.l - M.r) / 46));
    const passo = Math.max(1, Math.ceil(labels.length / cabem));
    return labels.map((l, i) =>
      (i % passo === 0 || i === labels.length - 1)
        ? `<text class="c-axis" x="${x(i)}" y="${H - 10}" text-anchor="middle">${dataCurta(l)}</text>` : ""
    ).join("");
  }

  function vazio(el, msg) {
    el.innerHTML = `<div class="chart-empty">${esc(msg || "Ainda não há dados neste período.")}</div>`;
  }

  /** Linha (uma série). Dias sem dado (null) ficam como intervalo na linha. */
  function linha(el, opts) {
    medir(el, () => linha(el, opts));
    const { labels, valores, max, sufixo = "", detalhe } = opts;
    if (!valores.some((v) => v != null)) return vazio(el);
    const maxY = max || Math.max(1, ...valores.filter((v) => v != null)) * 1.2;
    const ticks = [0, maxY / 4, maxY / 2, (3 * maxY) / 4, maxY].map((t) => Math.round(t * 10) / 10);
    const b = base(el, maxY, ticks, sufixo);
    const x = (i) => M.l + (labels.length === 1 ? b.iw / 2 : (i * b.iw) / (labels.length - 1));

    let d = "", aberto = false;
    valores.forEach((v, i) => {
      if (v == null) { aberto = false; return; }
      d += `${aberto ? "L" : "M"}${x(i).toFixed(1)},${b.y(v).toFixed(1)}`;
      aberto = true;
    });
    const pontos = valores.map((v, i) => v == null ? "" : `<circle class="c-dot" cx="${x(i)}" cy="${b.y(v)}" r="4"/>`).join("");
    const colW = b.iw / Math.max(1, labels.length - 1);
    const alvos = labels.map((l, i) => `<rect class="c-hit" data-i="${i}" x="${x(i) - colW / 2}" y="${M.t}" width="${colW}" height="${b.ih}"/>`).join("");

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de linha">${b.g}<path class="c-line" d="${d}"/>${pontos}
      <line class="c-cross" id="cross" x1="0" x2="0" y1="${M.t}" y2="${M.t + b.ih}" visibility="hidden"/>${rotulosX(labels, x)}${alvos}</svg>`;
    ligarHover(el, labels, (i, ev) => {
      const cross = el.querySelector(".c-cross");
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
      mostrarTip(ev, `<b>${diaSemana(labels[i])}, ${dataCurta(labels[i])}</b>${detalhe(i)}`);
    }, () => el.querySelector(".c-cross").setAttribute("visibility", "hidden"));
  }

  /** Barras (uma série) com linha de referência opcional (ex.: limite diário). */
  function barras(el, opts) {
    medir(el, () => barras(el, opts));
    const { labels, valores, referencia, rotuloReferencia, sufixo = "", detalhe } = opts;
    if (!valores.some((v) => v > 0)) return vazio(el);
    const maxY = Math.max(referencia || 0, ...valores) * 1.15 || 1;
    const passoTick = maxY > 200 ? 60 : maxY > 80 ? 30 : maxY > 20 ? 10 : 5;
    const ticks = []; for (let t = 0; t <= maxY; t += passoTick) ticks.push(t);
    const b = base(el, maxY, ticks, sufixo);
    const slot = b.iw / labels.length, bw = Math.max(4, Math.min(28, slot - 6));
    const x = (i) => M.l + slot * i + slot / 2;

    const rects = valores.map((v, i) => {
      if (!v) return "";
      const h = b.ih - (b.y(v) - M.t), top = b.y(v), r = Math.min(4, bw / 2, h);
      const x0 = x(i) - bw / 2;
      const cls = referencia && v > referencia ? "c-bar over" : "c-bar";
      return `<path class="${cls}" d="M${x0},${M.t + b.ih} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + bw - r} Q${x0 + bw},${top} ${x0 + bw},${top + r} V${M.t + b.ih} Z"/>`;
    }).join("");
    const ref = referencia
      ? `<line class="c-ref" x1="${M.l}" x2="${W - M.r}" y1="${b.y(referencia)}" y2="${b.y(referencia)}"/><text class="c-ref-label" x="${W - M.r}" y="${b.y(referencia) - 6}" text-anchor="end">${esc(rotuloReferencia || "")}</text>`
      : "";
    const alvos = labels.map((l, i) => `<rect class="c-hit" data-i="${i}" x="${M.l + slot * i}" y="${M.t}" width="${slot}" height="${b.ih}"/>`).join("");

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras">${b.g}${rects}${ref}${rotulosX(labels, x)}${alvos}</svg>`;
    ligarHover(el, labels, (i, ev) => mostrarTip(ev, `<b>${diaSemana(labels[i])}, ${dataCurta(labels[i])}</b>${detalhe(i)}`));
  }

  function ligarHover(el, labels, onMove, onLeave) {
    el.querySelectorAll(".c-hit").forEach((r) => {
      const i = Number(r.dataset.i);
      r.addEventListener("mousemove", (ev) => onMove(i, ev));
      r.addEventListener("mouseleave", () => { esconderTip(); if (onLeave) onLeave(); });
    });
  }

  // ------------------------------------------------------------ mapa da trilha (grafo)
  const POS = {
    VOG1: [70, 200], VOG2: [195, 200], CON1: [330, 100], CON2: [330, 300], SIL1: [480, 80], CON3: [480, 320],
    SIL2: [610, 205], PAL1: [690, 330], PAL2: [750, 115], PAL3: [835, 215]
  };

  const STATUS_TXT = {
    dominado: "Dominado ✓", atual: "Próxima habilidade", reforco: "Reforço (RN03)",
    praticando: "Praticando", disponivel: "Liberado", bloqueado: "Bloqueado 🔒"
  };

  function quebrar(t, max = 21) {
    const palavras = t.split(" "), linhas = [""];
    palavras.forEach((p) => {
      const atual = linhas[linhas.length - 1];
      if ((atual + " " + p).trim().length > max && atual) linhas.push(p); else linhas[linhas.length - 1] = (atual + " " + p).trim();
    });
    return linhas.slice(0, 2);
  }

  function mapa(svg, trilha, onClick) {
    const pos = {};
    trilha.nos.forEach((n, i) => { pos[n.codigo] = POS[n.codigo] || [80 + (i % 7) * 120, 80 + Math.floor(i / 7) * 150]; });
    const rota = trilha.rota.caminho;
    const naRota = (a, b) => { const i = rota.indexOf(a); return i >= 0 && rota[i + 1] === b; };
    const R = 29;

    let arestas = "";
    trilha.arestas.forEach((a) => {
      const [x1, y1] = pos[a.origem], [x2, y2] = pos[a.destino];
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      const ux = dx / len, uy = dy / len;
      const sx = x1 + ux * R, sy = y1 + uy * R, ex = x2 - ux * (R + 6), ey = y2 - uy * (R + 6);
      const curva = len > 220 ? 0.18 : 0.06;
      const cx = (sx + ex) / 2 - uy * len * curva, cy = (sy + ey) / 2 + ux * len * curva;
      const r = naRota(a.origem, a.destino);
      arestas += `<path class="m-edge${r ? " rota" : ""}" d="M${sx},${sy} Q${cx},${cy} ${ex},${ey}" marker-end="url(#${r ? "setaRota" : "seta"})"/>`;
      arestas += `<text class="m-cost${r ? " rota" : ""}" x="${(sx + 2 * cx + ex) / 4}" y="${(sy + 2 * cy + ey) / 4 - 5}" text-anchor="middle">${fmt(a.custo, 1)}</text>`;
    });

    let nos = "";
    trilha.nos.forEach((n) => {
      const [x, y] = pos[n.codigo];
      const linhas = quebrar(n.titulo);
      const anel = n.status === "atual" || n.status === "reforco" ? `<circle class="m-pulse ${n.status}" cx="${x}" cy="${y}" r="${R + 6}"/>` : "";
      nos += `<g class="m-node ${n.status}${n.liberado ? " clicavel" : ""}" data-no="${n.codigo}" tabindex="${n.liberado ? 0 : -1}" role="button" aria-label="${esc(n.titulo)}: ${STATUS_TXT[n.status] || n.status}">
        ${anel}<circle cx="${x}" cy="${y}" r="${R}"/>
        <text class="m-emoji" x="${x}" y="${y + 7}" text-anchor="middle">${n.status === "bloqueado" ? "🔒" : esc(n.emoji)}</text>
        ${n.status === "dominado" ? `<circle class="m-check" cx="${x + 21}" cy="${y - 21}" r="9"/><text class="m-check-t" x="${x + 21}" y="${y - 17}" text-anchor="middle">✓</text>` : ""}
        <text class="m-code" x="${x}" y="${y + R + 15}" text-anchor="middle">${esc(n.codigo)}</text>
        ${linhas.map((l, i) => `<text class="m-label" x="${x}" y="${y + R + 29 + i * 13}" text-anchor="middle">${esc(l)}</text>`).join("")}
      </g>`;
    });

    svg.innerHTML = `<defs>
        <marker id="seta" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="m-arrow" d="M0,0 L10,5 L0,10 z"/></marker>
        <marker id="setaRota" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="m-arrow rota" d="M0,0 L10,5 L0,10 z"/></marker>
      </defs>
      <text class="m-etapa" x="130" y="22" text-anchor="middle">VOGAIS</text>
      <text class="m-etapa" x="405" y="22" text-anchor="middle">CONSOANTES · SÍLABAS</text>
      <text class="m-etapa" x="770" y="22" text-anchor="middle">PALAVRAS</text>
      ${arestas}${nos}`;

    svg.querySelectorAll(".m-node").forEach((g) => {
      const n = trilha.nos.find((x) => x.codigo === g.dataset.no);
      const detalhe = `<b>${esc(n.emoji)} ${esc(n.titulo)}</b><span>${STATUS_TXT[n.status] || n.status}</span>` +
        `<span>${n.respostas} respostas · ${n.taxaRecente}% de acertos recentes</span><span>Dificuldade ${n.dificuldade}/5 · ${n.perguntas} perguntas</span>` +
        (n.liberado ? `<em>Clique para praticar</em>` : `<em>Complete um pré-requisito para liberar</em>`);
      g.addEventListener("mousemove", (ev) => mostrarTip(ev, detalhe));
      g.addEventListener("mouseleave", esconderTip);
      if (n.liberado && onClick) {
        g.addEventListener("click", () => { esconderTip(); onClick(n); });
        g.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onClick(n); } });
      }
    });
  }

  function matriz(table, trilha) {
    const cods = trilha.matriz.codigos;
    const rota = trilha.rota.caminho;
    const naRota = (a, b) => { const i = rota.indexOf(a); return i >= 0 && rota[i + 1] === b; };
    table.innerHTML = `<thead><tr><th></th>${cods.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>` +
      trilha.matriz.valores.map((linha, i) => `<tr><th>${cods[i]}</th>${linha.map((v, j) =>
        v == null ? `<td class="vazio">·</td>` : `<td class="${naRota(cods[i], cods[j]) ? "rota" : "tem"}">${fmt(v, 1)}</td>`).join("")}</tr>`).join("") +
      `</tbody>`;
  }

  global.GFGraficos = { linha, barras, mapa, matriz, esconderTip, dataCurta, diaSemana };
})(window);
