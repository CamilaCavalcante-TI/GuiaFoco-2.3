// GuiaFoco v2 — front ligado à API (C# + MySQL).
// Novidades: trilha adaptativa (grafo + A*), jogos, gráficos, conquistas, várias crianças e relatório.
// Os dados vêm da API através do arquivo guiafoco-api.js. O localStorage guarda só o login
// e as preferências visuais, para a tela abrir já no modo certo.

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const API = window.GuiaFocoAPI;
API.configure({ baseUrl: window.GUIAFOCO_API_URL || "http://localhost:5080" });

const state = {
  responsavel: null,
  crianca: null,
  criancas: [],
  trilha: null,
  atividade: null,
  recarregarAtividade: false,
  evolDias: 14,
  relDias: 7,
  pararMonitor: null,
  desafioPalavrasId: null,
  perguntas: [],
  indice: 0,
  acertos: 0,
  exibidaEm: 0,
  timerBase: 0,
  timerInicio: 0,
  sessaoAberta: false
};

// ---------------------------------------------------------------- utilidades

function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 3000);
}

const fmtMin = (min) => {
  min = Math.max(0, Math.round(min || 0));
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
};
const fmtNum = (v, casas = 1) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const fmtSinal = (v) => `${v > 0 ? "+" : ""}${v}%`;
const fmtHorario = (hhmm) => {
  const [h, m] = String(hhmm || "00:00").split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
};
const setText = (sel, txt) => { const el = $(sel); if (el) el.textContent = txt; };
const setBar = (sel, pct) => { const el = $(sel); if (el) el.style.width = `${Math.max(0, Math.min(100, pct || 0))}%`; };
const escapeHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const NOMES_CAMPOS = {
  email: "e-mail", senha: "senha (mínimo 6 caracteres)", nomeresponsavel: "nome do responsável",
  nomecrianca: "nome da criança", idade: "idade (3 a 12 anos)", serie: "série escolar",
  tempotelaestimadohoras: "tempo de tela estimado (0 a 24 h)", limitediariomin: "limite diário (5 a 720 min)",
  iniciopermitido: "início permitido", fimpermitido: "fim permitido", interviraposmin: "intervir após (1 a 180 min)",
  fontepercentual: "tamanho da fonte"
};

function mensagemErro(e) {
  if (!(e instanceof API.ApiError)) return "Ocorreu um erro inesperado.";
  if (e.status === 0) return "Não foi possível conectar à API. Confira se ela está rodando (dotnet run).";
  if (e.detalhes && typeof e.detalhes === "object") {
    const campos = Object.keys(e.detalhes).map((k) => NOMES_CAMPOS[k.replace(/^\$\./, "").toLowerCase()] || k);
    return `Confira: ${[...new Set(campos)].join(", ")}.`;
  }
  return e.message;
}

async function comBotao(btn, fn) {
  if (btn) btn.disabled = true;
  try { return await fn(); }
  catch (e) { toast(mensagemErro(e)); }
  finally { if (btn) btn.disabled = false; }
}

// ---------------------------------------------------------------- telas

const pageNames = {
  dashboard: "Visão geral", trilha: "Trilha adaptativa", crianca: "Perfil da criança", desempenho: "Desempenho",
  tempo: "Tempo de tela", desafios: "Microdesafios", conquistas: "Conquistas", relatorio: "Relatório", config: "Configurações"
};

function showPage(name) {
  $$(".page").forEach((p) => p.classList.toggle("active", p.id === `page-${name}`));
  $$(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.page === name));
  $("#pageTitle").textContent = pageNames[name] || "GuiaFoco";
  if (innerWidth <= 780) $("#sidebar").classList.remove("open");
  window.GFGraficos && GFGraficos.esconderTip();
  if (!state.crianca) return;
  if (name === "trilha") carregarTrilha();
  if (name === "conquistas") carregarConquistas();
  if (name === "relatorio") carregarRelatorio();
  if (name === "desempenho") carregarEvolucao();
  if (name === "desafios") atualizarProximaEtapa();
  if (name !== "desafios") GFJogos.parar();
}

function mostrarLogin() {
  $("#appScreen").classList.add("hidden");
  $("#registerScreen").classList.add("hidden");
  $("#loginScreen").classList.remove("hidden");
}

function openApp() {
  $("#loginScreen").classList.add("hidden");
  $("#registerScreen").classList.add("hidden");
  $("#appScreen").classList.remove("hidden");
  showPage("dashboard");
}

// ---------------------------------------------------------------- renderização

function renderPerfil() {
  const r = state.responsavel, c = state.crianca, cfg = c.configuracao;
  const primeiroNome = (r.nome || "Responsável").split(" ")[0];
  setText("#responsavelLabel", primeiroNome);
  setText("#avatar", primeiroNome.charAt(0).toUpperCase());
  setText("#childLabel", c.nome);
  $$(".js-child-name").forEach((el) => (el.textContent = c.nome));
  setText("#detailPontos", `⭐ ${c.pontos}`);
  setText("#conqPontos", `⭐ ${c.pontos} pontos`);
  $("#childSelect").innerHTML = state.criancas.map((x) =>
    `<option value="${x.id}"${x.id === c.id ? " selected" : ""}>${escapeHtml(x.nome)}</option>`).join("");
  $("#editNome").value = c.nome;
  $("#editIdade").value = c.idade;
  $("#editSerie").value = c.serie;
  $("#editTempo").value = c.tempoTelaEstimadoHoras;
  $("#editLimite").value = cfg.limiteDiarioMin;
  $("#editInicio").value = cfg.inicioPermitido;
  $("#editFim").value = cfg.fimPermitido;
  setText("#profileChildName", c.nome);
  setText("#profileChildMeta", `${c.idade} anos · ${c.serie}`);
  setText("#challengeChildName", c.nome);
  setText("#detailAge", `${c.idade} anos`);
  setText("#detailSeries", c.serie);
  setText("#detailEstimated", `${fmtNum(c.tempoTelaEstimadoHoras)} h/dia`);
  setText("#detailLimit", fmtMin(cfg.limiteDiarioMin));
  setText("#detailSchedule", `${fmtHorario(cfg.inicioPermitido)}–${fmtHorario(cfg.fimPermitido)}`);
  setText("#detailPrefs", cfg.preferencias.length ? cfg.preferencias.join(" · ") : "—");
  setText("#settingSchedule", `${fmtHorario(cfg.inicioPermitido)}–${fmtHorario(cfg.fimPermitido)}`);
  setText("#pointsLabel", `⭐ ${c.pontos} pontos`);
  setText("#interventionStatus", cfg.intervencaoAdaptativa ? "Ativa" : "Desativada");
  $("#settingIntervention").checked = cfg.intervencaoAdaptativa;
  $("#settingMinutes").value = cfg.intervirAposMin;
  $("#settingBlock").checked = cfg.bloqueioSimulado;
}

