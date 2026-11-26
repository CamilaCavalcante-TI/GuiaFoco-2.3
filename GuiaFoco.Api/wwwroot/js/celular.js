// GuiaFoco — demonstração no celular.
// Simula o celular da criança: apps de diversão (fictícios) + o GuiaFoco contando o tempo
// em segundo plano. Quando o tempo acaba, o mascote cobre a tela e só libera depois de um
// microdesafio escolhido pela IA (A*). Respostas, sessões e intervenções vão para a API.

"use strict";

const API = window.GuiaFocoAPI;
// Prefixo próprio: o celular tem login/criança separados do painel aberto no computador.
API.configure({ baseUrl: window.GUIAFOCO_API_URL || "http://localhost:5080", storagePrefix: "guiafoco.cel." });

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const escapeHtml = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lerAjuste = (k, padrao) => { try { return localStorage.getItem("guiafoco.cel.opt." + k) ?? padrao; } catch { return padrao; } };
const salvarAjuste = (k, v) => { try { localStorage.setItem("guiafoco.cel.opt." + k, v); } catch { /* ignora */ } };

const DIVERSAO = ["videos", "baloes"];       // apps que contam como tempo de tela
const TELAS = { videos: "#appVideos", baloes: "#appBaloes", kids: "#appKids", ajustes: "#appAjustes", memoria: "#appMemoria", atencao: "#appAtencao" };

const st = {
  crianca: null,
  criancas: [],
  app: null,              // app aberto (null = tela inicial)
  pilha: [],              // para o botão "voltar"
  restante: 30,           // segundos até o próximo desafio
  bloqueado: false,
  avisou10: false,
  perfil: null
};

// ================================================================ utilidades de tela

function mostrar(id) {
  $$(".tela-app").forEach((t) => t.classList.toggle("ativa", "#" + t.id === id));
  $("#tela").classList.toggle("tema-escuro", id === "#appVideos");
  $("#tela").classList.toggle("tema-roxo", id === "#scrInicio");
}

let toastTimer;
function toast(msg) {
  const t = $("#toastCel");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), 2600);
}

let notifTimer;
function notificar(msg) {
  $("#notificacaoTexto").textContent = msg;
  const n = $("#notificacao");
  n.classList.remove("hidden");
  clearTimeout(notifTimer);
  notifTimer = setTimeout(() => n.classList.add("hidden"), 3500);
}

function relogio() {
  const d = new Date();
  const hm = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  $("#relogio").textContent = hm;
  $("#horaGrande").textContent = hm;
  const data = d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("#dataGrande").textContent = data.charAt(0).toUpperCase() + data.slice(1);
}
setInterval(relogio, 10000);
relogio();

function mensagemErro(e) {
  if (e && e.status === 0) return "Sem conexão com o servidor.";
  return (e && e.message) || "Algo deu errado.";
}

// ================================================================ áudio

const temVoz = "speechSynthesis" in window;
let vozPt = null;
function escolherVoz() {
  if (!temVoz) return;
  const vozes = speechSynthesis.getVoices();
  vozPt = vozes.find((v) => /pt[-_]BR/i.test(v.lang)) || vozes.find((v) => /^pt/i.test(v.lang)) || null;
}
if (temVoz) { escolherVoz(); speechSynthesis.onvoiceschanged = escolherVoz; }
function textoParaVoz(t) {
  return String(t)
    .replace(/[^\p{L}\p{N}\s?!.,:+_-]/gu, " ")
    .replace(/\s_\s/g, "... ")
    .replace(/\s\+\s/g, " mais ")
    .replace(/(?<!\p{L})([A-ZÁÂÃÉÊÍÓÔÕÚÇ]{2,})(?!\p{L})/gu, (w) => w.toLowerCase())
    .replace(/\s+/g, " ").trim();
}
function falar(texto) {
  if (!temVoz || !texto) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(textoParaVoz(texto));
  u.lang = "pt-BR";
  if (vozPt) u.voice = vozPt;
  u.rate = 0.9;
  speechSynthesis.speak(u);
}
const audioAuto = () => !!(st.perfil && st.perfil.audioAutomatico);

