using GuiaFoco.Api.Data;
using GuiaFoco.Api.Dtos;
using GuiaFoco.Api.Models;
using GuiaFoco.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GuiaFoco.Api.Controllers;

[Route("api/criancas")]
public class CriancasController : ApiBase
{
    private readonly MetricasService _metricas;
    private readonly MotorTrilha _motor;
    private readonly PainelService _painel;

    public CriancasController(AppDbContext db, MetricasService metricas, MotorTrilha motor, PainelService painel) : base(db)
    {
        _metricas = metricas;
        _motor = motor;
        _painel = painel;
    }

    [HttpGet]
    public async Task<ActionResult<List<CriancaDto>>> Listar()
    {
        var lista = await Db.Criancas.Include(c => c.Configuracao)
            .Where(c => c.ResponsavelId == ResponsavelId).OrderBy(c => c.Id).ToListAsync();
        return lista.Select(c => c.ToDto()).ToList();
    }

    [HttpPost]
    public async Task<ActionResult<CriancaDto>> Criar(NovaCriancaRequest req)
    {
        var c = new Crianca
        {
            ResponsavelId = ResponsavelId,
            Nome = req.Nome.Trim(),
            Idade = req.Idade,
            Serie = req.Serie.Trim(),
            TempoTelaEstimadoHoras = req.TempoTelaEstimadoHoras,
            Configuracao = new ConfiguracaoCrianca()
        };
        c.Configuracao.Aplicar(req.Configuracao);

        Db.Criancas.Add(c);
        await Db.SaveChangesAsync();
        return CreatedAtAction(nameof(Obter), new { id = c.Id }, c.ToDto());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<CriancaDto>> Obter(int id)
    {
        var c = await BuscarCrianca(id);
        return c == null ? NaoEncontrado() : c.ToDto();
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<CriancaDto>> Atualizar(int id, UpdateCriancaRequest req)
    {
        var c = await BuscarCrianca(id);
        if (c == null) return NaoEncontrado();

        c.Nome = req.Nome.Trim();
        c.Idade = req.Idade;
        c.Serie = req.Serie.Trim();
        c.TempoTelaEstimadoHoras = req.TempoTelaEstimadoHoras;
        await Db.SaveChangesAsync();
        return c.ToDto();
    }

    /// <summary>Tela Tempo de tela + Configurações (acessibilidade, intervenção, limites).</summary>
    [HttpPut("{id:int}/configuracoes")]
    public async Task<ActionResult<ConfiguracaoDto>> AtualizarConfiguracoes(int id, ConfiguracaoDto req)
    {
        var c = await BuscarCrianca(id);
        if (c == null) return NaoEncontrado();

        c.Configuracao.Aplicar(req);
        await Db.SaveChangesAsync();
        return c.Configuracao.ToDto();
    }

    /// <summary>Tela Início.</summary>
    [HttpGet("{id:int}/resumo")]
    public async Task<ActionResult<ResumoDto>> Resumo(int id)
    {
        var c = await BuscarCrianca(id);
        return c == null ? NaoEncontrado() : await _metricas.ResumoAsync(c);
    }

    /// <summary>Tela Desempenho (uso, desempenho, comportamento e recomendação).</summary>
    [HttpGet("{id:int}/desempenho")]
    public async Task<ActionResult<DesempenhoDto>> Desempenho(int id)
    {
        var c = await BuscarCrianca(id);
        return c == null ? NaoEncontrado() : await _metricas.DesempenhoAsync(c);
    }

    /// <summary>Tela Tempo de tela: uso do dia, limite e se deve exibir o aviso de pausa.</summary>
    [HttpGet("{id:int}/uso-hoje")]
    public async Task<ActionResult<UsoHojeDto>> UsoHoje(int id)
    {
        var c = await BuscarCrianca(id);
        return c == null ? NaoEncontrado() : await _metricas.UsoHojeAsync(c);
    }

    [HttpGet("{id:int}/recomendacao")]
    public async Task<ActionResult<RecomendacaoDto>> Recomendacao(int id)
    {
        var c = await BuscarCrianca(id);
        return c == null ? NaoEncontrado() : await _metricas.RecomendacaoAsync(c);
    }

    /// <summary>Exclui a criança e todos os dados dela (LGPD). A conta precisa manter pelo menos uma criança.</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Excluir(int id)
    {
        var c = await BuscarCrianca(id);
        if (c == null) return NaoEncontrado();
        if (await Db.Criancas.CountAsync(x => x.ResponsavelId == ResponsavelId) <= 1)
            return Problem(statusCode: 409, title: "A conta precisa ter pelo menos uma criança cadastrada.");

        Db.Respostas.RemoveRange(Db.Respostas.Where(r => r.CriancaId == id));
        Db.Jogos.RemoveRange(Db.Jogos.Where(j => j.CriancaId == id));
        Db.Sessoes.RemoveRange(Db.Sessoes.Where(s => s.CriancaId == id));
        Db.Criancas.Remove(c);
        await Db.SaveChangesAsync();
        return NoContent();
    }

    // ------------------------------------------------------------------
    // Versão 2: trilha adaptativa (grafo + A*), evolução, conquistas e relatório
    // ------------------------------------------------------------------

    /// <summary>Grafo da trilha com o status de cada nó, a matriz de adjacência e a rota calculada pelo A*.</summary>
    [HttpGet("{id:int}/trilha")]
    public async Task<ActionResult<TrilhaCompletaDto>> Trilha(int id)
    {
        var c = await BuscarCrianca(id);
        return c == null ? NaoEncontrado() : _motor.ParaDto(await _metricas.TrilhaAsync(c));
    }

    /// <summary>
    /// Próximas perguntas escolhidas pelo motor adaptativo (nó atual, reforço ou teste de nivelamento),
    /// já ajustadas à idade (nº de alternativas e de perguntas). Com ?no=CODIGO pratica um nó liberado.
    /// </summary>
    [HttpGet("{id:int}/atividade")]
    public async Task<ActionResult<AtividadeDto>> Atividade(int id, [FromQuery] string? no, [FromQuery] int? quantidade)
    {
        var c = await BuscarCrianca(id);
        if (c == null) return NaoEncontrado();

        var res = await _metricas.TrilhaAsync(c);
        var dto = _motor.ParaDto(res);
        var perfil = res.Perfil;
        var modo = res.Modo;
        var motivo = res.Motivo;
        var estado = res.Atividade!;

        if (!string.IsNullOrWhiteSpace(no))
        {
            var escolhido = res.Estados.FirstOrDefault(e => e.No.Codigo.Equals(no, StringComparison.OrdinalIgnoreCase));
            if (escolhido == null) return NaoEncontrado("Etapa não encontrada.");
            var noDto = dto.Nos.First(n => n.Codigo == escolhido.No.Codigo);
            if (!noDto.Liberado) return Problem(statusCode: 409, title: "Esta etapa ainda está bloqueada. Complete as anteriores primeiro.");
            if (escolhido != estado || modo == "nivelamento")
            {
                estado = escolhido;
                modo = escolhido.Dominado ? "revisao" : "pratica";
                motivo = escolhido.Dominado ? $"Revisão de \"{escolhido.No.Titulo}\"." : $"Prática livre de \"{escolhido.No.Titulo}\".";
            }
        }

        List<Pergunta> sorteadas;
        if (modo == "nivelamento")
        {
            // 2 perguntas de cada etapa avaliada, em ordem de dificuldade.
            var codigos = perfil.NosNivelamento;
            var todas = await Db.Perguntas.AsNoTracking().Include(p => p.Opcoes).Include(p => p.No)
                .Where(p => p.No != null && codigos.Contains(p.No.Codigo)).ToListAsync();
            sorteadas = codigos.SelectMany(cod => todas.Where(p => p.No!.Codigo == cod).OrderBy(_ => Random.Shared.Next()).Take(2)).ToList();
        }
        else
        {
            var qtd = Math.Clamp(quantidade ?? perfil.PerguntasPorRodada, 1, 10);
            if (modo == "reforco") qtd = Math.Min(qtd, 3); // RN03: atividades mais curtas

            var acertadasRecentes = (await Db.Respostas.AsNoTracking()
                .Where(r => r.CriancaId == c.Id && r.Acertou && r.Pergunta.NoId == estado.No.Id)
                .OrderByDescending(r => r.RespondidoEm).Take(8).Select(r => r.PerguntaId).ToListAsync()).ToHashSet();

            var perguntas = await Db.Perguntas.AsNoTracking().Include(p => p.Opcoes).Include(p => p.No)
                .Where(p => p.NoId == estado.No.Id).ToListAsync();

            sorteadas = perguntas
                .OrderBy(p => acertadasRecentes.Contains(p.Id) ? 1 : 0)
                .ThenBy(_ => Random.Shared.Next())
                .Take(qtd)
                .OrderBy(_ => Random.Shared.Next())
                .ToList();
        }

        // Idade: crianças menores recebem menos alternativas (a correta sempre fica).
        var lista = sorteadas.Select(p =>
        {
            var opcoes = p.Opcoes.Where(o => o.Correta).Take(1)
                .Concat(p.Opcoes.Where(o => !o.Correta).OrderBy(_ => Random.Shared.Next()).Take(Math.Max(1, perfil.Opcoes - 1)))
                .OrderBy(_ => Random.Shared.Next())
                .Select(o => new OpcaoDto(o.Id, o.Texto, o.Emoji)).ToList();
            return new PerguntaDto(p.Id, p.DesafioId, p.Enunciado, p.Pontos, opcoes, p.Tipo, p.No?.Codigo);
        }).ToList();

        return new AtividadeDto(dto.Nos.First(n => n.Codigo == estado.No.Codigo), modo, motivo, lista, perfil);
    }

    /// <summary>
    /// Conclui o teste de nivelamento: etapas em que a criança acertou de primeira as 2 perguntas
    /// passam a contar como dominadas (ela não precisa começar do zero).
    /// </summary>
    [HttpPost("{id:int}/nivelamento")]
    public async Task<ActionResult<NivelamentoResultadoDto>> ConcluirNivelamento(int id)
    {
        var c = await BuscarCrianca(id);
        if (c == null) return NaoEncontrado();
        if (c.Nivelamento != null) return Problem(statusCode: 409, title: "O teste de nivelamento já foi feito para esta criança.");

        var perfil = PerfilIdade.Para(c.Idade);
        var respostas = await Db.Respostas.AsNoTracking()
            .Where(r => r.CriancaId == c.Id && r.Pergunta.No != null && perfil.NosNivelamento.Contains(r.Pergunta.No.Codigo))
            .Select(r => new { Codigo = r.Pergunta.No!.Codigo, r.PerguntaId, r.Acertou, r.Tentativa, r.RespondidoEm })
            .ToListAsync();

        // Etapas seguidas: para no primeiro "não sabe" (não faz sentido pular sílabas sem saber vogais).
        var pulados = new List<string>();
        foreach (var cod in perfil.NosNivelamento)
        {
            var primeiras = respostas.Where(r => r.Codigo == cod)
                .GroupBy(r => r.PerguntaId).Select(g => g.OrderBy(x => x.RespondidoEm).First()).ToList();
            if (primeiras.Count >= 2 && primeiras.All(r => r.Acertou)) pulados.Add(cod);
            else break;
        }

        c.Nivelamento = MotorTrilha.MontarNivelamento(pulados, DateTime.UtcNow);
        await Db.SaveChangesAsync();

        var trilha = _motor.ParaDto(await _metricas.TrilhaAsync(c));
        var titulos = trilha.Nos.Where(n => pulados.Contains(n.Codigo)).Select(n => n.Titulo).ToList();
        return new NivelamentoResultadoDto(pulados, titulos, trilha);
    }

    /// <summary>Dados diários para os gráficos de evolução.</summary>
    [HttpGet("{id:int}/evolucao")]
    public async Task<ActionResult<List<DiaEvolucaoDto>>> Evolucao(int id, [FromQuery] int dias = 14)
    {
        var c = await BuscarCrianca(id);
        return c == null ? NaoEncontrado() : await _painel.EvolucaoAsync(c, dias);
    }

    /// <summary>Medalhas conquistadas e o progresso das que faltam.</summary>
    [HttpGet("{id:int}/conquistas")]
    public async Task<ActionResult<List<ConquistaDto>>> Conquistas(int id)
    {
        var c = await BuscarCrianca(id);
        return c == null ? NaoEncontrado() : await _painel.ConquistasAsync(c, await _metricas.TrilhaAsync(c));
    }

    /// <summary>Relatório do período (padrão: últimos 7 dias) para imprimir ou salvar em PDF.</summary>
    [HttpGet("{id:int}/relatorio")]
    public async Task<ActionResult<RelatorioDto>> Relatorio(int id, [FromQuery] int dias = 7)
    {
        var c = await BuscarCrianca(id);
        return c == null ? NaoEncontrado() : await _painel.RelatorioAsync(c, dias);
    }
}