function renderResumo(r) {
  setText("#statAcertos", `${r.taxaAcertos}%`);
  setText("#statAcertosVar", `${fmtSinal(r.variacaoAcertosSemana)} esta semana`);
  setText("#statSessao", `${fmtNum(r.sessaoMediaMin, 0)} min`);
  setText("#statSessoesHoje", `${r.sessoesHoje} ${r.sessoesHoje === 1 ? "sessão" : "sessões"} hoje`);
  setText("#statEvolucao", fmtSinal(r.evolucaoSemanal));
  setText("#statEvolucaoTxt", r.evolucaoSemanal > 0 ? "Desempenho crescente" : r.evolucaoSemanal < 0 ? "Desempenho em queda" : "Desempenho estável");
  setText("#statConclusao", `${r.conclusao}%`);
  setText("#statAbandono", `${r.abandono}% de abandono`);

  const pct = r.trilha.progressoPercentual;
  setText("#trilhaNivel", r.trilha.nivel);
  setBar("#trilhaBar", pct);
  setText("#trilhaPct", `${pct}%`);

  setText("#dashRecNivel", `Nível recomendado: ${r.recomendacao.nivel.toLowerCase()}`);
  setText("#dashRecTexto", r.recomendacao.titulo + ". As próximas atividades são escolhidas pelo algoritmo A* com base em acertos, erros consecutivos e tempo de resposta.");
  renderUso(r.usoHoje);
}

function renderDesempenho(d) {
  setText("#mDuracao", `${fmtNum(d.uso.duracaoMediaSessaoMin, 0)} min`);
  setText("#mSessoesDia", fmtNum(d.uso.sessoesPorDia));
  setText("#mHorario", d.uso.horarioSessoes);
  setText("#mMinigame", `${fmtNum(d.uso.tempoPorMinigameMin)} min`);
  setText("#mConclusao", `${d.desempenho.taxaConclusao}%`);
  setText("#mAbandono", `${d.desempenho.taxaAbandono}%`);
  setText("#mTentativas", fmtNum(d.desempenho.tentativasMedias));
  setText("#mAcertos", `${d.desempenho.acertos}%`);
  setText("#mErros", fmtNum(d.desempenho.errosConsecutivos));
  setText("#mTempoResp", `${fmtNum(d.desempenho.tempoRespostaSeg)} s`);
  setText("#mTrocas", d.comportamento.trocasFrequentes);
  setText("#mRetorno", `${d.comportamento.retornoAposEncerramento} ${d.comportamento.retornoAposEncerramento === 1 ? "vez" : "vezes"}`);
  setText("#mRespeito", d.comportamento.respeitoAoLimite);
  setText("#mEvolucao", fmtSinal(d.comportamento.evolucaoSemanal));
  setText("#mPrefs", d.comportamento.preferencias);
  setText("#recNivel", d.recomendacao.nivel);
  setText("#recTitulo", d.recomendacao.titulo);
  setText("#recTexto", d.recomendacao.texto);
}

function renderUso(u) {
  if (!u) return;
  const pct = u.percentualUsado;
  setText("#usedTime", fmtMin(u.usadoMin));
  setText("#limitTime", `/ ${fmtMin(u.limiteMin)}`);
  setBar("#tempoBar", pct);
  $("#restanteTxt").innerHTML = u.limiteExcedido
    ? "O limite diário <strong>já foi atingido</strong>."
    : `Restam aproximadamente <strong>${u.restanteMin} minutos</strong> do limite diário.`;
  setText("#dashUso", `${fmtMin(u.usadoMin)} / ${fmtMin(u.limiteMin)}`);
  setBar("#dashUsoBar", pct);
  setText("#dashUsoPct", `${pct}% do limite utilizado`);

  state.sessaoAberta = !!u.sessaoAbertaId;
  state.timerBase = u.sessaoAtualSegundos || 0;
  state.timerInicio = Date.now();
  atualizarTimer();
}

function atualizarTimer() {
  const total = state.sessaoAberta ? state.timerBase + Math.floor((Date.now() - state.timerInicio) / 1000) : 0;
  const m = Math.floor(total / 60), s = total % 60;
  setText("#sessionTimer", `${m}:${String(s).padStart(2, "0")}`);
}
setInterval(atualizarTimer, 1000);

// Ao sair, apaga os números da conta anterior para não aparecerem na próxima.
function limparPainel() {
  ["#statAcertos", "#statSessao", "#statEvolucao", "#statConclusao", "#trilhaNivel", "#recNivel", "#recTitulo",
   "#mDuracao", "#mSessoesDia", "#mHorario", "#mMinigame", "#mConclusao", "#mAbandono", "#mTentativas", "#mAcertos",
   "#mErros", "#mTempoResp", "#mTrocas", "#mRetorno", "#mRespeito", "#mEvolucao", "#mPrefs"].forEach((s) => setText(s, "–"));
  ["#statAcertosVar", "#statSessoesHoje", "#statEvolucaoTxt", "#statAbandono", "#recTexto"].forEach((s) => setText(s, " "));
  setText("#dashUso", "– / –");
  setText("#trilhaPct", "0%");
  ["#trilhaBar", "#dashUsoBar", "#tempoBar"].forEach((s) => setBar(s, 0));
  $("#challengeArea").classList.add("hidden");
  $("#memoryArea").classList.add("hidden");
  $("#attentionArea").classList.add("hidden");
  GFJogos.parar();
  state.desafioPalavrasId = null;
  state.trilha = null;
  state.atividade = null;
  state.perguntas = [];
  if (temVoz) speechSynthesis.cancel();
  ["#chartTaxa", "#chartUso", "#chartTempo", "#medalGrid", "#trilhaMapa", "#matrizTabela"].forEach((s) => { const el = $(s); if (el) el.innerHTML = ""; });
  $("#relatorioConteudo").innerHTML = '<p class="muted">Carregando…</p>';
  $("#learningPath").innerHTML = "";
}

async function carregarPainel() {
  const id = state.crianca && state.crianca.id;
  try {
    const [resumo, desempenho, trilha] = await Promise.all([API.resumo(), API.desempenho(), API.trilha()]);
    if (!state.crianca || state.crianca.id !== id) return; // trocou de criança no meio do caminho
    renderResumo(resumo);
    renderDesempenho(desempenho);
    renderTrilha(trilha);
    if ($("#page-desempenho").classList.contains("active")) carregarEvolucao();
  } catch (e) {
    toast(mensagemErro(e));
  }
}

// ---------------------------------------------------------------- login / cadastro

async function entrar(auth) {
  if (!auth.crianca) { toast("Nenhuma criança cadastrada nesta conta."); return; }
  state.responsavel = auth.responsavel;
  state.criancas = auth.criancas && auth.criancas.length ? auth.criancas : [auth.crianca];
  state.crianca = state.criancas.find((c) => c.id === API.criancaId()) || state.criancas[0];
  API.selecionarCrianca(state.crianca.id);
  aplicarAcessibilidade(auth.crianca.configuracao);
  renderPerfil();
  openApp();
  try { await API.iniciarSessao(); } catch (e) { /* o painel continua funcionando */ }
  await carregarPainel();
  iniciarMonitor();
}

$("#showRegister").addEventListener("click", () => { $("#loginScreen").classList.add("hidden"); $("#registerScreen").classList.remove("hidden"); });
$("#backToLogin").addEventListener("click", () => { $("#registerScreen").classList.add("hidden"); $("#loginScreen").classList.remove("hidden"); });