function festa(alvo, n = 10) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !alvo) return;
  const r = alvo.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const el = document.createElement("span");
    el.className = "confete";
    el.textContent = ["⭐", "✨", "🎉", "🌟"][i % 4];
    const ang = (Math.PI * 2 * i) / n, dist = 50 + Math.random() * 50;
    el.style.left = r.left + r.width / 2 + "px";
    el.style.top = r.top + r.height / 2 + "px";
    el.style.setProperty("--dx", Math.cos(ang) * dist + "px");
    el.style.setProperty("--dy", Math.sin(ang) * dist - 30 + "px");
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }
}

// ================================================================ entrar e escolher criança

async function entrarCom(promessa) {
  $("#erroEntrar").textContent = "";
  try {
    const auth = await promessa;
    st.criancas = auth.criancas && auth.criancas.length ? auth.criancas : [auth.crianca];
    mostrarQuem();
  } catch (e) {
    $("#erroEntrar").textContent = mensagemErro(e);
  }
}

$("#entrarDemo").addEventListener("click", () => entrarCom(API.demo()));
$("#formEntrar").addEventListener("submit", (e) => {
  e.preventDefault();
  entrarCom(API.login($("#email").value.trim(), $("#senha").value));
});

const AVATAR = (c) => (c.idade <= 5 ? "🧒" : c.idade <= 7 ? "👧" : "🧑");

function mostrarQuem() {
  $("#listaCriancas").innerHTML = st.criancas.map((c) =>
    `<button type="button" data-id="${c.id}"><span>${AVATAR(c)}</span><div>${escapeHtml(c.nome)}<small>${c.idade} anos · ⭐ ${c.pontos} pontos</small></div></button>`
  ).join("");
  st.app = null;
  mostrar("#scrQuem");
}

$("#listaCriancas").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-id]");
  if (b) escolherCrianca(Number(b.dataset.id));
});

async function escolherCrianca(id) {
  st.crianca = st.criancas.find((c) => c.id === id);
  API.selecionarCrianca(id);
  try { await API.iniciarSessao(id); } catch (e) { /* segue sem sessão */ }
  try { st.perfil = (await API.trilha()).perfil; } catch (e) { st.perfil = null; }
  reiniciarContagem();
  atualizarNomes();
  irInicio();
  notificar(`Celular de ${st.crianca.nome} protegido. O GuiaFoco está ativo 🛡️`);
}

function atualizarNomes() {
  const c = st.crianca;
  if (!c) return;
  $("#inicioOla").textContent = `Oi, ${c.nome}! 👋`;
  $("#kidsOla").textContent = `Oi, ${c.nome}!`;
  $("#kidsPontos").textContent = `⭐ ${c.pontos} pontos`;
  $("#ajustesCrianca").textContent = `Criança: ${c.nome} (${c.idade} anos)` +
    (st.perfil ? ` · ${st.perfil.opcoes} alternativas · ${st.perfil.audioAutomatico ? "áudio automático" : "áudio no botão"}` : "");
}

// ================================================================ navegação entre apps

function irInicio() {
  pararAppAtual();
  st.app = null;
  st.pilha = [];
  mostrar("#scrInicio");
}

function abrirApp(nome) {
  if (!st.crianca) return;
  pararAppAtual();
  if (st.app) st.pilha.push(st.app);
  st.app = nome;
  mostrar(TELAS[nome]);
  if (nome === "videos") tocarVideo(true);
  if (nome === "baloes") iniciarBaloes();
  if (nome === "kids") atualizarKids();
  if (nome === "memoria") jogarMemoria();
  if (nome === "atencao") jogarAtencao();
  atualizarEscudo();
}

function pararAppAtual() {
  if (st.app === "videos") tocarVideo(false);
  if (st.app === "baloes") pararBaloes();
  if (st.app === "memoria" || st.app === "atencao") GFJogos.parar();
}

