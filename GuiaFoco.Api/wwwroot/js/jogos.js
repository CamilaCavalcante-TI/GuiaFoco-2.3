// GuiaFoco — jogos de Memória e Atenção (funcionam no navegador; o resultado é salvo na API).
(function (global) {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const embaralhar = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  let timer = null;
  function pararTimer() { if (timer) { clearInterval(timer); timer = null; } }

  // ================================================================ MEMÓRIA
  // Pares: letra ↔ figura cuja palavra começa com essa letra.
  const FIGURAS = [
    ["A", "🐝", "ABELHA"], ["B", "⚽", "BOLA"], ["C", "🏠", "CASA"], ["D", "🎲", "DADO"], ["E", "🐘", "ELEFANTE"],
    ["F", "🌸", "FLOR"], ["G", "🐱", "GATO"], ["L", "🌙", "LUA"], ["M", "🐵", "MACACO"], ["O", "🥚", "OVO"],
    ["P", "🦆", "PATO"], ["S", "🐸", "SAPO"], ["U", "🍇", "UVA"], ["V", "🐮", "VACA"]
  ];

  function iniciarMemoria({ pares = 6, onFim }) {
    pararTimer();
    const escolhidos = embaralhar(FIGURAS).slice(0, pares);
    const cartas = embaralhar(escolhidos.flatMap(([letra, emoji, palavra]) => [
      { par: letra, tipo: "letra", html: `<span class="mem-letra">${letra}</span>`, rotulo: `Letra ${letra}` },
      { par: letra, tipo: "figura", html: `<span class="mem-emoji">${emoji}</span><small>${palavra}</small>`, rotulo: palavra }
    ]));

    const grid = $("#memoryGrid");
    grid.innerHTML = cartas.map((c, i) =>
      `<button type="button" class="mem-card" data-i="${i}" aria-label="Carta virada"><span class="mem-front">?</span><span class="mem-back">${c.html}</span></button>`
    ).join("");
    $("#memoryResult").classList.add("hidden");
    $("#memoryAgain").classList.add("hidden");

    let abertas = [], achados = 0, tentativas = 0, erros = 0, bloqueado = false;
    const inicio = Date.now();
    const atualizar = () => {
      $("#memPares").textContent = `${achados}/${pares}`;
      $("#memTentativas").textContent = tentativas;
      $("#memTempo").textContent = `${Math.round((Date.now() - inicio) / 1000)}s`;
    };
    atualizar();
    timer = setInterval(atualizar, 1000);

    grid.onclick = (ev) => {
      const btn = ev.target.closest(".mem-card");
      if (!btn || bloqueado || btn.classList.contains("virada")) return;
      const c = cartas[Number(btn.dataset.i)];
      btn.classList.add("virada");
      btn.setAttribute("aria-label", c.rotulo);
      abertas.push({ btn, c });
      if (abertas.length < 2) return;

      tentativas++;
      const [a, b] = abertas;
      abertas = [];
      if (a.c.par === b.c.par && a.c.tipo !== b.c.tipo) {
        achados++;
        a.btn.classList.add("par"); b.btn.classList.add("par");
        if (achados === pares) {
          pararTimer();
          atualizar();
          onFim({ tipo: "Memoria", acertos: pares, erros, duracaoMs: Date.now() - inicio, tentativas });
        }
      } else {
        erros++;
        bloqueado = true;
        a.btn.classList.add("nao"); b.btn.classList.add("nao");
        setTimeout(() => {
          [a, b].forEach((x) => { x.btn.classList.remove("virada", "nao"); x.btn.setAttribute("aria-label", "Carta virada"); });
          bloqueado = false;
        }, 900);
      }
      atualizar();
    };
  }

  // ================================================================ ATENÇÃO
  // Grade com letras parecidas (b, d, p, q). A criança encontra todas as letras pedidas.
  const PARECIDAS = ["b", "d", "p", "q"];

  function iniciarAtencao({ segundos = 40, tamanho = 30, onFim }) {
    $("#attentionGrid").style.gridTemplateColumns = `repeat(${tamanho <= 20 ? 5 : 6}, 1fr)`;
    pararTimer();
    const alvo = PARECIDAS[Math.floor(Math.random() * PARECIDAS.length)];
    const qtdAlvo = Math.round(tamanho / 4) + Math.floor(Math.random() * 3);
    const outras = PARECIDAS.filter((l) => l !== alvo);
    const letras = embaralhar([
      ...Array(qtdAlvo).fill(alvo),
      ...Array.from({ length: tamanho - qtdAlvo }, () => outras[Math.floor(Math.random() * outras.length)])
    ]);

    $("#attAlvo").textContent = alvo;
    const grid = $("#attentionGrid");
    grid.innerHTML = letras.map((l, i) => `<button type="button" class="att-cell" data-i="${i}" aria-label="letra ${l}">${l}</button>`).join("");
    $("#attentionResult").classList.add("hidden");
    $("#attentionAgain").classList.add("hidden");

    let achou = 0, erros = 0, fim = false;
    const inicio = Date.now();
    const atualizar = () => {
      const resta = Math.max(0, segundos - Math.floor((Date.now() - inicio) / 1000));
      $("#attAchou").textContent = `${achou}/${qtdAlvo}`;
      $("#attErros").textContent = erros;
      $("#attTempo").textContent = `${resta}s`;
      if (resta === 0) terminar();
    };
    const terminar = () => {
      if (fim) return;
      fim = true;
      pararTimer();
      grid.querySelectorAll(".att-cell").forEach((b) => {
        b.disabled = true;
        if (letras[Number(b.dataset.i)] === alvo && !b.classList.contains("ok")) b.classList.add("faltou");
      });
      onFim({ tipo: "Atencao", acertos: achou, erros, duracaoMs: Date.now() - inicio, total: qtdAlvo, alvo });
    };
    atualizar();
    timer = setInterval(atualizar, 250);

    grid.onclick = (ev) => {
      const btn = ev.target.closest(".att-cell");
      if (!btn || fim || btn.classList.contains("ok")) return;
      if (letras[Number(btn.dataset.i)] === alvo) {
        btn.classList.add("ok");
        achou++;
        if (achou === qtdAlvo) { atualizar(); terminar(); return; }
      } else {
        erros++;
        btn.classList.add("errou");
        setTimeout(() => btn.classList.remove("errou"), 500);
      }
      atualizar();
    };
  }

  global.GFJogos = { iniciarMemoria, iniciarAtencao, parar: pararTimer };
})(window);