$("#loginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const btn = e.submitter || $("#loginForm button[type=submit]");
  comBotao(btn, async () => {
    const auth = await API.login($("#loginEmail").value.trim(), $("#loginPassword").value);
    $("#loginPassword").value = "";
    await entrar(auth);
    toast("Login realizado com sucesso!");
  });
});

$("#demoLogin").addEventListener("click", (e) => comBotao(e.currentTarget, async () => {
  await entrar(await API.demo());
  toast("Modo demonstração iniciado.");
}));

$("#registerForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const btn = e.submitter || $("#registerForm button[type=submit]");
  comBotao(btn, async () => {
    const auth = await API.register({
      nomeResponsavel: $("#responsavelNome").value.trim(),
      email: $("#responsavelEmail").value.trim(),
      senha: $("#responsavelSenha").value,
      nomeCrianca: $("#criancaNome").value.trim(),
      idade: Number($("#criancaIdade").value),
      serie: $("#criancaSerie").value,
      tempoTelaEstimadoHoras: Number($("#tempoEstimado").value),
      limiteDiarioMin: Number($("#limiteDiario").value),
      inicioPermitido: $("#inicioPermitido").value || "18:00",
      fimPermitido: $("#fimPermitido").value || "21:00",
      preferencias: $$('input[name="pref"]:checked').map((x) => x.value),
      intervencaoAdaptativa: $("#ativarIntervencao").checked,
      intervirAposMin: Number($("#intervencaoMin").value),
      bloqueioSimulado: $("#ativarBloqueio").checked
    });
    $("#responsavelSenha").value = "";
    await entrar(auth);
    toast("Perfil criado! Bem-vindo ao GuiaFoco.");
  });
});

async function sair(msg) {
  if (state.pararMonitor) { state.pararMonitor(); state.pararMonitor = null; }
  try { await API.encerrarSessao(); } catch (e) { /* ignora */ }
  API.logout();
  limparPainel();
  state.responsavel = state.crianca = null;
  state.criancas = [];
  state.sessaoAberta = false;
  closeModal();
  mostrarLogin();
  toast(msg || "Sessão encerrada.");
}

$("#logoutBtn").addEventListener("click", () => sair());
window.addEventListener("guiafoco:unauthorized", () => sair("Sua sessão expirou. Entre novamente."));

// ---------------------------------------------------------------- navegação

$$(".nav-item").forEach((btn) => btn.addEventListener("click", () => showPage(btn.dataset.page)));
$$("[data-page-jump]").forEach((btn) => btn.addEventListener("click", () => showPage(btn.dataset.pageJump)));
$("#menuBtn").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
$$('.nav-item[data-page="desempenho"], .nav-item[data-page="dashboard"]').forEach((b) =>
  b.addEventListener("click", () => { if (state.crianca) carregarPainel(); }));

// ---------------------------------------------------------------- configurações (salvas na API)

// As alterações entram na hora na tela e são enviadas à API uma de cada vez (em fila),
// para que dois cliques rápidos não sobrescrevam um ao outro.
let filaConfig = Promise.resolve();

function salvarConfig(alteracoes, msg) {
  if (!state.crianca) return;
  const crianca = state.crianca;
  Object.assign(crianca.configuracao, alteracoes);
  renderPerfil();
  filaConfig = filaConfig.then(async () => {
    try {
      await API.salvarConfiguracoes(crianca.id, { ...crianca.configuracao });
      if (msg) toast(msg);
    } catch (e) {
      toast(mensagemErro(e));
      try { crianca.configuracao = (await API.crianca(crianca.id)).configuracao; } catch (_) { /* ignora */ }
      if (state.crianca === crianca) renderPerfil(); // volta os campos para o valor salvo
    }
  });
}

$("#settingIntervention").addEventListener("change", (e) => salvarConfig({ intervencaoAdaptativa: e.target.checked }, "Configuração atualizada."));
$("#settingBlock").addEventListener("change", (e) => salvarConfig({ bloqueioSimulado: e.target.checked }, "Configuração de bloqueio atualizada."));
$("#settingMinutes").addEventListener("change", (e) => {
  const v = Number(e.target.value);
  if (!(v >= 1 && v <= 180)) { toast("Use um valor entre 1 e 180 minutos."); renderPerfil(); return; }
  salvarConfig({ intervirAposMin: v }, "Tempo de intervenção atualizado.");
});

// Acessibilidade: aplica na hora, guarda no navegador e salva na API.
let fontScale = Number(localStorage.getItem("guiaFontScale") || 1);

function setDark(on, salvar = true) {
  document.body.classList.toggle("dark", on);
  $("#accessDark").checked = on;
  localStorage.setItem("guiaDark", on ? "1" : "0");
  if (salvar) salvarConfig({ modoEscuro: on });
}
function setContrast(on, salvar = true) {
  document.body.classList.toggle("contrast", on);
  $("#accessContrast").checked = on;
  localStorage.setItem("guiaContrast", on ? "1" : "0");
  if (salvar) salvarConfig({ altoContraste: on });
}
function renderFont(salvar = true) {
  document.documentElement.style.setProperty("--font-scale", fontScale);
  $("#fontValue").textContent = Math.round(fontScale * 100) + "%";
  localStorage.setItem("guiaFontScale", fontScale);
  if (salvar) salvarConfig({ fontePercentual: Math.round(fontScale * 100) });
}
function aplicarAcessibilidade(cfg) {
  setDark(!!cfg.modoEscuro, false);
  setContrast(!!cfg.altoContraste, false);
  fontScale = Math.min(1.25, Math.max(0.9, (cfg.fontePercentual || 100) / 100));
  renderFont(false);
}

$("#darkBtn").addEventListener("click", () => setDark(!document.body.classList.contains("dark")));
$("#contrastBtn").addEventListener("click", () => setContrast(!document.body.classList.contains("contrast")));
$("#accessDark").addEventListener("change", (e) => setDark(e.target.checked));
$("#accessContrast").addEventListener("change", (e) => setContrast(e.target.checked));
$("#fontUp").addEventListener("click", () => { fontScale = Math.min(1.25, +(fontScale + 0.05).toFixed(2)); renderFont(); });
$("#fontDown").addEventListener("click", () => { fontScale = Math.max(0.9, +(fontScale - 0.05).toFixed(2)); renderFont(); });
renderFont(false);
setDark(localStorage.getItem("guiaDark") === "1", false);
setContrast(localStorage.getItem("guiaContrast") === "1", false);

// ---------------------------------------------------------------- intervenção ("Hora de uma pausa!")

const TEXTOS_INTERVENCAO = {
  tempo_sessao: "Você já está usando o dispositivo pelo tempo configurado. Que tal fazer um desafio rápido de alfabetização?",
  limite_diario: "O tempo de tela de hoje acabou. Que tal fechar com um desafio rápido de alfabetização?",
  fora_do_horario: "Agora está fora do horário combinado para usar o dispositivo. Que tal um desafio rápido antes de parar?"
};

function openModal(motivo) {
  $("#interventionModal p").textContent = TEXTOS_INTERVENCAO[motivo] || TEXTOS_INTERVENCAO.tempo_sessao;
  $("#interventionModal").classList.remove("hidden");
}
function closeModal() { $("#interventionModal").classList.add("hidden"); }