$$(".app-icone").forEach((b) => b.addEventListener("click", () => abrirApp(b.dataset.app)));

function bloqueadoAviso() {
  toast("Termine o desafio para voltar 😉");
  falarSe("Termine o desafio para voltar.");
}
function falarSe(t) { if (audioAuto()) falar(t); }

$("#navInicio").addEventListener("click", () => {
  if (st.bloqueado) return bloqueadoAviso();
  if (st.crianca) irInicio();
});
$("#navVoltar").addEventListener("click", () => {
  if (st.bloqueado) return bloqueadoAviso();
  if (!st.crianca) return;
  if (!st.app) return;
  const anterior = st.pilha.pop();
  pararAppAtual();
  if (anterior) { st.app = null; abrirApp(anterior); st.pilha.pop(); }
  else irInicio();
});
$("#navRecentes").addEventListener("click", () => {
  if (st.bloqueado) return bloqueadoAviso();
  toast("Apps recentes: " + (st.app ? "1 aberto" : "nenhum"));
});

// ================================================================ app fictício: Vídeos Kids

let videoTocando = false, videoPos = 0, videoTimer = null;
function tocarVideo(tocar) {
  videoTocando = tocar && !st.bloqueado;
  $("#video").classList.toggle("pausado", !videoTocando);
  $("#playVideo").textContent = videoTocando ? "⏸" : "▶";
  clearInterval(videoTimer);
  if (videoTocando) videoTimer = setInterval(() => {
    videoPos = (videoPos + 0.25) % 100;
    $("#videoBarra").style.width = videoPos + "%";
  }, 250);
}
$("#playVideo").addEventListener("click", () => tocarVideo(!videoTocando));

// ================================================================ app fictício: Balões

let baloesTimer = null, baloesPontos = 0;
const CORES = ["#E24B4A", "#378ADD", "#EF9F27", "#1D9E75", "#D4537E", "#3A9A7A"];
function iniciarBaloes() {
  $("#ceu").classList.remove("pausado");
  clearInterval(baloesTimer);
  baloesTimer = setInterval(() => {
    const ceu = $("#ceu");
    if (ceu.querySelectorAll(".balao").length > 9) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "balao";
    b.setAttribute("aria-label", "balão");
    b.style.left = Math.round(Math.random() * 80) + "%";
    b.style.background = CORES[Math.floor(Math.random() * CORES.length)];
    b.style.animationDuration = (5 + Math.random() * 4).toFixed(1) + "s";
    b.addEventListener("animationend", (ev) => { if (ev.animationName === "subir" || ev.animationName === "estourar") b.remove(); });
    ceu.appendChild(b);
  }, 650);
}
function pararBaloes() {
  clearInterval(baloesTimer);
  $("#ceu").classList.add("pausado");
}
$("#ceu").addEventListener("pointerdown", (e) => {
  const b = e.target.closest(".balao");
  if (!b || b.classList.contains("estourou") || st.bloqueado) return;
  b.classList.add("estourou");
  baloesPontos++;
  $("#baloesPontos").textContent = baloesPontos;
  $(".ceu-dica") && $(".ceu-dica").remove();
});

// ================================================================ contagem de tempo (o "serviço em segundo plano")

function intervaloSeg() {
  const v = lerAjuste("intervalo", "30");
  if (v === "crianca") {
    const min = st.crianca && st.crianca.configuracao ? st.crianca.configuracao.intervirAposMin : 20;
    return Math.max(1, min) * 60;
  }
  return Number(v) || 30;
}
const bonusSeg = () => Number(lerAjuste("bonus", "30")) || 30;

function reiniciarContagem(seg) {
  st.restante = seg ?? intervaloSeg();
  st.avisou10 = false;
  atualizarEscudo();
}

