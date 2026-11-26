using GuiaFoco.Api.Data;
using GuiaFoco.Api.Dtos;
using GuiaFoco.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GuiaFoco.Api.Services;

/// <summary>Gráficos de evolução, conquistas (medalhas) e relatório semanal.</summary>
public class PainelService
{
    private const int MaxSessaoAbertaMin = 180;

    private readonly AppDbContext _db;
    private readonly RelogioLocal _relogio;
    private readonly MetricasService _metricas;
    private readonly MotorTrilha _motor;

    public PainelService(AppDbContext db, RelogioLocal relogio, MetricasService metricas, MotorTrilha motor)
    {
        _db = db;
        _relogio = relogio;
        _metricas = metricas;
        _motor = motor;
    }

    // ------------------------------------------------------------------
    // Evolução diária
    // ------------------------------------------------------------------
    public async Task<List<DiaEvolucaoDto>> EvolucaoAsync(Crianca c, int dias)
    {
        dias = Math.Clamp(dias, 1, 90);
        var hoje = _relogio.AgoraLocal.Date;
        var primeiro = hoje.AddDays(-(dias - 1));
        var desdeUtc = _relogio.LocalParaUtc(primeiro).AddDays(-1);
        var agora = DateTime.UtcNow;

        var respostas = await _db.Respostas.AsNoTracking()
            .Where(r => r.CriancaId == c.Id && r.RespondidoEm >= desdeUtc).ToListAsync();
        var sessoes = await _db.Sessoes.AsNoTracking()
            .Where(s => s.CriancaId == c.Id && s.InicioEm >= desdeUtc).ToListAsync();
        var jogos = await _db.Jogos.AsNoTracking()
            .Where(j => j.CriancaId == c.Id && j.ConcluidoEm >= desdeUtc).ToListAsync();

        var lista = new List<DiaEvolucaoDto>();
        for (var d = primeiro; d <= hoje; d = d.AddDays(1))
        {
            var dia = d;
            var rs = respostas.Where(r => _relogio.ParaLocal(r.RespondidoEm).Date == dia).ToList();
            var js = jogos.Where(j => _relogio.ParaLocal(j.ConcluidoEm).Date == dia).ToList();
            var minutos = sessoes.Where(s => _relogio.ParaLocal(s.InicioEm).Date == dia)
                .Sum(s => DuracaoMin(s, agora));
            var acertos = rs.Count(r => r.Acertou);

            lista.Add(new DiaEvolucaoDto(
                dia.ToString("yyyy-MM-dd"), rs.Count, acertos,
                rs.Count > 0 ? (int)Math.Round(acertos * 100.0 / rs.Count) : 0,
                rs.Count > 0 ? Math.Round(rs.Average(r => r.TempoRespostaMs) / 1000.0, 1) : 0,
                (int)Math.Round(minutos),
                rs.Sum(r => r.PontosGanhos) + js.Sum(j => j.Pontos),
                js.Count));
        }
        return lista;
    }

    private static double DuracaoMin(SessaoUso s, DateTime agora)
    {
        var fim = s.FimEm ?? agora;
        var min = (fim - s.InicioEm).TotalMinutes;
        return s.FimEm == null && min > MaxSessaoAbertaMin ? 0 : Math.Max(0, min);
    }