function iniciarMonitor() {
  if (state.pararMonitor) state.pararMonitor();
  state.pararMonitor = API.monitorarUso((uso) => {
    // Se a criança já está fazendo um desafio, não interrompe.
    const emDesafio = $("#page-desafios").classList.contains("active") && !$("#challengeArea").classList.contains("hidden");
    if (emDesafio) return;
    if (state.crianca && state.crianca.configuracao.bloqueioSimulado) openModal(uso.motivoIntervencao);
    else toast("Aviso: " + (TEXTOS_INTERVENCAO[uso.motivoIntervencao] || "hora de uma pausa.").split(".")[0] + ".");
  }, { intervaloSeg: 30, onAtualizar: renderUso });
}

$("#simulateIntervention").addEventListener("click", () => {
  if (API.sessaoId()) API.registrarIntervencao().catch(() => {});
  openModal("tempo_sessao");
});

$("#modalClose").addEventListener("click", async () => {
  closeModal();
  try { await API.encerrarSessao(); } catch (e) { /* ignora */ }
  try { renderUso(await API.usoHoje()); } catch (e) { /* ignora */ }
  toast("Sessão encerrada.");
});

$("#modalChallenge").addEventListener("click", () => {
  closeModal();
  showPage("desafios");
  iniciarDesafio();
});

// ---------------------------------------------------------------- trilha adaptativa (grafo + A*)

const MODOS = {
  avanco: ["Avançando", "success"], reforco: ["Reforço · RN03", "warning"],
  revisao: ["Revisão", "purple"], pratica: ["Prática livre", "purple"],
  nivelamento: ["Teste de nivelamento", "purple"]
};

// ---------------------------------------------------------------- áudio (lê a pergunta em voz alta)

const temVoz = "speechSynthesis" in window;
let vozPt = null;
function escolherVoz() {
  if (!temVoz) return;
  const vozes = speechSynthesis.getVoices();
  vozPt = vozes.find((v) => /pt[-_]BR/i.test(v.lang)) || vozes.find((v) => /^pt/i.test(v.lang)) || null;
}
if (temVoz) { escolherVoz(); speechSynthesis.onvoiceschanged = escolherVoz; }

/** Prepara o texto para a voz: tira emojis, lê "GA _ O" como "ga... o" e "PA + TO" como "pa mais to". */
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

const perfilAtual = () => (state.atividade && state.atividade.perfil) || (state.trilha && state.trilha.perfil) || null;
const audioAuto = () => { const p = perfilAtual(); return !!(p && p.audioAutomatico); };

// ---------------------------------------------------------------- comemoração

function festa(alvo, n = 10) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = alvo.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const el = document.createElement("span");
    el.className = "confete";
    el.textContent = ["⭐", "✨", "🎉", "🌟"][i % 4];
    const ang = (Math.PI * 2 * i) / n, dist = 60 + Math.random() * 50;
    el.style.left = r.left + r.width / 2 + "px";
    el.style.top = r.top + r.height / 2 + "px";
    el.style.setProperty("--dx", Math.cos(ang) * dist + "px");
    el.style.setProperty("--dy", Math.sin(ang) * dist - 30 + "px");
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }
}

function renderTrilha(t) {
  state.trilha = t;
  const porCodigo = Object.fromEntries(t.nos.map((n) => [n.codigo, n]));

  // Início: rota do A* em "chips"
  $("#learningPath").innerHTML = t.rota.caminho.map((c) => {
    const n = porCodigo[c];
    const cls = n.status === "dominado" ? "done" : (c === t.atividade ? "current" : "");
    return `<span class="${cls}" title="${escapeHtml(n.titulo)}">${n.status === "dominado" ? "✓ " : ""}${escapeHtml(n.emoji)} ${escapeHtml(n.codigo)}</span>`;
  }).join('<i class="path-arrow">›</i>');

  setText("#mapaProgresso", `${t.progresso}% dominado`);
  atualizarProximaEtapa();
  renderPerfilIdade(t);

  if (!$("#trilhaMapa")) return;
  GFGraficos.mapa($("#trilhaMapa"), t, (no) => praticarNo(no.codigo));
  GFGraficos.matriz($("#matrizTabela"), t);

  const [rotulo, cor] = MODOS[t.modo] || [t.modo, ""];
  const pill = $("#iaModo");
  pill.textContent = rotulo;
  pill.className = `pill ${cor}`;
  setText("#iaTitulo", t.recomendacao.titulo);
  setText("#iaMotivo", t.motivo);
  $("#iaRota").innerHTML = t.rota.caminho.map((c) =>
    `<span class="rota-chip ${porCodigo[c].status}">${escapeHtml(c)}</span>`).join(" → ");
  setText("#iaCusto", fmtNum(t.rota.custo, 2));
  setText("#iaExplorados", t.rota.explorados.join(", "));
  const alvo = porCodigo[t.alvo];
  setText("#iaRn04", `≥ ${t.regras.dominioPercentual}% nas últimas ${t.regras.janela} respostas` +
    (alvo ? ` · ${alvo.codigo}: ${alvo.taxaRecente}% em ${Math.min(alvo.respostas, t.regras.janela)}` : ""));
  setText("#iaRn03", t.modo === "reforco"
    ? `Ativa: revisando ${t.atividade} (precisa de ${t.regras.acertosSaidaReforco} acertos)`
    : `${t.regras.errosReforco} erros seguidos ou resposta acima de ${t.regras.latenciaMs / 1000} s`);
}

function renderPerfilIdade(t) {
  const p = t.perfil;
  if (!p) return;
  setText("#childModeInfo", `Vamos aprender brincando? · ${p.faixa}${p.audioAutomatico ? " · 🔊 áudio" : ""}`);
  setText("#perfilFaixa", p.faixa);
  const itens = [
    ["🔢", "Alternativas por pergunta", p.opcoes],
    ["📝", "Perguntas por rodada", p.perguntasPorRodada],
    ["⏱️", "Resposta considerada lenta (RN03)", `acima de ${p.latenciaMs / 1000} s`],
    ["😴", "Peso da fadiga no A*", `× ${String(p.fatorFadiga).replace(".", ",")}`],
    ["🧩", "Pares no jogo da Memória", p.memoriaPares],
    ["👀", "Jogo da Atenção", `${p.atencaoCelulas} letras · ${p.atencaoSegundos} s`],
    ["🔊", "Áudio automático", p.audioAutomatico ? "Sim (lê as perguntas)" : "Não (botão 🔊 Ouvir)"]
  ];
  $("#perfilGrid").innerHTML = itens.map(([ic, k, v]) => `<div><span>${ic} ${escapeHtml(k)}</span><strong>${escapeHtml(String(v))}</strong></div>`).join("");
  const nomes = Object.fromEntries(t.nos.map((n) => [n.codigo, n.titulo]));
  let txt;
  if (t.modo === "nivelamento") txt = `🧭 Teste de nivelamento pendente: na primeira rodada a criança responde 2 perguntas de cada etapa (${p.nosNivelamento.map((c) => nomes[c]).join(", ")}).`;
  else if (t.nivelados && t.nivelados.length) txt = `🧭 Nivelamento: a criança já sabia ${t.nivelados.map((c) => nomes[c]).join(", ")}, então essas etapas foram puladas.`;
  else if (!p.nosNivelamento.length) txt = "🧭 Nesta idade não há teste de nivelamento: a trilha começa pelas vogais, com rodadas curtas e áudio.";
  else txt = "🧭 A trilha começa pelas vogais e avança conforme o desempenho.";
  setText("#perfilNivelamento", txt);
}