function fmt(seg) {
  const m = Math.floor(seg / 60), s = seg % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function atualizarEscudo() {
  const mostrarCron = lerAjuste("cronometro", "1") === "1";
  const esc = $("#escudo");
  esc.classList.toggle("hidden", !st.crianca || !mostrarCron);
  $("#escudoTempo").textContent = fmt(Math.max(0, st.restante));
  esc.classList.toggle("alerta", st.restante <= 10 && DIVERSAO.includes(st.app));
}

setInterval(() => {
  if (!st.crianca || st.bloqueado || !DIVERSAO.includes(st.app) || document.hidden) return;
  st.restante--;
  if (st.restante === 10 && !st.avisou10) {
    st.avisou10 = true;
    notificar("Faltam 10 segundos para um desafio! 🦉");
  }
  atualizarEscudo();
  if (st.restante <= 0) bloquear();
}, 1000);

// ================================================================ bloqueio

async function bloquear() {
  st.bloqueado = true;
  pararAppAtual();
  if (temVoz) speechSynthesis.cancel();
  $("#notificacao").classList.add("hidden");
  const blq = $("#bloqueio");
  ["#blqIntro", "#blqDesafio", "#blqDescanso"].forEach((s) => $(s).classList.add("hidden"));
  blq.classList.remove("hidden");

  // Pergunta à API se o limite do dia ou o horário permitido já acabou.
  let uso = null;
  try { uso = await API.usoHoje(); } catch (e) { /* sem rede: segue com o desafio */ }
  const sessao = (uso && uso.sessaoAbertaId) || API.sessaoId();
  if (sessao) API.registrarIntervencao(sessao).catch(() => {});

  const simulado = lerAjuste("limite", "0") === "1";
  const foraHorario = lerAjuste("horario", "0") === "1" && uso && !uso.dentroDoHorario;
  const limite = simulado || foraHorario || (uso && uso.limiteExcedido);
  if (limite) {
    const motivo = foraHorario && !simulado
      ? "Agora não é o horário combinado para usar o celular."
      : `O tempo de tela de hoje acabou${uso ? ` (${uso.usadoMin} de ${uso.limiteMin} min)` : ""}.`;
    $("#descansoTexto").textContent = motivo + " Que tal brincar longe da tela?";
    $("#blqDescanso").classList.remove("hidden");
    falarSe("Hora de descansar os olhinhos! " + motivo);
    return;
  }

  $("#blqTexto").textContent = `Você usou o celular por ${fmt(intervaloSeg())}. Responda e ganhe mais tempo ⭐`;
  $("#blqIntro").classList.remove("hidden");
  falarSe("Hora de um desafio! Responda e ganhe mais tempo.");
}

function desbloquear(bonus) {
  st.bloqueado = false;
  $("#bloqueio").classList.add("hidden");
  reiniciarContagem(bonus);
  // volta exatamente para o app em que a criança estava
  if (st.app === "videos") tocarVideo(true);
  if (st.app === "baloes") iniciarBaloes();
}

$("#blqComecar").addEventListener("click", () => {
  $("#blqIntro").classList.add("hidden");
  const box = $("#blqDesafio");
  box.classList.remove("hidden");
  rodarDesafio(box, {
    quantidade: 3,
    interrupcao: true,
    aoTerminar: (estrelas) => {
      const ganho = bonusSeg();
      box.innerHTML = `<div class="blq-etapa">
          <img class="lumi grande" src="img/mascote.png" alt="" />
          <div class="estrelas">${"⭐".repeat(estrelas)}<span class="apagada">${"⭐".repeat(3 - estrelas)}</span></div>
          <h2>Muito bem!</h2>
          <div class="ganhou">⏱️ +${fmt(ganho)} de tempo liberado</div>
          <button class="btn-grande roxo" id="blqVoltar" type="button">Voltar para ${st.app === "baloes" ? "Balões" : "Vídeos Kids"}</button>
        </div>`;
      festa(box.querySelector(".estrelas"), estrelas * 6);
      falarSe(estrelas === 3 ? "Parabéns! Três estrelas! Você ganhou mais tempo." : "Muito bem! Você ganhou mais tempo.");
      box.querySelector("#blqVoltar").addEventListener("click", () => desbloquear(ganho));
    }
  });
});

$("#formLiberar").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#erroLiberar").textContent = "";
  const resp = API.responsavel();
  try {
    // Confere a senha direto no login da API, sem trocar o acesso que o celular já tem.
    const r = await fetch((window.GUIAFOCO_API_URL || "").replace(/\/$/, "") + "/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: resp ? resp.email : "", senha: $("#senhaLiberar").value })
    });
    if (!r.ok) throw Object.assign(new Error("Senha incorreta."), { status: r.status });
    $("#senhaLiberar").value = "";
    salvarAjuste("limite", "0");
    $("#optLimite").checked = false;
    st.bloqueado = false;
    $("#bloqueio").classList.add("hidden");
    reiniciarContagem();
    irInicio();
    toast("Celular liberado pelo responsável ✅");
  } catch (err) {
    $("#erroLiberar").textContent = err && err.status ? "Senha incorreta." : "Sem conexão com o servidor.";
  }
});