    // ------------------------------------------------------------------
    // Conquistas (calculadas a partir dos dados; não precisam de tabela)
    // ------------------------------------------------------------------
    public async Task<List<ConquistaDto>> ConquistasAsync(Crianca c, MotorTrilha.Resultado? trilha = null)
    {
        trilha ??= await _motor.CalcularAsync(c);
        var cfg = c.Configuracao ?? await _db.Configuracoes.AsNoTracking().FirstAsync(x => x.CriancaId == c.Id);

        var respostas = await _db.Respostas.AsNoTracking().Where(r => r.CriancaId == c.Id)
            .OrderBy(r => r.RespondidoEm).Select(r => new { r.Acertou, r.RespondidoEm }).ToListAsync();
        var jogos = await _db.Jogos.AsNoTracking().Where(j => j.CriancaId == c.Id)
            .Select(j => new { j.Tipo, j.Erros, j.Acertos }).ToListAsync();
        var sessoes = await _db.Sessoes.AsNoTracking().Where(s => s.CriancaId == c.Id && s.FimEm != null)
            .Select(s => new { s.InicioEm, s.FimEm }).ToListAsync();

        var acertos = respostas.Count(r => r.Acertou);
        int maiorSequencia = 0, seq = 0;
        foreach (var r in respostas) { seq = r.Acertou ? seq + 1 : 0; maiorSequencia = Math.Max(maiorSequencia, seq); }

        var diasAtivos = respostas.Select(r => _relogio.ParaLocal(r.RespondidoEm).Date)
            .Concat(sessoes.Select(s => _relogio.ParaLocal(s.InicioEm).Date)).Distinct().Count();
        var diasNoLimite = sessoes.GroupBy(s => _relogio.ParaLocal(s.InicioEm).Date)
            .Count(g => g.Sum(s => (s.FimEm!.Value - s.InicioEm).TotalMinutes) <= cfg.LimiteDiarioMin);

        (int Dom, int Total) Etapa(string etapa)
        {
            var nos = trilha.Estados.Where(e => e.No.Etapa == etapa).ToList();
            return (nos.Count(e => e.Dominado), Math.Max(1, nos.Count));
        }

        var vog = Etapa("Vogais"); var con = Etapa("Consoantes"); var sil = Etapa("Sílabas"); var pal = Etapa("Palavras");

        ConquistaDto C(string cod, string titulo, string desc, string emoji, int atual, int meta) =>
            new(cod, titulo, desc, emoji, atual >= meta, Math.Min(atual, meta), meta);

        return new List<ConquistaDto>
        {
            C("primeiro_acerto", "Primeiro acerto", "Acertar a primeira pergunta.", "🌱", acertos, 1),
            C("acertos_25", "Estrela da leitura", "Somar 25 acertos.", "⭐", acertos, 25),
            C("acertos_100", "Super leitor(a)", "Somar 100 acertos.", "🌟", acertos, 100),
            C("sequencia_5", "Em chamas", "Acertar 5 perguntas seguidas.", "🔥", maiorSequencia, 5),
            C("pontos_500", "Colecionador(a) de pontos", "Juntar 500 pontos.", "🏆", c.Pontos, 500),
            C("vogais", "Mestre das vogais", "Dominar todas as vogais da trilha.", "🅰️", vog.Dom, vog.Total),
            C("consoantes", "Caçador(a) de consoantes", "Dominar todas as consoantes da trilha.", "👄", con.Dom, con.Total),
            C("silabas", "Construtor(a) de sílabas", "Dominar todas as sílabas da trilha.", "🧱", sil.Dom, sil.Total),
            C("leitor", "Leitor(a) GuiaFoco", "Concluir a etapa de palavras.", "📖", pal.Dom, pal.Total),
            C("memoria", "Memória de elefante", "Completar 3 partidas de Memória.", "🐘", jogos.Count(j => j.Tipo == "Memoria"), 3),
            C("atencao", "Olhos de águia", "Terminar uma partida de Atenção sem erros.", "🦅", jogos.Count(j => j.Tipo == "Atencao" && j.Erros == 0 && j.Acertos > 0), 1),
            C("persistente", "Persistente", "Praticar em 5 dias diferentes.", "💪", diasAtivos, 5),
            C("limite", "Tempo bem usado", "Respeitar o limite diário em 5 dias.", "⏰", diasNoLimite, 5),
        };
    }

    // ------------------------------------------------------------------
    // Relatório semanal
    // ------------------------------------------------------------------
    public async Task<RelatorioDto> RelatorioAsync(Crianca c, int dias)
    {
        dias = Math.Clamp(dias, 1, 31);
        var resp = await _db.Responsaveis.AsNoTracking().FirstAsync(r => r.Id == c.ResponsavelId);
        var cfg = c.Configuracao ?? await _db.Configuracoes.AsNoTracking().FirstAsync(x => x.CriancaId == c.Id);

        var evolucao = await EvolucaoAsync(c, dias);
        var primeiroLocal = DateTime.Parse(evolucao[0].Data);
        var desdeUtc = _relogio.LocalParaUtc(primeiroLocal);

        var sessoes = await _db.Sessoes.AsNoTracking().Where(s => s.CriancaId == c.Id && s.InicioEm >= desdeUtc).ToListAsync();
        var respostas = await _db.Respostas.AsNoTracking().Where(r => r.CriancaId == c.Id && r.RespondidoEm >= desdeUtc).ToListAsync();

        var trilhaRes = await _metricas.TrilhaAsync(c);
        var trilha = _motor.ParaDto(trilhaRes);
        var conquistas = await ConquistasAsync(c, trilhaRes);

        // Nós cujo domínio foi alcançado dentro do período.
        var dominadosNoPeriodo = trilhaRes.Estados
            .Where(e => e.Dominado && e.Respostas.Count > 0 && e.Respostas[^1].Em >= desdeUtc)
            .Select(e => e.No.Titulo).ToList();

        var diasAtivos = evolucao.Count(d => d.MinutosUso > 0 || d.Respostas > 0 || d.Jogos > 0);
        var minutos = evolucao.Sum(d => d.MinutosUso);
        var acertos = respostas.Count(r => r.Acertou);

        return new RelatorioDto(
            c.Nome, c.Idade, c.Serie, resp.Nome,
            evolucao[0].Data, evolucao[^1].Data, _relogio.AgoraLocal.ToString("dd/MM/yyyy HH:mm"),
            diasAtivos, sessoes.Count, minutos, diasAtivos > 0 ? minutos / diasAtivos : 0,
            cfg.LimiteDiarioMin, evolucao.Count(d => d.MinutosUso > 0 && d.MinutosUso <= cfg.LimiteDiarioMin),
            respostas.Count, respostas.Count > 0 ? (int)Math.Round(acertos * 100.0 / respostas.Count) : 0,
            respostas.Count > 0 ? Math.Round(respostas.Average(r => r.TempoRespostaMs) / 1000.0, 1) : 0,
            sessoes.Sum(s => s.IntervencoesExibidas), evolucao.Sum(d => d.Jogos), evolucao.Sum(d => d.Pontos),
            dominadosNoPeriodo, evolucao, trilha, conquistas);
    }
}