async function carregarTrilha() {
  try { renderTrilha(await API.trilha()); } catch (e) { toast(mensagemErro(e)); }
}

function atualizarProximaEtapa() {
  const t = state.trilha;
  if (!t) return;
  const n = t.nos.find((x) => x.codigo === t.atividade);
  if (!n) return;
  const prefixo = t.modo === "reforco" ? "Reforço" : t.modo === "revisao" ? "Revisão" : "Próxima etapa";
  setText("#nextNodeLabel", `${prefixo}: ${n.emoji} ${n.titulo}`);
}

function praticarNo(codigo) {
  showPage("desafios");
  iniciarDesafio(codigo);
}

$("#trilhaPraticar").addEventListener("click", () => praticarNo(null));
$("#dashPraticar").addEventListener("click", () => praticarNo(null));

// ---------------------------------------------------------------- microdesafios da trilha

const DICAS = {
  SomInicial: "Fale a palavra bem devagar e escute o primeiro som.",
  LetraInicial: "Qual é o primeiro som da palavra? Procure a letra desse som.",
  Silaba: "Bata palmas para cada pedacinho da palavra. Qual é o primeiro?",
  JuntarSilabas: "Leia uma sílaba de cada vez e depois junte as duas.",
  Completar: "Fale o nome da figura devagar. Qual som está faltando?",
  PalavraInicial: "Observe a primeira letra de cada palavra."
};

function esconderAreasJogo(excetoId) {
  ["#challengeArea", "#memoryArea", "#attentionArea"].forEach((id) => { if (id !== excetoId) $(id).classList.add("hidden"); });
  if (excetoId === "#challengeArea") GFJogos.parar();
}

async function iniciarDesafio(codigoNo) {
  const area = $("#challengeArea");
  esconderAreasJogo("#challengeArea");
  area.classList.remove("hidden");
  $("#challengeResult").classList.add("hidden");
  $("#nextQuestion").classList.add("hidden");
  $("#answersBox").innerHTML = "";
  $("#challengeDots").innerHTML = "";
  setText("#challengeModo", "");
  setText("#challengeQuestion", "Carregando…");
  area.scrollIntoView({ behavior: "smooth", block: "center" });

  try {
    if (!API.sessaoId()) await API.iniciarSessao();
    const atv = await API.atividade({ no: codigoNo || undefined });
    if (!atv.perguntas.length) throw new Error("Nenhuma pergunta nesta etapa.");
    state.atividade = atv;
    state.perguntas = atv.perguntas;
    state.indice = 0;
    state.acertos = 0;
    state.recarregarAtividade = false;
    state.resultados = atv.perguntas.map(() => null);
    const [rotulo, cor] = MODOS[atv.modo] || [atv.modo, ""];
    const modo = $("#challengeModo");
    modo.textContent = rotulo;
    modo.className = `pill ${cor}`;
    if (atv.modo === "reforco") toast("Vamos revisar uma etapa anterior para ficar mais fácil 💪");
    if (atv.modo === "nivelamento") toast("Primeiro, um teste rapidinho para descobrir o que você já sabe! 🧭");
    mostrarPergunta();
  } catch (e) {
    setText("#challengeQuestion", "Não foi possível carregar o desafio.");
    toast(e instanceof API.ApiError ? mensagemErro(e) : e.message);
  }
}

function renderDots() {
  $("#challengeDots").innerHTML = state.resultados.map((r, i) =>
    `<span class="dot ${r === true ? "ok" : r === false ? "retry" : ""}${i === state.indice ? " now" : ""}"></span>`).join("");
}

function formatarEnunciado(txt) {
  let emoji = "";
  const m = txt.match(/^(\S+)\s(.*)$/);
  if (m && !/\p{L}/u.test(m[1])) { emoji = m[1]; txt = m[2]; }
  let html = escapeHtml(txt)
    .replace(/letra (\S)\?$/, "letra <strong>$1</strong>?")
    .replace(/([A-ZÁÂÃÉÊÍÓÔÕÚÇ](?:[A-ZÁÂÃÉÊÍÓÔÕÚÇ _+]*[A-ZÁÂÃÉÊÍÓÔÕÚÇ_]))(\?|$)/u, "<strong class=\"palavra\">$1</strong>$2");
  return (emoji ? `<span class="q-emoji">${emoji}</span>` : "") + html;
}

function mostrarPergunta() {
  const p = state.perguntas[state.indice];
  const no = state.atividade.no;
  const nivel = state.atividade.modo === "nivelamento";
  setText("#challengeTag", nivel
    ? `🧭 Descobrindo o nível · ${state.indice + 1} de ${state.perguntas.length}`
    : `${no.emoji} ${no.titulo} · ${state.indice + 1} de ${state.perguntas.length}`);
  $("#challengeQuestion").innerHTML = formatarEnunciado(p.enunciado);
  setText("#challengeHint", "Escolha uma alternativa.");
  const curtas = p.opcoes.every((o) => o.texto.length <= 3);
  $("#answersBox").className = `answers${curtas ? " letras" : ""}`;
  $("#answersBox").innerHTML = p.opcoes.map((o) =>
    `<button type="button" data-opcao="${o.id}">${o.emoji ? escapeHtml(o.emoji) + " " : ""}${escapeHtml(o.texto)}</button>`
  ).join("");
  $("#challengeResult").classList.add("hidden");
  $("#nextQuestion").classList.add("hidden");
  state.exibidaEm = performance.now();
  state.primeiraTentativa = true;
  renderDots();
  $("#speakBtn").classList.toggle("hidden", !temVoz);
  if (audioAuto()) setTimeout(() => falar(p.enunciado), 250);
}

$("#speakBtn").addEventListener("click", () => {
  const p = state.perguntas && state.perguntas[state.indice];
  if (p) falar(p.enunciado);
  else toast(temVoz ? "Comece um desafio para ouvir a pergunta." : "Este navegador não tem leitura em voz alta.");
});