// ================================================================ microdesafio (usa a trilha adaptativa da API)

const DICAS = {
  SomInicial: "Fale a palavra bem devagar e escute o primeiro som.",
  LetraInicial: "Qual é o primeiro som da palavra?",
  Silaba: "Bata palmas para cada pedacinho da palavra.",
  JuntarSilabas: "Leia uma sílaba de cada vez e depois junte.",
  Completar: "Fale o nome da figura devagar.",
  PalavraInicial: "Olhe a primeira letra de cada palavra."
};

function formatarEnunciado(txt) {
  let emoji = "";
  const m = txt.match(/^(\S+)\s(.*)$/);
  if (m && !/\p{L}/u.test(m[1])) { emoji = m[1]; txt = m[2]; }
  const html = escapeHtml(txt)
    .replace(/letra (\S)\?$/, "letra <strong class=\"palavra\">$1</strong>?")
    .replace(/([A-ZÁÂÃÉÊÍÓÔÕÚÇ](?:[A-ZÁÂÃÉÊÍÓÔÕÚÇ _+]*[A-ZÁÂÃÉÊÍÓÔÕÚÇ_]))(\?|$)/u, "<strong class=\"palavra\">$1</strong>$2");
  return { emoji, html };
}

/**
 * Mostra uma rodada de perguntas dentro de "box".
 * interrupcao = true quando veio do bloqueio (rodada curta; no teste de nivelamento só usa 3 perguntas).
 */
