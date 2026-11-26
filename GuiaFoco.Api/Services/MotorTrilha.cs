using System.Globalization;
using GuiaFoco.Api.Data;
using GuiaFoco.Api.Dtos;
using GuiaFoco.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GuiaFoco.Api.Services;

/// <summary>
/// Motor de IA heurística do GuiaFoco.
///
/// 1. O conteúdo é um GRAFO: cada vértice é uma habilidade (vogais, consoantes, sílabas,
///    palavras) e cada aresta de "avanço" liga um pré-requisito à habilidade seguinte, com um custo.
/// 2. O grafo é guardado numa MATRIZ DE ADJACÊNCIA M[i,j] (∞ quando não há aresta).
/// 3. O algoritmo A* calcula a rota de menor custo do início (VOG1) até a meta (PAL3).
///    O custo de entrar num nó é ajustado pelo desempenho da criança:
///       custo(u,v) = base(u,v) × (v dominado ? 0,25 : 1) + dificuldade + fadiga
///    e a heurística h(v) = (menor nº de passos até a meta) × 0,25 nunca superestima o custo real
///    (heurística admissível), então o A* sempre encontra a rota ótima.
/// 4. Regras de negócio:
///    RN04 – a criança domina um nó com ≥ 80% de acertos nas últimas 10 respostas → avança.
///    RN03 – 2 erros seguidos (ou respostas muito lentas) no nó atual → volta para o
///           pré-requisito (aresta de reforço) até acertar 3 vezes, e depois retoma.
/// 5. Adaptação pela idade (PerfilIdade): limite de lentidão, peso da fadiga e teste de nivelamento.
/// </summary>
public class MotorTrilha
{
    private static readonly CultureInfo Pt = new("pt-BR");
    private const double FatorDominado = 0.25;

    private readonly AppDbContext _db;
    public int Janela { get; }
    public double Dominio { get; }
    public int ErrosReforco { get; }
    public int LatenciaMs { get; }   // valor padrão; cada criança usa o do seu PerfilIdade
    public int AcertosSaidaReforco { get; }

    public MotorTrilha(AppDbContext db, IConfiguration cfg)
    {
        _db = db;
        Janela = cfg.GetValue("Motor:Janela", 10);
        Dominio = cfg.GetValue("Motor:Dominio", 0.8);
        ErrosReforco = cfg.GetValue("Motor:ErrosReforco", 2);
        LatenciaMs = cfg.GetValue("Motor:LatenciaMs", 8000);
        AcertosSaidaReforco = cfg.GetValue("Motor:AcertosSaidaReforco", 3);
    }

    // ---------------------------------------------------------------------
    // Tipos internos
    // ---------------------------------------------------------------------

    public record RespostaNo(DateTime Em, bool Acertou, int TempoMs);

    public class EstadoNo
    {
        public NoTrilha No { get; init; } = null!;
        public List<RespostaNo> Respostas { get; init; } = new();
        public bool Dominado { get; set; }
        public bool Disponivel { get; set; }
        public int TaxaRecente { get; set; }
        public int Perguntas { get; set; }
    }

    public class Resultado
    {
        public List<EstadoNo> Estados { get; init; } = new();
        public List<ArestaTrilha> Arestas { get; init; } = new();
        public double?[,] Matriz { get; init; } = new double?[0, 0];
        public List<string> Caminho { get; set; } = new();
        public double CustoTotal { get; set; }
        public List<string> Explorados { get; set; } = new();
        public EstadoNo? Alvo { get; set; }
        public EstadoNo? Atividade { get; set; }
        public string Modo { get; set; } = "avanco";
        public string Motivo { get; set; } = "";
        public int Progresso { get; set; }
        public string Nivel { get; set; } = "Inicial";
        public RecomendacaoDto Recomendacao { get; set; } = null!;
        public PerfilIdade Perfil { get; set; } = null!;
        public List<string> Nivelados { get; set; } = new();
    }