$("#answersBox").addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-opcao]");
  if (!btn || btn.disabled) return;
  const p = state.perguntas[state.indice];
  const botoes = $$("#answersBox button");
  botoes.forEach((b) => (b.disabled = true));

  try {
    const r = await API.responder({
      perguntaId: p.id,
      opcaoId: Number(btn.dataset.opcao),
      tempoRespostaMs: performance.now() - state.exibidaEm
    });
    state.crianca.pontos = r.pontosTotal;
    setText("#pointsLabel", `⭐ ${r.pontosTotal} pontos`);
    const nivelamento = state.atividade.modo === "nivelamento";
    if (nivelamento) r.evento = null; // no teste de nivelamento a trilha só muda no fim
    if (r.evento) state.recarregarAtividade = true;

    const result = $("#challengeResult");
    result.classList.remove("hidden");
    if (r.acertou) {
      if (state.primeiraTentativa) state.acertos++;
      if (state.resultados[state.indice] === null) state.resultados[state.indice] = true;
      btn.classList.add("certa");
      festa(btn);
      if (audioAuto()) falar("Muito bem!");
      result.className = "result-box success";
      result.textContent = `🎉 Muito bem! Resposta correta. +${r.pontosGanhos} pontos.`;
      if (r.evento === "dominou") {
        result.className = "result-box celebrate";
        result.innerHTML = `🏆 Parabéns! Você dominou <b>${escapeHtml(r.noTitulo)}</b>! +${r.pontosGanhos} pontos. A próxima etapa foi liberada.`;
        toast("Nova etapa liberada na trilha! 🗺️");
      }
      const ultima = state.indice >= state.perguntas.length - 1;
      $("#nextQuestion").textContent = state.recarregarAtividade ? "Continuar na trilha →" : ultima ? "Concluir desafio ✓" : "Próxima pergunta →";
      $("#nextQuestion").classList.remove("hidden");
      renderDots();
    } else {
      state.primeiraTentativa = false;
      state.resultados[state.indice] = false;
      btn.classList.add("errada");
      result.className = "result-box error";
      const letra = (p.enunciado.match(/letra (\S)\?$/) || [])[1];
      const dica = p.tipo === "PalavraInicial" && letra ? `Observe a letra ${letra}.` : (DICAS[p.tipo] || "");
      result.textContent = `💡 Quase! Vamos tentar outra vez. ${dica}`;
      if (audioAuto()) falar("Quase! Tente outra vez. " + dica);
      // Dica visual: tira mais uma alternativa errada (sobram pelo menos 2).
      const restantes = botoes.filter((b) => !b.classList.contains("errada") && !b.classList.contains("descartada"));
      if (restantes.length > 2) {
        const descartar = restantes.filter((b) => Number(b.dataset.opcao) !== r.opcaoCorretaId);
        const alvo = descartar[Math.floor(Math.random() * descartar.length)];
        if (alvo) alvo.classList.add("descartada");
      }
      if (r.evento === "reforco") {
        result.textContent += " Depois desta, vamos revisar uma etapa anterior.";
      }
      botoes.forEach((b) => { if (!b.classList.contains("errada") && !b.classList.contains("descartada")) b.disabled = false; });
      renderDots();
    }
  } catch (err) {
    botoes.forEach((b) => (b.disabled = false));
    toast(mensagemErro(err));
  }
});

$("#nextQuestion").addEventListener("click", () => {
  if (state.recarregarAtividade) {
    carregarTrilha();
    iniciarDesafio();
    return;
  }
  if (state.indice < state.perguntas.length - 1) {
    state.indice++;
    mostrarPergunta();
    return;
  }
  const total = state.perguntas.length;
  $("#answersBox").innerHTML = "";
  $("#nextQuestion").classList.add("hidden");
  state.indice = total;
  renderDots();
  $("#speakBtn").classList.add("hidden");
  const result = $("#challengeResult");
  result.className = "result-box success";
  setText("#challengeHint", "");

  if (state.atividade.modo === "nivelamento") {
    setText("#challengeTag", "🧭 Teste de nivelamento · concluído");
    setText("#challengeQuestion", "Pronto! Já sei por onde começar 🧭");
    result.textContent = "Calculando a sua trilha…";
    concluirNivelamento(result);
    return;
  }

  const taxa = total ? state.acertos / total : 0;
  const estrelas = taxa >= 0.8 ? 3 : taxa >= 0.5 ? 2 : 1;
  setText("#challengeTag", `${state.atividade.no.emoji} ${state.atividade.no.titulo} · concluído`);
  $("#challengeQuestion").innerHTML = `<span class="estrelas">${"⭐".repeat(estrelas)}<span class="apagada">${"⭐".repeat(3 - estrelas)}</span></span>Você acertou ${state.acertos} de ${total} de primeira!`;
  result.textContent = `Total de pontos: ${state.crianca.pontos}. Clique em "Começar" para continuar a trilha.`;
  festa($("#challengeQuestion"), estrelas * 6);
  if (audioAuto()) falar(estrelas === 3 ? "Parabéns! Três estrelas!" : `Você acertou ${state.acertos} de ${total}. Muito bem!`);
  carregarPainel();
});

async function concluirNivelamento(result) {
  try {
    const r = await API.concluirNivelamento();
    renderTrilha(r.trilha);
    const proxima = r.trilha.nos.find((n) => n.codigo === r.trilha.atividade);
    result.innerHTML = r.titulosPulados.length
      ? `🎉 Você já sabe: <b>${r.titulosPulados.map(escapeHtml).join(", ")}</b>! Essas etapas foram puladas. Vamos começar por <b>${escapeHtml(proxima.emoji + " " + proxima.titulo)}</b>.`
      : `Vamos começar do começo: <b>${escapeHtml(proxima.emoji + " " + proxima.titulo)}</b>. Você vai aprender rapidinho! 💪`;
    if (r.titulosPulados.length) festa($("#challengeQuestion"), 14);
    if (audioAuto()) falar(result.textContent);
  } catch (e) {
    result.textContent = mensagemErro(e);
  }
  carregarPainel();
}

$("#startChallenge").addEventListener("click", () => iniciarDesafio());

// ---------------------------------------------------------------- jogos de Memória e Atenção

async function salvarJogo(res, boxSel, againSel, msg) {
  const box = $(boxSel);
  box.classList.remove("hidden");
  box.className = "result-box success";
  box.textContent = msg + " Salvando…";
  try {
    if (!API.sessaoId()) await API.iniciarSessao();
    const r = await API.resultadoJogo(res);
    state.crianca.pontos = r.pontosTotal;
    setText("#pointsLabel", `⭐ ${r.pontosTotal} pontos`);
    box.textContent = `${msg} +${r.pontosGanhos} pontos!`;
  } catch (e) {
    box.className = "result-box error";
    box.textContent = msg + " (não foi possível salvar: " + mensagemErro(e) + ")";
  }
  $(againSel).classList.remove("hidden");
}

function iniciarMemoria() {
  esconderAreasJogo("#memoryArea");
  $("#memoryArea").classList.remove("hidden");
  $("#memoryArea").scrollIntoView({ behavior: "smooth", block: "start" });
  const perfil = perfilAtual();
  GFJogos.iniciarMemoria({
    pares: perfil ? perfil.memoriaPares : 6,
    onFim: (r) => salvarJogo(r, "#memoryResult", "#memoryAgain",
      `🎉 Você encontrou todos os pares em ${r.tentativas} tentativas e ${Math.round(r.duracaoMs / 1000)} s!`)
  });
}

function iniciarAtencao() {
  esconderAreasJogo("#attentionArea");
  $("#attentionArea").classList.remove("hidden");
  $("#attentionArea").scrollIntoView({ behavior: "smooth", block: "start" });
  const perfil = perfilAtual();
  GFJogos.iniciarAtencao({
    segundos: perfil ? perfil.atencaoSegundos : 40,
    tamanho: perfil ? perfil.atencaoCelulas : 30,
    onFim: (r) => salvarJogo(r, "#attentionResult", "#attentionAgain",
      r.acertos === r.total
        ? `👀 Incrível! Você achou todas as ${r.total} letras "${r.alvo}"${r.erros ? ` (com ${r.erros} ${r.erros === 1 ? "erro" : "erros"})` : " sem nenhum erro"}.`
        : `⏰ Tempo esgotado! Você achou ${r.acertos} de ${r.total} letras "${r.alvo}". As que faltaram estão destacadas.`)
  });
}