async function rodarDesafio(box, { quantidade, interrupcao, aoTerminar }) {
  box.innerHTML = `<div class="blq-etapa"><img class="lumi media" src="img/mascote.png" alt="" /><p>Escolhendo o desafio certo para você…</p></div>`;
  let atv;
  try {
    if (!API.sessaoId()) await API.iniciarSessao(st.crianca.id);
    atv = await API.atividade({ quantidade });
  } catch (e) {
    box.innerHTML = `<div class="blq-etapa"><img class="lumi grande" src="img/mascote.png" alt="" /><h2>Ops!</h2><p>${escapeHtml(mensagemErro(e))}</p><button class="btn-grande roxo" type="button" id="dsfTentar">Tentar de novo</button></div>`;
    box.querySelector("#dsfTentar").addEventListener("click", () => rodarDesafio(box, { quantidade, interrupcao, aoTerminar }));
    return;
  }
  st.perfil = atv.perfil || st.perfil;
  const nivelamento = atv.modo === "nivelamento";
  let perguntas = atv.perguntas;
  if (nivelamento && interrupcao) perguntas = perguntas.slice(0, 3);

  const estado = perguntas.map(() => null);
  let i = 0, acertosPrimeira = 0, primeira = true, inicio = 0, recarregar = false;

  const desenhar = () => {
    const p = perguntas[i];
    const { emoji, html } = formatarEnunciado(p.enunciado);
    const curtas = p.opcoes.every((o) => o.texto.length <= 3);
    const tag = nivelamento ? "🧭 Descobrindo o nível" : `${atv.no.emoji} ${escapeHtml(atv.no.titulo)}`;
    box.innerHTML = `<div class="desafio">
        <div class="desafio-topo"><span>${tag}</span><span class="pontinhos">${estado.map((r, k) =>
          `<i class="${r === true ? "ok" : r === false ? "ret" : ""}${k === i ? " ag" : ""}"></i>`).join("")}</span></div>
        <div class="pergunta">${emoji ? `<span class="q-emoji">${emoji}</span>` : ""}<h3>${html}</h3>
          ${temVoz ? '<button class="ouvir" type="button" data-ouvir>🔊 Ouvir</button>' : ""}</div>
        <div class="opcoes${curtas ? " letras" : ""}${p.opcoes.length === 3 ? " tres" : ""}">
          ${p.opcoes.map((o) => `<button type="button" data-opcao="${o.id}">${o.emoji ? escapeHtml(o.emoji) + " " : ""}${escapeHtml(o.texto)}</button>`).join("")}
        </div>
        <div class="fala" data-fala><img src="img/mascote.png" alt="" /><span>${nivelamento ? "Vamos ver o que você já sabe!" : "Escolha a resposta certa!"}</span></div>
      </div>`;
    primeira = true;
    inicio = performance.now();
    box.querySelector("[data-ouvir]") && box.querySelector("[data-ouvir]").addEventListener("click", () => falar(p.enunciado));
    if (audioAuto()) setTimeout(() => falar(p.enunciado), 300);
  };

  const fala = (img, texto, cls) => {
    const f = box.querySelector("[data-fala]");
    f.className = "fala " + (cls || "");
    f.innerHTML = `<img src="img/mascote.png" alt="" /><span>${texto}</span>`;
  };

  box.onclick = async (ev) => {
    const btn = ev.target.closest("button[data-opcao]");
    if (!btn || btn.disabled) return;
    const p = perguntas[i];
    const botoes = [...box.querySelectorAll("button[data-opcao]")];
    botoes.forEach((b) => (b.disabled = true));
    let r;
    try {
      r = await API.responder({ perguntaId: p.id, opcaoId: Number(btn.dataset.opcao), tempoRespostaMs: performance.now() - inicio });
    } catch (e) {
      botoes.forEach((b) => (b.disabled = false));
      toast(mensagemErro(e));
      return;
    }
    st.crianca.pontos = r.pontosTotal;
    if (r.evento && !nivelamento) recarregar = true;

    if (r.acertou) {
      if (primeira) acertosPrimeira++;
      if (estado[i] === null) estado[i] = true;
      btn.classList.add("certa");
      festa(btn);
      const msg = r.evento === "dominou" && !nivelamento
        ? `🏆 Você dominou ${escapeHtml(r.noTitulo)}! +${r.pontosGanhos} pontos`
        : `Muito bem! +${r.pontosGanhos} pontos ⭐`;
      fala("lumi-feliz", msg, "ok");
      falarSe(r.evento === "dominou" ? `Parabéns! Você dominou ${r.noTitulo}!` : "Muito bem!");
      setTimeout(proxima, 1300);
    } else {
      primeira = false;
      estado[i] = false;
      btn.classList.add("errada");
      const letra = (p.enunciado.match(/letra (\S)\?$/) || [])[1];
      const dica = p.tipo === "PalavraInicial" && letra ? `Procure a letra ${letra}.` : (DICAS[p.tipo] || "");
      fala("lumi-forca", `Quase! Tente de novo. ${escapeHtml(dica)}`, "dica");
      falarSe("Quase! Tente de novo. " + dica);
      const restantes = botoes.filter((b) => !b.classList.contains("errada") && !b.classList.contains("descartada"));
      if (restantes.length > 2) {
        const pode = restantes.filter((b) => Number(b.dataset.opcao) !== r.opcaoCorretaId);
        const alvo = pode[Math.floor(Math.random() * pode.length)];
        if (alvo) alvo.classList.add("descartada");
      }
      botoes.forEach((b) => { if (!b.classList.contains("errada") && !b.classList.contains("descartada")) b.disabled = false; });
    }
  };

  const proxima = async () => {
    if (i < perguntas.length - 1 && !(recarregar && !interrupcao)) { i++; desenhar(); return; }
    box.onclick = null;
    // Teste de nivelamento completo (só no app GuiaFoco): grava o resultado.
    if (nivelamento && !interrupcao) {
      try {
        const res = await API.concluirNivelamento();
        const prox = res.trilha.nos.find((n) => n.codigo === res.trilha.atividade);
        toast(res.titulosPulados.length ? `Você já sabe ${res.titulosPulados.length} etapa(s)! Começando por ${prox.titulo}` : `Começando por ${prox.titulo}`);
      } catch (e) { /* ignora */ }
    }
    const taxa = acertosPrimeira / perguntas.length;
    aoTerminar(taxa >= 0.8 ? 3 : taxa >= 0.5 ? 2 : 1, { recarregar });
  };

  desenhar();
}

