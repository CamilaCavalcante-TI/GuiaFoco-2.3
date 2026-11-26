using GuiaFoco.Api.Data;
using GuiaFoco.Api.Dtos;
using GuiaFoco.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GuiaFoco.Api.Controllers;

[Route("api/jogos")]
public class JogosController : ApiBase
{
    public JogosController(AppDbContext db) : base(db) { }

    /// <summary>Registra o resultado de uma partida de Memória ou Atenção e soma os pontos.</summary>
    [HttpPost("resultado")]
    public async Task<ActionResult<ResultadoJogoDto>> Registrar(ResultadoJogoRequest req)
    {
        var crianca = await BuscarCrianca(req.CriancaId);
        if (crianca == null) return NaoEncontrado("Criança não encontrada.");

        int? sessaoId = null;
        if (req.SessaoId != null && await Db.Sessoes.AnyAsync(s => s.Id == req.SessaoId && s.CriancaId == crianca.Id))
            sessaoId = req.SessaoId;

        // 5 pontos por acerto, com bônus quando não há erros (máximo de 60 por partida).
        var pontos = Math.Min(60, req.Acertos * 5 + (req.Erros == 0 && req.Acertos > 0 ? 10 : 0));

        var r = new ResultadoJogo
        {
            CriancaId = crianca.Id, SessaoId = sessaoId, Tipo = req.Tipo, Nivel = req.Nivel,
            Acertos = req.Acertos, Erros = req.Erros, DuracaoMs = req.DuracaoMs, Pontos = pontos,
            ConcluidoEm = DateTime.UtcNow
        };
        Db.Jogos.Add(r);
        crianca.Pontos += pontos;
        await Db.SaveChangesAsync();

        return new ResultadoJogoDto(r.Id, r.Tipo, r.Acertos, r.Erros, r.DuracaoMs, pontos, crianca.Pontos);
    }
}