$("#startMemory").addEventListener("click", iniciarMemoria);
$("#memoryAgain").addEventListener("click", iniciarMemoria);
$("#startAttention").addEventListener("click", iniciarAtencao);
$("#attentionAgain").addEventListener("click", iniciarAtencao);

// ---------------------------------------------------------------- gráficos de evolução

function desenharEvolucao(dias, alvos) {
  const labels = dias.map((d) => d.data);
  const comResp = dias.filter((d) => d.respostas > 0);
  const limite = state.crianca.configuracao.limiteDiarioMin;

  GFGraficos.linha($(alvos.taxa), {
    labels, valores: dias.map((d) => (d.respostas ? d.taxa : null)), max: 100, sufixo: "%",
    detalhe: (i) => dias[i].respostas
      ? `<span>${dias[i].taxa}% de acertos</span><span>${dias[i].acertos} de ${dias[i].respostas} respostas</span>`
      : "<span>Sem respostas neste dia</span>"
  });
  GFGraficos.barras($(alvos.uso), {
    labels, valores: dias.map((d) => d.minutosUso), referencia: limite, rotuloReferencia: `limite ${limite} min`, sufixo: "",
    detalhe: (i) => `<span>${dias[i].minutosUso} min de uso</span><span>${dias[i].minutosUso > limite ? "⚠️ acima do limite" : "dentro do limite"}</span>` +
      (dias[i].jogos ? `<span>${dias[i].jogos} ${dias[i].jogos === 1 ? "partida" : "partidas"} de jogos</span>` : "")
  });
  if (alvos.tempo) {
    GFGraficos.linha($(alvos.tempo), {
      labels, valores: dias.map((d) => (d.respostas ? d.tempoMedioSeg : null)), sufixo: " s",
      detalhe: (i) => dias[i].respostas ? `<span>${fmtNum(dias[i].tempoMedioSeg)} s por resposta</span>` : "<span>Sem respostas neste dia</span>"
    });
  }

  const totResp = comResp.reduce((a, d) => a + d.respostas, 0);
  const totAc = comResp.reduce((a, d) => a + d.acertos, 0);
  const usoDias = dias.filter((d) => d.minutosUso > 0);
  return {
    taxa: totResp ? Math.round((totAc * 100) / totResp) : 0,
    usoMedio: usoDias.length ? Math.round(usoDias.reduce((a, d) => a + d.minutosUso, 0) / usoDias.length) : 0,
    tempoMedio: totResp ? comResp.reduce((a, d) => a + d.tempoMedioSeg * d.respostas, 0) / totResp : 0
  };
}

async function carregarEvolucao() {
  const id = state.crianca.id;
  try {
    const dias = await API.evolucao(state.evolDias);
    if (!state.crianca || state.crianca.id !== id) return;
    const r = desenharEvolucao(dias, { taxa: "#chartTaxa", uso: "#chartUso", tempo: "#chartTempo" });
    setText("#evolTaxaResumo", `${r.taxa}% no período`);
    setText("#evolUsoResumo", `${r.usoMedio} min/dia em média`);
    setText("#evolTempoResumo", `${fmtNum(r.tempoMedio)} s em média`);
  } catch (e) { toast(mensagemErro(e)); }
}

$("#evolPeriodo").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-dias]");
  if (!b) return;
  $$("#evolPeriodo button").forEach((x) => x.classList.toggle("on", x === b));
  state.evolDias = Number(b.dataset.dias);
  carregarEvolucao();
});

// ---------------------------------------------------------------- conquistas

async function carregarConquistas() {
  try {
    const lista = await API.conquistas();
    const feitas = lista.filter((c) => c.conquistada).length;
    setText("#conqTotal", `${feitas} de ${lista.length} medalhas conquistadas`);
    setBar("#conqBar", (feitas * 100) / lista.length);
    $("#medalGrid").innerHTML = lista.map((c) => `
      <article class="medal ${c.conquistada ? "ganha" : "bloq"}">
        <div class="medal-icon">${c.emoji}</div>
        <h3>${escapeHtml(c.titulo)}</h3>
        <p>${escapeHtml(c.descricao)}</p>
        ${c.conquistada ? '<span class="pill success">Conquistada ✓</span>'
          : `<div class="progress-line mini"><span style="width:${Math.round((c.atual * 100) / c.meta)}%"></span></div><small>${c.atual} de ${c.meta}</small>`}
      </article>`).join("");
  } catch (e) { toast(mensagemErro(e)); }
}

// ---------------------------------------------------------------- relatório

const STATUS_REL = { dominado: "✅ Dominado", atual: "▶️ Em foco", reforco: "🔁 Reforço", praticando: "✏️ Praticando", disponivel: "🔓 Liberado", bloqueado: "🔒 Bloqueado" };
const dataBR = (iso) => iso.split("-").reverse().join("/");