// ================================================================ app GuiaFoco (modo criança)

async function atualizarKids() {
  atualizarNomes();
  try {
    const t = await API.trilha();
    st.perfil = t.perfil;
    const n = t.nos.find((x) => x.codigo === t.atividade);
    $("#kidsEtapa").textContent = t.modo === "nivelamento" ? "🧭 Primeiro: descobrir o seu nível" : `${n.emoji} ${n.titulo}`;
  } catch (e) { /* ignora */ }
}

$$(".kids-btn").forEach((b) => b.addEventListener("click", () => {
  const k = b.dataset.kids;
  if (k === "memoria") return abrirApp("memoria");
  if (k === "atencao") return abrirApp("atencao");
  // "Ler": usa a mesma camada do desafio, mas sem bloqueio (a criança escolheu aprender).
  const blq = $("#bloqueio");
  ["#blqIntro", "#blqDescanso"].forEach((s) => $(s).classList.add("hidden"));
  const box = $("#blqDesafio");
  box.classList.remove("hidden");
  blq.classList.remove("hidden");
  const fechar = () => { blq.classList.add("hidden"); atualizarKids(); };
  rodarDesafio(box, {
    interrupcao: false,
    aoTerminar: (estrelas) => {
      box.innerHTML = `<div class="blq-etapa">
          <img class="lumi grande" src="img/mascote.png" alt="" />
          <div class="estrelas">${"⭐".repeat(estrelas)}<span class="apagada">${"⭐".repeat(3 - estrelas)}</span></div>
          <h2>Rodada concluída!</h2><p>⭐ ${st.crianca.pontos} pontos</p>
          <button class="btn-grande roxo" id="kidsMais" type="button">Mais uma rodada</button>
          <button class="btn-grande" id="kidsSair" type="button">Voltar</button></div>`;
      festa(box.querySelector(".estrelas"), estrelas * 6);
      falarSe(estrelas === 3 ? "Parabéns! Três estrelas!" : "Muito bem!");
      box.querySelector("#kidsMais").addEventListener("click", () => b.click());
      box.querySelector("#kidsSair").addEventListener("click", fechar);
    }
  });
  // No modo "Ler" a criança pode sair pelo botão voltar do celular.
  st.lendo = fechar;
}));

// No modo Ler (sem bloqueio) os botões do sistema fecham a camada.
["#navVoltar", "#navInicio"].forEach((s) => $(s).addEventListener("click", (ev) => {
  if (!st.bloqueado && st.lendo && !$("#bloqueio").classList.contains("hidden")) {
    ev.stopImmediatePropagation();
    st.lendo();
    st.lendo = null;
  }
}, true));

// ================================================================ jogos

async function salvarJogo(res, boxSel, againSel, msg) {
  const box = $(boxSel);
  box.classList.remove("hidden", "erro");
  box.textContent = msg;
  try {
    const r = await API.resultadoJogo(res);
    st.crianca.pontos = r.pontosTotal;
    box.textContent = `${msg} +${r.pontosGanhos} pontos!`;
  } catch (e) {
    box.classList.add("erro");
    box.textContent = msg + " (não foi possível salvar)";
  }
  $(againSel).classList.remove("hidden");
}

