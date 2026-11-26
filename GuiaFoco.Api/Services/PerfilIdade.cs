namespace GuiaFoco.Api.Services;

/// <summary>
/// Adaptação pela IDADE (perfil da criança). Complementa a adaptação pelo DESEMPENHO (A* + RN03/RN04).
/// Crianças menores recebem menos alternativas, rodadas mais curtas, mais tempo para responder,
/// jogos menores e áudio automático; a fadiga pesa mais no custo do A*.
/// </summary>
public record PerfilIdade(
    string Faixa,               // texto mostrado no painel
    int Opcoes,                 // alternativas por pergunta
    int PerguntasPorRodada,
    int LatenciaMs,             // RN03: acima disso a resposta é considerada lenta
    double FatorFadiga,         // peso da fadiga no custo do A*
    int MemoriaPares,
    int AtencaoSegundos,
    int AtencaoCelulas,
    bool AudioAutomatico,
    List<string> NosNivelamento) // etapas avaliadas no teste de nivelamento (1ª vez)
{
    public static PerfilIdade Para(int idade) => idade switch
    {
        <= 5 => new("Até 5 anos (pré-escola)", 3, 3, 12000, 1.5, 4, 60, 20, true, new()),
        <= 7 => new($"{idade} anos (1º/2º ano)", 4, 5, 8000, 1.0, 6, 40, 30, idade <= 6,
                    idade <= 6 ? new() { "VOG1", "VOG2", "CON1" } : new() { "VOG1", "VOG2", "CON1", "CON2", "SIL1" }),
        _ => new($"{idade} anos (3º ano ou mais)", 4, 6, 6000, 0.8, 8, 30, 36, false,
                 new() { "VOG1", "VOG2", "CON1", "CON2", "SIL1", "SIL2" }),
    };
}