async function carregarRelatorio() {
  const box = $("#relatorioConteudo");
  const id = state.crianca.id;
  box.innerHTML = '<p class="muted">Carregando…</p>';
  try {
    const r = await API.relatorio(state.relDias);
    if (!state.crianca || state.crianca.id !== id) return;
    const t = r.trilha;
    const conq = r.conquistas.filter((c) => c.conquistada);
    box.innerHTML = `
      <header class="rel-head">
        <div class="brand"><img class="brand-logo" src="img/logo-icone.png" alt=""><div><strong>GuiaFoco</strong><span>Relatório de acompanhamento</span></div></div>
        <div class="rel-periodo"><strong>${dataBR(r.de)} a ${dataBR(r.ate)}</strong><span>Gerado em ${r.geradoEm}</span></div>
      </header>
      <div class="rel-crianca"><div class="child-avatar small">👧</div><div><h2>${escapeHtml(r.crianca)}</h2><p>${r.idade} anos · ${escapeHtml(r.serie)} · Responsável: ${escapeHtml(r.responsavel)}</p></div>
        <div class="rel-nivel"><span>Nível</span><strong>${escapeHtml(t.nivel)}</strong><small>${t.progresso}% da trilha</small></div></div>
      <div class="rel-kpis">
        <div><span>Dias com atividade</span><strong>${r.diasAtivos}</strong></div>
        <div><span>Sessões</span><strong>${r.sessoes}</strong></div>
        <div><span>Tempo de tela</span><strong>${fmtMin(r.minutosUso)}</strong><small>média ${r.mediaMinutosDia} min/dia</small></div>
        <div><span>Dentro do limite</span><strong>${r.diasDentroDoLimite}/${r.dias.filter((d) => d.minutosUso > 0).length}</strong><small>limite ${r.limiteDiarioMin} min</small></div>
        <div><span>Respostas</span><strong>${r.respostas}</strong></div>
        <div><span>Taxa de acertos</span><strong>${r.taxaAcertos}%</strong></div>
        <div><span>Tempo de resposta</span><strong>${fmtNum(r.tempoMedioSeg)} s</strong></div>
        <div><span>Jogos · Pontos</span><strong>${r.partidasJogos} · ${r.pontosPeriodo}</strong></div>
      </div>
      <div class="rel-charts">
        <div><h3>Taxa de acertos por dia</h3><div class="chart" id="relChartTaxa"></div></div>
        <div><h3>Minutos de uso por dia</h3><div class="chart" id="relChartUso"></div></div>
      </div>
      <h3>Recomendação da IA</h3>
      <div class="recommendation"><div class="recommend-icon">✦</div><div><strong>${escapeHtml(t.recomendacao.titulo)}</strong><p>${escapeHtml(t.recomendacao.texto)}</p></div></div>
      <h3>Habilidades da trilha</h3>
      <table class="rel-tabela"><thead><tr><th>Etapa</th><th>Habilidade</th><th>Situação</th><th>Respostas</th><th>Acertos recentes</th></tr></thead><tbody>
        ${t.nos.map((n) => `<tr class="${n.status}"><td>${escapeHtml(n.etapa)}</td><td>${escapeHtml(n.emoji)} ${escapeHtml(n.titulo)}</td><td>${STATUS_REL[n.status] || n.status}</td><td>${n.respostas}</td><td>${n.respostas ? n.taxaRecente + "%" : "—"}</td></tr>`).join("")}
      </tbody></table>
      ${r.nosDominados.length ? `<p class="rel-destaque">🌟 Habilidades dominadas e praticadas no período: <b>${r.nosDominados.map(escapeHtml).join(", ")}</b>.</p>` : ""}
      <h3>Conquistas (${conq.length} de ${r.conquistas.length})</h3>
      <div class="rel-medalhas">${conq.length ? conq.map((c) => `<span title="${escapeHtml(c.descricao)}">${c.emoji} ${escapeHtml(c.titulo)}</span>`).join("") : '<span class="muted">Nenhuma medalha ainda.</span>'}</div>
      <footer class="rel-rodape">GuiaFoco · Prova de conceito acadêmica · Dados fictícios (LGPD) · Rota calculada pelo algoritmo A* sobre o grafo de habilidades.</footer>`;
    desenharEvolucao(r.dias, { taxa: "#relChartTaxa", uso: "#relChartUso" });
  } catch (e) {
    box.innerHTML = '<p class="muted">Não foi possível gerar o relatório.</p>';
    toast(mensagemErro(e));
  }
}

$("#relPeriodo").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-dias]");
  if (!b) return;
  $$("#relPeriodo button").forEach((x) => x.classList.toggle("on", x === b));
  state.relDias = Number(b.dataset.dias);
  carregarRelatorio();
});

$("#printBtn").addEventListener("click", () => {
  document.body.classList.add("print-rel");
  window.print();
});
window.addEventListener("afterprint", () => document.body.classList.remove("print-rel"));

// ---------------------------------------------------------------- várias crianças

async function trocarCrianca(id) {
  const nova = state.criancas.find((c) => c.id === id);
  if (!nova || (state.crianca && nova.id === state.crianca.id)) return;
  try { await API.encerrarSessao(); } catch (e) { /* ignora */ }
  const pagina = ($(".page.active") || {}).id || "page-dashboard";
  limparPainel();
  state.crianca = nova;
  API.selecionarCrianca(id);
  aplicarAcessibilidade(nova.configuracao);
  renderPerfil();
  try { await API.iniciarSessao(); } catch (e) { /* ignora */ }
  iniciarMonitor();
  await carregarPainel();
  showPage(pagina.replace("page-", ""));
  toast(`Acompanhando ${nova.nome}.`);
}

$("#childSelect").addEventListener("change", (e) => trocarCrianca(Number(e.target.value)));

$("#addChildBtn").addEventListener("click", () => {
  $("#newChildForm").reset();
  $("#childModal").classList.remove("hidden");
  $("#ncNome").focus();
});
$("#childModalClose").addEventListener("click", () => $("#childModal").classList.add("hidden"));

$("#newChildForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const btn = e.submitter || $("#newChildForm button[type=submit]");
  comBotao(btn, async () => {
    const base = state.crianca ? state.crianca.configuracao : {};
    const nova = await API.criarCrianca({
      nome: $("#ncNome").value.trim(),
      idade: Number($("#ncIdade").value),
      serie: $("#ncSerie").value,
      tempoTelaEstimadoHoras: Number($("#ncTempo").value),
      configuracao: {
        ...base, preferencias: base.preferencias || [],
        limiteDiarioMin: Number($("#ncLimite").value),
        inicioPermitido: $("#ncInicio").value || "18:00",
        fimPermitido: $("#ncFim").value || "21:00"
      }
    });
    state.criancas.push(nova);
    $("#childModal").classList.add("hidden");
    await trocarCrianca(nova.id);
  });
});

$("#editChildForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const btn = e.submitter || $("#editChildForm button[type=submit]");
  comBotao(btn, async () => {
    const c = state.crianca;
    const atualizada = await API.atualizarCrianca(c.id, {
      nome: $("#editNome").value.trim(),
      idade: Number($("#editIdade").value),
      serie: $("#editSerie").value.trim(),
      tempoTelaEstimadoHoras: Number($("#editTempo").value)
    });
    Object.assign(c, { nome: atualizada.nome, idade: atualizada.idade, serie: atualizada.serie, tempoTelaEstimadoHoras: atualizada.tempoTelaEstimadoHoras });
    const cfg = { limiteDiarioMin: Number($("#editLimite").value), inicioPermitido: $("#editInicio").value, fimPermitido: $("#editFim").value };
    Object.assign(c.configuracao, cfg);
    await API.salvarConfiguracoes(c.id, { ...c.configuracao });
    renderPerfil();
    carregarPainel();
    toast("Dados da criança atualizados.");
  });
});

let confirmarExclusao = 0;
$("#deleteChildBtn").addEventListener("click", (e) => {
  const btn = e.currentTarget;
  if (state.criancas.length <= 1) { toast("A conta precisa ter pelo menos uma criança."); return; }
  if (Date.now() - confirmarExclusao > 4000) {
    confirmarExclusao = Date.now();
    btn.textContent = "Clique de novo para confirmar";
    setTimeout(() => { btn.textContent = "Excluir criança"; }, 4000);
    return;
  }
  confirmarExclusao = 0;
  comBotao(btn, async () => {
    const c = state.crianca;
    try { await API.encerrarSessao(); } catch (_) { /* ignora */ }
    await API.excluirCrianca(c.id);
    state.criancas = state.criancas.filter((x) => x.id !== c.id);
    state.crianca = null;
    btn.textContent = "Excluir criança";
    await trocarCrianca(state.criancas[0].id);
    toast(`Os dados de ${c.nome} foram excluídos.`);
  });
});

// ---------------------------------------------------------------- início

(async function iniciar() {
  if (!API.isLogged()) { mostrarLogin(); return; }
  try {
    await entrar(await API.me());
  } catch (e) {
    API.logout();
    mostrarLogin();
    if (e instanceof API.ApiError && e.status === 0) toast(mensagemErro(e));
  }
})();