function jogarMemoria() {
  GFJogos.iniciarMemoria({
    pares: Math.min(st.perfil ? st.perfil.memoriaPares : 6, 6),
    onFim: (r) => { festa($("#memoryGrid"), 12); salvarJogo(r, "#memoryResult", "#memoryAgain", `🎉 Você achou todos os pares em ${r.tentativas} tentativas!`); }
  });
}
function jogarAtencao() {
  GFJogos.iniciarAtencao({
    segundos: st.perfil ? st.perfil.atencaoSegundos : 40,
    tamanho: Math.min(st.perfil ? st.perfil.atencaoCelulas : 30, 30),
    onFim: (r) => salvarJogo(r, "#attentionResult", "#attentionAgain",
      r.acertos === r.total ? `👀 Você achou todas as letras "${r.alvo}"!` : `⏰ Você achou ${r.acertos} de ${r.total} letras "${r.alvo}".`)
  });
}
$("#memoryAgain").addEventListener("click", jogarMemoria);
$("#attentionAgain").addEventListener("click", jogarAtencao);

// ================================================================ ajustes

function carregarAjustes() {
  $("#optIntervalo").value = lerAjuste("intervalo", "30");
  $("#optBonus").value = lerAjuste("bonus", "30");
  $("#optLimite").checked = lerAjuste("limite", "0") === "1";
  $("#optCronometro").checked = lerAjuste("cronometro", "1") === "1";
  $("#optHorario").checked = lerAjuste("horario", "0") === "1";
}
carregarAjustes();

$("#optIntervalo").addEventListener("change", (e) => { salvarAjuste("intervalo", e.target.value); reiniciarContagem(); toast("Contagem reiniciada: " + fmt(intervaloSeg())); });
$("#optBonus").addEventListener("change", (e) => salvarAjuste("bonus", e.target.value));
$("#optLimite").addEventListener("change", (e) => {
  salvarAjuste("limite", e.target.checked ? "1" : "0");
  toast(e.target.checked ? "No próximo bloqueio: modo descanso" : "Limite do dia normal");
});
$("#optHorario").addEventListener("change", (e) => salvarAjuste("horario", e.target.checked ? "1" : "0"));
$("#optCronometro").addEventListener("change", (e) => { salvarAjuste("cronometro", e.target.checked ? "1" : "0"); atualizarEscudo(); });
$("#trocarCrianca").addEventListener("click", async () => {
  try { await API.encerrarSessao(); } catch (_) { /* ignora */ }
  st.crianca = null;
  atualizarEscudo();
  try { st.criancas = await API.criancas(); } catch (_) { /* usa a lista que já tem */ }
  mostrarQuem();
});
$("#sair").addEventListener("click", async () => {
  try { await API.encerrarSessao(); } catch (_) { /* ignora */ }
  API.logout();
  st.crianca = null;
  st.app = null;
  atualizarEscudo();
  mostrar("#scrEntrar");
});
$("#abrirAjustesDesk").addEventListener("click", () => {
  if (st.bloqueado) return bloqueadoAviso();
  if (!st.crianca) { toast("Entre e escolha uma criança primeiro"); return; }
  abrirApp("ajustes");
});

window.addEventListener("guiafoco:unauthorized", () => {
  st.crianca = null;
  st.bloqueado = false;
  $("#bloqueio").classList.add("hidden");
  mostrar("#scrEntrar");
  $("#erroEntrar").textContent = "Sua sessão expirou. Entre de novo.";
});

// ================================================================ início

(async function iniciar() {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  if (!API.isLogged()) return mostrar("#scrEntrar");
  try {
    const me = await API.me();
    st.criancas = me.criancas && me.criancas.length ? me.criancas : [me.crianca];
    const salva = st.criancas.find((c) => c.id === API.criancaId());
    if (salva) await escolherCrianca(salva.id);
    else mostrarQuem();
  } catch (e) {
    mostrar("#scrEntrar");
  }
})();