    /// <summary>Formato gravado em criancas.nivelamento: "VOG1,VOG2@2026-11-25T22:30:00Z" (etapas puladas @ quando o teste terminou).</summary>
    public static (List<string> Codigos, DateTime? Em) ParseNivelamento(string? s)
    {
        if (string.IsNullOrWhiteSpace(s)) return (new(), null);
        var partes = s.Split('@');
        var codigos = partes[0].Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();
        DateTime? em = partes.Length > 1 && DateTime.TryParse(partes[1], null, System.Globalization.DateTimeStyles.AdjustToUniversal | System.Globalization.DateTimeStyles.AssumeUniversal, out var d)
            ? DateTime.SpecifyKind(d, DateTimeKind.Utc) : null;
        return (codigos, em);
    }

    public static string MontarNivelamento(IEnumerable<string> codigos, DateTime em) =>
        string.Join(",", codigos) + "@" + em.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss.fffffffZ");

    // ---------------------------------------------------------------------
    // Cálculo principal
    // ---------------------------------------------------------------------

    /// <param name="fadiga">0 a 1 — proporção do tempo de sessão já usado (aumenta o custo de nós difíceis).</param>
    public async Task<Resultado> CalcularAsync(Crianca crianca, double fadiga = 0)
    {
        var criancaId = crianca.Id;
        var perfil = PerfilIdade.Para(crianca.Idade);
        var (nivelados, nivelamentoEm) = ParseNivelamento(crianca.Nivelamento);
        var nos = await _db.Nos.AsNoTracking().OrderBy(n => n.Ordem).ToListAsync();
        var arestas = await _db.Arestas.AsNoTracking().ToListAsync();
        var qtdPerguntas = await _db.Perguntas.AsNoTracking().Where(p => p.NoId != null)
            .GroupBy(p => p.NoId!.Value).Select(g => new { g.Key, Qtd = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Qtd);

        var respostas = await _db.Respostas.AsNoTracking()
            .Where(r => r.CriancaId == criancaId && r.Pergunta.NoId != null)
            .OrderBy(r => r.RespondidoEm)
            .Select(r => new { NoId = r.Pergunta.NoId!.Value, r.RespondidoEm, r.Acertou, r.TempoRespostaMs })
            .ToListAsync();

        var estados = nos.Select(n => new EstadoNo
        {
            No = n,
            Respostas = respostas.Where(r => r.NoId == n.Id).Select(r => new RespostaNo(r.RespondidoEm, r.Acertou, r.TempoRespostaMs)).ToList(),
            Perguntas = qtdPerguntas.GetValueOrDefault(n.Id)
        }).ToList();

        var idx = estados.Select((e, i) => (e.No.Id, i)).ToDictionary(x => x.Id, x => x.i);
        var n = estados.Count;
        var avanco = arestas.Where(a => a.Tipo == "avanco").ToList();

        // Matriz de adjacência (custos base das arestas de avanço).
        var matriz = new double?[n, n];
        foreach (var a in avanco) matriz[idx[a.OrigemId], idx[a.DestinoId]] = a.Custo;

        // RN04 — domínio de cada nó.
        foreach (var e in estados)
        {
            var ult = e.Respostas.TakeLast(Janela).ToList();
            e.TaxaRecente = ult.Count == 0 ? 0 : (int)Math.Round(ult.Count(r => r.Acertou) * 100.0 / ult.Count);
            e.Dominado = ult.Count >= Janela && ult.Count(r => r.Acertou) >= Math.Ceiling(Dominio * Janela);
            // Nivelamento: a etapa que a criança já sabia conta como dominada,
            // a não ser que ela passe a errar muito nela (aí volta a ser praticada).
            if (!e.Dominado && nivelados.Contains(e.No.Codigo))
                e.Dominado = !(e.Respostas.Count >= 3 && e.TaxaRecente < 50);
        }

        // Início = nó sem pré-requisito; meta = nó sem sucessor.
        var inicio = Enumerable.Range(0, n).FirstOrDefault(j => Enumerable.Range(0, n).All(i => matriz[i, j] == null));
        var meta = Enumerable.Range(0, n).LastOrDefault(i => Enumerable.Range(0, n).All(j => matriz[i, j] == null));

        // Disponível: é o início ou tem algum pré-requisito dominado.
        for (var j = 0; j < n; j++)
            estados[j].Disponivel = j == inicio || Enumerable.Range(0, n).Any(i => matriz[i, j] != null && estados[i].Dominado);

        var res = new Resultado { Estados = estados, Arestas = arestas, Matriz = matriz, Perfil = perfil, Nivelados = nivelados };
        if (n == 0) { res.Recomendacao = new RecomendacaoDto("Inicial", "Trilha indisponível", "O grafo da trilha ainda não foi carregado."); return res; }

        // ---------------- A* ----------------
        var (caminho, custo, explorados) = AEstrela(matriz, estados, inicio, meta, Math.Clamp(fadiga, 0, 1) * perfil.FatorFadiga);
        res.Caminho = caminho.Select(i => estados[i].No.Codigo).ToList();
        res.CustoTotal = Math.Round(custo, 2);
        res.Explorados = explorados.Select(i => estados[i].No.Codigo).ToList();
        res.Progresso = (int)Math.Round(estados.Count(e => e.Dominado) * 100.0 / n);

        // Próxima habilidade = primeiro nó da rota que ainda não foi dominado.
        var posAlvo = caminho.FindIndex(i => !estados[i].Dominado);
        var concluida = posAlvo < 0;
        var alvo = concluida ? estados[meta] : estados[caminho[posAlvo]];
        res.Alvo = alvo;
        res.Atividade = alvo;
        res.Nivel = alvo.No.Etapa switch { "Vogais" => "Inicial", "Palavras" => "Avançado", _ => "Intermediário" };

        // ---------------- RN03 (reforço) ----------------
        // RN03 não usa as respostas do teste de nivelamento (ali a criança ainda está sendo avaliada).
        var gatilho = GatilhoReforco(alvo.Respostas.Where(r => nivelamentoEm == null || r.Em > nivelamentoEm).ToList(), perfil.LatenciaMs);
        EstadoNo? previo = posAlvo > 0 ? estados[caminho[posAlvo - 1]] : null;

        if (crianca.Nivelamento == null && perfil.NosNivelamento.Count > 0 && respostas.Count == 0)
        {
            res.Modo = "nivelamento";
            res.Motivo = $"Primeira vez na trilha: um teste curto ({perfil.NosNivelamento.Count * 2} perguntas) descobre o que a criança já sabe, para ela não começar do zero.";
        }
        else if (concluida)
        {
            res.Modo = "revisao";
            res.Motivo = "Todas as habilidades da trilha foram dominadas. As atividades agora são de revisão.";
        }
        else if (gatilho != null)
        {
            var (motivo, momento) = gatilho.Value;
            if (previo != null)
            {
                var acertosDepois = previo.Respostas.Count(r => r.Em > momento && r.Acertou);
                if (acertosDepois < AcertosSaidaReforco)
                {
                    res.Modo = "reforco";
                    res.Atividade = previo;
                    res.Motivo = $"RN03: {motivo} em \"{alvo.No.Titulo}\". Voltando ao pré-requisito \"{previo.No.Titulo}\" " +
                                 $"({acertosDepois}/{AcertosSaidaReforco} acertos para retomar).";
                }
                else
                {
                    res.Motivo = $"Reforço concluído em \"{previo.No.Titulo}\". Retomando \"{alvo.No.Titulo}\".";
                }
            }
            else
            {
                res.Modo = "reforco";
                res.Motivo = $"RN03: {motivo} em \"{alvo.No.Titulo}\". Como é a primeira etapa, as atividades ficam mais curtas e com dicas.";
            }
        }
        else
        {
            var faltam = Math.Max(0, Janela - alvo.Respostas.Count);
            res.Motivo = alvo.Respostas.Count == 0
                ? $"Próxima habilidade da rota: \"{alvo.No.Titulo}\"."
                : $"Praticando \"{alvo.No.Titulo}\": {alvo.TaxaRecente}% de acertos recentes" +
                  (faltam > 1 ? $" (faltam {faltam} respostas para avaliar o domínio)."
                   : faltam == 1 ? " (falta 1 resposta para avaliar o domínio)."
                   : $" (meta: {Dominio * 100:0}%).");
        }

        res.Recomendacao = MontarRecomendacao(res, respostas.Count);
        return res;
    }

    /// <summary>RN03: devolve o motivo e o momento do gatilho, ou null.</summary>
    public (string Motivo, DateTime Momento)? GatilhoReforco(List<RespostaNo> resp, int? latenciaMs = null)
    {
        var limite = latenciaMs ?? LatenciaMs;
        if (resp.Count >= ErrosReforco && resp.TakeLast(ErrosReforco).All(r => !r.Acertou))
            return ($"{ErrosReforco} erros seguidos", resp[^1].Em);

        if (resp.Count >= 3)
        {
            var ult = resp.TakeLast(3).ToList();
            if (ult.Average(r => r.TempoMs) > limite)
                return ($"tempo de resposta acima de {limite / 1000} s", resp[^1].Em);
        }
        return null;
    }

    /// <summary>Usado ao registrar uma resposta: informa se o nó acabou de ser dominado.</summary>
    public bool EstaDominado(IReadOnlyList<RespostaNo> resp)
    {
        var ult = resp.TakeLast(Janela).ToList();
        return ult.Count >= Janela && ult.Count(r => r.Acertou) >= Math.Ceiling(Dominio * Janela);
    }

    // ---------------------------------------------------------------------
    // A*
    // ---------------------------------------------------------------------

    private static (List<int> Caminho, double Custo, List<int> Explorados) AEstrela(
        double?[,] m, List<EstadoNo> estados, int inicio, int meta, double fadiga)
    {
        var n = estados.Count;

        // h(v) = menor número de passos até a meta × menor custo possível de um passo.
        var custoMinBase = Enumerable.Range(0, n).SelectMany(i => Enumerable.Range(0, n).Select(j => m[i, j]))
            .Where(c => c != null).Select(c => c!.Value).DefaultIfEmpty(1).Min();
        var passos = PassosAteMeta(m, n, meta);
        double H(int v) => passos[v] == int.MaxValue ? 0 : passos[v] * custoMinBase * FatorDominado;

        double Custo(int u, int v)
        {
            var e = estados[v];
            var c = m[u, v]!.Value * (e.Dominado ? FatorDominado : 1);
            if (!e.Dominado)
            {
                if (e.Respostas.Count >= 3 && e.TaxaRecente < 50) c += 0.5;   // nó em que a criança tem dificuldade
                c += fadiga * 0.3 * e.No.Dificuldade / 5.0;                    // cansaço pesa mais em nós difíceis
            }
            return c;
        }

        var g = Enumerable.Repeat(double.PositiveInfinity, n).ToArray();
        var veio = Enumerable.Repeat(-1, n).ToArray();
        var fechado = new bool[n];
        var explorados = new List<int>();
        var aberta = new PriorityQueue<int, double>();

        g[inicio] = 0;
        aberta.Enqueue(inicio, H(inicio));

        while (aberta.TryDequeue(out var u, out _))
        {
            if (fechado[u]) continue;
            fechado[u] = true;
            explorados.Add(u);
            if (u == meta) break;

            for (var v = 0; v < n; v++)
            {
                if (m[u, v] == null || fechado[v]) continue;
                var novo = g[u] + Custo(u, v);
                if (novo < g[v])
                {
                    g[v] = novo;
                    veio[v] = u;
                    aberta.Enqueue(v, novo + H(v));
                }
            }
        }

        var caminho = new List<int>();
        if (double.IsPositiveInfinity(g[meta])) return (new List<int> { inicio }, 0, explorados);
        for (var v = meta; v != -1; v = veio[v]) caminho.Insert(0, v);
        return (caminho, g[meta], explorados);
    }

    private static int[] PassosAteMeta(double?[,] m, int n, int meta)
    {
        var d = Enumerable.Repeat(int.MaxValue, n).ToArray();
        var fila = new Queue<int>();
        d[meta] = 0;
        fila.Enqueue(meta);
        while (fila.Count > 0)
        {
            var v = fila.Dequeue();
            for (var u = 0; u < n; u++)
                if (m[u, v] != null && d[u] == int.MaxValue) { d[u] = d[v] + 1; fila.Enqueue(u); }
        }
        return d;
    }

    // ---------------------------------------------------------------------
    // Texto da recomendação (mostrado ao responsável)
    // ---------------------------------------------------------------------

    private RecomendacaoDto MontarRecomendacao(Resultado r, int totalRespostas)
    {
        var titulos = r.Estados.ToDictionary(e => e.No.Codigo, e => e.No.Titulo);
        var rota = string.Join(" → ", r.Caminho.SkipWhile(c => r.Estados.First(e => e.No.Codigo == c).Dominado).Select(c => titulos[c]));
        var custo = r.CustoTotal.ToString("0.##", Pt);

        if (totalRespostas < 5)
            return new RecomendacaoDto(r.Nivel, $"Começar por \"{r.Atividade!.No.Titulo}\"",
                $"Ainda há poucas respostas registradas. O algoritmo A* começa pela primeira habilidade da trilha e ajusta a rota conforme a criança responde. Rota prevista: {rota}.");

        if (r.Modo == "nivelamento")
            return new RecomendacaoDto("Inicial", "Teste de nivelamento",
                $"{r.Motivo} Perfil: {r.Perfil.Faixa}. Etapas avaliadas: {string.Join(", ", r.Perfil.NosNivelamento.Select(c => titulos[c]))}.");

        return r.Modo switch
        {
            "reforco" => new RecomendacaoDto(r.Nivel, $"Reforço em \"{r.Atividade!.No.Titulo}\"",
                $"{r.Motivo} Assim a criança recupera a confiança antes de seguir. Rota até a meta (custo {custo}): {rota}."),
            "revisao" => new RecomendacaoDto("Avançado", "Trilha concluída! 🎉",
                "A criança dominou todas as habilidades do grafo (≥ 80% nas últimas 10 respostas de cada nó). Continue com revisões curtas e com os jogos de Memória e Atenção."),
            _ => new RecomendacaoDto(r.Nivel, $"Próxima habilidade: \"{r.Atividade!.No.Titulo}\"",
                $"{r.Motivo} O A* calculou a rota de menor custo até a meta (custo {custo}): {rota}. Ao atingir {Dominio * 100:0}% de acertos nas últimas {Janela} respostas, a criança avança (RN04); com {ErrosReforco} erros seguidos, volta ao pré-requisito (RN03).")
        };
    }

    // ---------------------------------------------------------------------
    // Conversão para DTO
    // ---------------------------------------------------------------------

    public TrilhaCompletaDto ParaDto(Resultado r)
    {
        var naRota = r.Caminho.ToHashSet();
        string Status(EstadoNo e) =>
            e.Dominado ? "dominado"
            : e == r.Atividade ? (r.Modo == "reforco" ? "reforco" : "atual")
            : e.Respostas.Count > 0 ? "praticando"
            : e.Disponivel ? "disponivel" : "bloqueado";

        var nos = r.Estados.Select(e => new NoTrilhaDto(
            e.No.Id, e.No.Codigo, e.No.Titulo, e.No.Etapa, e.No.Descricao, e.No.Emoji, e.No.Dificuldade,
            Status(e), e.Respostas.Count, e.TaxaRecente, e.Perguntas, naRota.Contains(e.No.Codigo),
            e.Disponivel || e.Dominado || e.Respostas.Count > 0)).ToList();

        var codigo = r.Estados.ToDictionary(e => e.No.Id, e => e.No.Codigo);
        var arestas = r.Arestas.Where(a => a.Tipo == "avanco")
            .Select(a => new ArestaDto(codigo[a.OrigemId], codigo[a.DestinoId], a.Custo)).ToList();

        var n = r.Estados.Count;
        var matriz = Enumerable.Range(0, n).Select(i => Enumerable.Range(0, n).Select(j => r.Matriz[i, j]).ToList()).ToList();

        return new TrilhaCompletaDto(
            nos, arestas,
            new MatrizDto(r.Estados.Select(e => e.No.Codigo).ToList(), matriz),
            new RotaDto(r.Caminho, r.CustoTotal, r.Explorados),
            r.Alvo?.No.Codigo, r.Atividade?.No.Codigo, r.Modo, r.Motivo, r.Progresso, r.Nivel, r.Recomendacao,
            new RegrasDto(Janela, (int)Math.Round(Dominio * 100), ErrosReforco, r.Perfil.LatenciaMs, AcertosSaidaReforco),
            r.Perfil, r.Nivelados);
    }
}
