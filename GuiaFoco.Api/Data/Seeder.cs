using GuiaFoco.Api.Models;
using GuiaFoco.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace GuiaFoco.Api.Data;

/// <summary>
/// Dados iniciais: desafios, grafo da trilha (nós + arestas), perguntas de cada nó
/// e a conta de demonstração. Pode rodar quantas vezes for preciso: só cria o que falta.
/// </summary>
public static class Seeder
{
    public const string DemoEmail = "demo@guiafoco.com";
    public const string DemoSenha = "Demo@1234";

    public static async Task RunAsync(AppDbContext db, IConfiguration cfg, RelogioLocal relogio)
    {
        if (!await db.Desafios.AnyAsync())
        {
            db.Desafios.AddRange(CriarDesafios());
            await db.SaveChangesAsync();
        }

        await AtualizarJogosAsync(db);
        await CriarGrafoAsync(db);
        await CriarPerguntasDosNosAsync(db);

        if (cfg.GetValue<bool>("App:EnableDemo"))
            await CriarDemoAsync(db, relogio);
    }

    // =====================================================================
    // Desafios
    // =====================================================================

    private static List<Desafio> CriarDesafios()
    {
        var palavras = new Desafio
        {
            Tipo = "Palavras", Titulo = "Palavras", Emoji = "🔤", Ordem = 1, Disponivel = true,
            Descricao = "Trilha adaptativa de leitura: vogais, consoantes, sílabas e palavras."
        };
        var memoria = new Desafio
        {
            Tipo = "Memoria", Titulo = "Memória", Emoji = "🧩", Ordem = 2, Disponivel = true,
            Descricao = "Vire as cartas e encontre a letra que combina com cada figura."
        };
        var atencao = new Desafio
        {
            Tipo = "Atencao", Titulo = "Atenção", Emoji = "👀", Ordem = 3, Disponivel = true,
            Descricao = "Encontre todas as letras pedidas sem confundir b, d, p e q."
        };
        return new List<Desafio> { palavras, memoria, atencao };
    }

    /// <summary>Na versão 1 os jogos de Memória e Atenção estavam "Em breve". Agora funcionam.</summary>
    private static async Task AtualizarJogosAsync(AppDbContext db)
    {
        var jogos = await db.Desafios.Where(d => (d.Tipo == "Memoria" || d.Tipo == "Atencao") && !d.Disponivel).ToListAsync();
        foreach (var d in jogos)
        {
            d.Disponivel = true;
            d.Descricao = d.Tipo == "Memoria"
                ? "Vire as cartas e encontre a letra que combina com cada figura."
                : "Encontre todas as letras pedidas sem confundir b, d, p e q.";
        }
        if (jogos.Count > 0) await db.SaveChangesAsync();
    }

    // =====================================================================
    // Grafo de alfabetização (vértices e arestas)
    // =====================================================================

    private static readonly (string Cod, string Titulo, string Etapa, string Desc, string Emoji, int Dif)[] Nos =
    {
        ("VOG1", "Vogais A, E, I",        "Vogais",     "Reconhecer o som inicial das vogais A, E e I.",            "🅰️", 1),
        ("VOG2", "Vogais O, U",           "Vogais",     "Reconhecer o som inicial das vogais O e U.",               "⭕", 1),
        ("CON1", "Consoantes B, P, M",    "Consoantes", "Sons feitos com os lábios: B, P e M.",                     "👄", 2),
        ("CON2", "Consoantes D, T, N",    "Consoantes", "Sons feitos com a ponta da língua: D, T e N.",             "👅", 2),
        ("CON3", "Consoantes F, V, L, S", "Consoantes", "Sons que podem ser prolongados: F, V, L e S.",             "🌬️", 3),
        ("SIL1", "Sílabas BA, BE, BI, BO, BU", "Sílabas", "Identificar a sílaba inicial com a letra B.",            "🧱", 3),
        ("SIL2", "Sílabas com M, P e T",  "Sílabas",    "Identificar a sílaba inicial com M, P e T.",               "🧩", 3),
        ("PAL1", "Letra inicial",         "Palavras",   "Encontrar a palavra que começa com a letra indicada.",     "🔤", 3),
        ("PAL2", "Juntar sílabas",        "Palavras",   "Juntar sílabas para formar uma palavra.",                  "🔗", 4),
        ("PAL3", "Completar a palavra",   "Palavras",   "Descobrir a letra que falta no nome da figura.",           "✏️", 5),
    };

    /// <summary>
    /// Arestas de avanço (pré-requisito → próxima habilidade) e seu custo base.
    /// O caminho "completo" custa 1 por passo; os ATALHOS custam mais (1,8 a 2,5), então o A*
    /// só os escolhe quando a criança já domina as etapas do atalho (o custo delas cai para 25%).
    /// </summary>
    private static readonly (string De, string Para, double Custo)[] Arestas =
    {
        ("VOG1", "VOG2", 1.0),
        ("VOG2", "CON1", 1.0), ("VOG2", "CON2", 1.8),
        ("CON1", "CON2", 1.0), ("CON1", "SIL1", 1.0),
        ("CON2", "CON3", 1.0), ("CON2", "SIL2", 2.0),
        ("CON3", "PAL1", 2.0),
        ("SIL1", "SIL2", 1.0), ("SIL1", "PAL1", 2.5),
        ("SIL2", "PAL1", 1.0), ("SIL2", "PAL2", 2.5),
        ("PAL1", "PAL2", 1.0),
        ("PAL2", "PAL3", 1.0),
    };

    private static async Task CriarGrafoAsync(AppDbContext db)
    {
        if (await db.Nos.AnyAsync()) return;

        var ordem = 1;
        var nos = Nos.Select(n => new NoTrilha
        {
            Codigo = n.Cod, Titulo = n.Titulo, Etapa = n.Etapa, Descricao = n.Desc,
            Emoji = n.Emoji, Dificuldade = n.Dif, Ordem = ordem++
        }).ToList();
        db.Nos.AddRange(nos);
        await db.SaveChangesAsync();

        var porCodigo = nos.ToDictionary(n => n.Codigo);
        foreach (var (de, para, custo) in Arestas)
        {
            db.Arestas.Add(new ArestaTrilha { OrigemId = porCodigo[de].Id, DestinoId = porCodigo[para].Id, Custo = custo, Tipo = "avanco" });
            db.Arestas.Add(new ArestaTrilha { OrigemId = porCodigo[para].Id, DestinoId = porCodigo[de].Id, Custo = custo, Tipo = "reforco" });
        }
        await db.SaveChangesAsync();
    }

    // =====================================================================
    // Perguntas de cada nó
    // =====================================================================

    private record Item(string Tipo, string Enunciado, string Correta, string? EmojiCorreta, string[] Erradas, int Pontos = 10);

    private static IEnumerable<Item> Vogal(string palavra, string emoji, string correta, params string[] erradas) =>
        new[] { new Item("SomInicial", $"{emoji} Qual vogal começa a palavra {palavra}?", correta, null, erradas) };

    private static IEnumerable<Item> Letra(string palavra, string emoji, string correta, params string[] erradas) =>
        new[] { new Item("LetraInicial", $"{emoji} Com qual letra começa {palavra}?", correta, null, erradas) };

    private static IEnumerable<Item> Silaba(string palavra, string emoji, string correta, params string[] erradas) =>
        new[] { new Item("Silaba", $"{emoji} Qual sílaba começa {palavra}?", correta, null, erradas) };

    private static IEnumerable<Item> Juntar(string silabas, string correta, params string[] erradas) =>
        new[] { new Item("JuntarSilabas", $"Junte as sílabas: {silabas}", correta, null, erradas, 15) };

    private static IEnumerable<Item> Completar(string emoji, string lacuna, string correta, params string[] erradas) =>
        new[] { new Item("Completar", $"{emoji} Complete o nome da figura: {lacuna}", correta, null, erradas, 15) };

    private static Dictionary<string, List<Item>> PerguntasPorNo() => new()
    {
        ["VOG1"] = new[]
        {
            Vogal("ABELHA", "🐝", "A", "E", "I", "O"), Vogal("ESCOLA", "🏫", "E", "A", "I", "U"),
            Vogal("IGREJA", "⛪", "I", "A", "E", "O"), Vogal("AVIÃO", "✈️", "A", "I", "E", "U"),
            Vogal("ELEFANTE", "🐘", "E", "I", "A", "O"), Vogal("ILHA", "🏝️", "I", "E", "A", "U"),
            Vogal("ESTRELA", "⭐", "E", "A", "I", "O"), Vogal("ÁRVORE", "🌳", "A", "E", "I", "U"),
            Vogal("ANEL", "💍", "A", "I", "E", "O"), Vogal("ESQUILO", "🐿️", "E", "A", "I", "U"),
            Vogal("ÍMÃ", "🧲", "I", "E", "A", "O"),
        }.SelectMany(x => x).ToList(),
        ["VOG2"] = new[]
        {
            Vogal("OVO", "🥚", "O", "U", "A", "E"), Vogal("UVA", "🍇", "U", "O", "I", "A"),
            Vogal("OLHO", "👁️", "O", "A", "U", "I"), Vogal("URSO", "🐻", "U", "O", "E", "A"),
            Vogal("ÔNIBUS", "🚌", "O", "U", "I", "E"), Vogal("UNICÓRNIO", "🦄", "U", "A", "O", "I"),
            Vogal("ÓCULOS", "👓", "O", "U", "A", "E"), Vogal("ONDA", "🌊", "O", "A", "U", "I"),
            Vogal("ONÇA", "🐆", "O", "U", "E", "A"), Vogal("UNHA", "💅", "U", "O", "A", "I"),
        }.SelectMany(x => x).ToList(),
        ["CON1"] = new[]
        {
            Letra("BOLA", "⚽", "B", "P", "M", "D"), Letra("PATO", "🦆", "P", "B", "M", "T"),
            Letra("MACACO", "🐵", "M", "N", "B", "P"), Letra("BANANA", "🍌", "B", "D", "P", "M"),
            Letra("PEIXE", "🐟", "P", "B", "T", "M"), Letra("MELANCIA", "🍉", "M", "N", "P", "B"),
            Letra("BALEIA", "🐋", "B", "P", "D", "M"), Letra("PIPOCA", "🍿", "P", "B", "M", "T"),
            Letra("MÃO", "✋", "M", "N", "B", "P"), Letra("BOTA", "👢", "B", "D", "P", "M"),
        }.SelectMany(x => x).ToList(),
        ["CON2"] = new[]
        {
            Letra("DADO", "🎲", "D", "T", "B", "N"), Letra("TOMATE", "🍅", "T", "D", "N", "P"),
            Letra("NAVIO", "🚢", "N", "M", "D", "T"), Letra("DENTE", "🦷", "D", "B", "T", "N"),
            Letra("NUVEM", "☁️", "N", "M", "T", "D"), Letra("TELEFONE", "☎️", "T", "D", "F", "N"),
            Letra("DINOSSAURO", "🦕", "D", "T", "B", "N"), Letra("TARTARUGA", "🐢", "T", "D", "N", "P"),
            Letra("NARIZ", "👃", "N", "M", "D", "T"), Letra("TREM", "🚂", "T", "D", "P", "N"),
        }.SelectMany(x => x).ToList(),
        ["CON3"] = new[]
        {
            Letra("FOCA", "🦭", "F", "V", "S", "L"), Letra("VACA", "🐮", "V", "F", "B", "L"),
            Letra("LUA", "🌙", "L", "S", "N", "F"), Letra("SOL", "☀️", "S", "F", "L", "V"),
            Letra("FOGO", "🔥", "F", "V", "S", "P"), Letra("LEÃO", "🦁", "L", "N", "V", "S"),
            Letra("SAPO", "🐸", "S", "F", "L", "Z"), Letra("VIOLÃO", "🎸", "V", "F", "B", "L"),
            Letra("LIMÃO", "🍋", "L", "N", "S", "V"), Letra("FOGUETE", "🚀", "F", "V", "S", "P"),
            Letra("SORVETE", "🍦", "S", "F", "Z", "L"),
        }.SelectMany(x => x).ToList(),
        ["SIL1"] = new[]
        {
            Silaba("BALÃO", "🎈", "BA", "BE", "BO", "BU"), Silaba("BOLO", "🎂", "BO", "BA", "BU", "BI"),
            Silaba("BEBÊ", "👶", "BE", "BI", "BA", "BO"), Silaba("BICICLETA", "🚲", "BI", "BE", "BU", "BA"),
            Silaba("BUZINA", "📯", "BU", "BO", "BI", "BE"), Silaba("BOTA", "👢", "BO", "BU", "BA", "BE"),
            Silaba("BANANA", "🍌", "BA", "BO", "BE", "BU"), Silaba("BALEIA", "🐋", "BA", "BE", "BI", "BO"),
            Silaba("BOTÃO", "🔘", "BO", "BA", "BU", "BI"), Silaba("BIBLIOTECA", "📚", "BI", "BE", "BA", "BU"),
        }.SelectMany(x => x).ToList(),
        ["SIL2"] = new[]
        {
            Silaba("MAÇÃ", "🍎", "MA", "PA", "TA", "MO"), Silaba("PIPOCA", "🍿", "PI", "PE", "TI", "MI"),
            Silaba("TOMATE", "🍅", "TO", "TA", "PO", "MO"), Silaba("PATO", "🦆", "PA", "TA", "PO", "MA"),
            Silaba("MOTO", "🏍️", "MO", "MA", "TO", "PO"), Silaba("MILHO", "🌽", "MI", "ME", "PI", "TI"),
            Silaba("PERA", "🍐", "PE", "PA", "TE", "ME"), Silaba("MACACO", "🐵", "MA", "MO", "PA", "TA"),
            Silaba("PANELA", "🍳", "PA", "PE", "MA", "TA"), Silaba("TOMADA", "🔌", "TO", "TA", "MO", "PO"),
            Silaba("MOCHILA", "🎒", "MO", "MA", "PO", "TO"), Silaba("TIGRE", "🐯", "TI", "TE", "PI", "MI"),
        }.SelectMany(x => x).ToList(),
        ["PAL2"] = new[]
        {
            Juntar("PA + TO", "PATO", "GATO", "MATO", "PAPO"), Juntar("CA + SA", "CASA", "CAMA", "SALA", "ASA"),
            Juntar("BO + LA", "BOLA", "BOLO", "BALA", "LATA"), Juntar("SA + PO", "SAPO", "SOPA", "PATO", "SAPATO"),
            Juntar("GA + TO", "GATO", "GALO", "TOCA", "PATO"), Juntar("LU + A", "LUA", "RUA", "LUVA", "ASA"),
            Juntar("MA + CA + CO", "MACACO", "CAVALO", "MOCHILA", "CACAU"),
            Juntar("BO + NE + CA", "BONECA", "CANECA", "BONÉ", "BOLACHA"), Juntar("PI + PO + CA", "PIPOCA", "PIPA", "PETECA", "PIRATA"),
            Juntar("SO + PA", "SOPA", "SAPO", "SOLA", "PAPO"), Juntar("VA + CA", "VACA", "FACA", "CAVA", "VARA"),
            Juntar("DA + DO", "DADO", "DEDO", "NADO", "DOCE"),
        }.SelectMany(x => x).ToList(),
        ["PAL3"] = new[]
        {
            Completar("🐱", "GA _ O", "T", "L", "P", "M"), Completar("⚽", "BO _ A", "L", "T", "C", "M"),
            Completar("🏠", "CA _ A", "S", "M", "D", "P"), Completar("🐸", "SA _ O", "P", "T", "L", "C"),
            Completar("🎲", "DA _ O", "D", "T", "N", "L"), Completar("🐮", "VA _ A", "C", "L", "S", "R"),
            Completar("🧤", "LU _ A", "V", "T", "N", "P"), Completar("🐟", "PEI _ E", "X", "S", "T", "C"),
            Completar("🌙", "L _ A", "U", "O", "I", "E"), Completar("🦆", "PA _ O", "T", "L", "C", "R"),
            Completar("☀️", "S _ L", "O", "A", "U", "E"), Completar("🍌", "BA _ ANA", "N", "M", "T", "R"),
        }.SelectMany(x => x).ToList(),
    };

    /// <summary>As 11 perguntas da versão 1 ("Qual palavra começa com a letra X?") viram o nó PAL1.</summary>
    private static readonly (string Letra, (string T, string E) Correta, (string T, string E)[] Erradas)[] PerguntasV1 =
    {
        ("B", ("BOLA", "⚽"), new[] { ("GATO", "🐱"), ("CASA", "🏠"), ("SAPO", "🐸") }),
        ("G", ("GATO", "🐱"), new[] { ("BOLA", "⚽"), ("CASA", "🏠"), ("SAPO", "🐸") }),
        ("C", ("CASA", "🏠"), new[] { ("BOLA", "⚽"), ("GATO", "🐱"), ("SAPO", "🐸") }),
        ("S", ("SAPO", "🐸"), new[] { ("BOLA", "⚽"), ("GATO", "🐱"), ("CASA", "🏠") }),
        ("A", ("ABELHA", "🐝"), new[] { ("UVA", "🍇"), ("LUA", "🌙"), ("FLOR", "🌸") }),
        ("U", ("UVA", "🍇"), new[] { ("ABELHA", "🐝"), ("PATO", "🦆"), ("VACA", "🐮") }),
        ("L", ("LUA", "🌙"), new[] { ("MACACO", "🐵"), ("DADO", "🎲"), ("FLOR", "🌸") }),
        ("P", ("PATO", "🦆"), new[] { ("LUA", "🌙"), ("VACA", "🐮"), ("UVA", "🍇") }),
        ("V", ("VACA", "🐮"), new[] { ("DADO", "🎲"), ("PATO", "🦆"), ("FLOR", "🌸") }),
        ("F", ("FLOR", "🌸"), new[] { ("ABELHA", "🐝"), ("MACACO", "🐵"), ("LUA", "🌙") }),
        ("M", ("MACACO", "🐵"), new[] { ("FLOR", "🌸"), ("DADO", "🎲"), ("UVA", "🍇") }),
    };

    private static async Task CriarPerguntasDosNosAsync(AppDbContext db)
    {
        var palavras = await db.Desafios.FirstAsync(d => d.Tipo == "Palavras");
        var nos = await db.Nos.ToDictionaryAsync(n => n.Codigo);
        var pal1 = nos["PAL1"];

        // 1) Perguntas antigas (versão 1) → nó PAL1.
        var antigas = await db.Perguntas
            .Where(p => p.DesafioId == palavras.Id && p.NoId == null && p.Enunciado.StartsWith("Qual palavra começa com a letra"))
            .ToListAsync();
        foreach (var p in antigas) { p.NoId = pal1.Id; p.Tipo = "PalavraInicial"; }

        // 2) Banco novo: cria também as perguntas do PAL1.
        if (antigas.Count == 0 && !await db.Perguntas.AnyAsync(p => p.NoId == pal1.Id))
        {
            foreach (var (letra, correta, erradas) in PerguntasV1)
            {
                var p = new Pergunta
                {
                    DesafioId = palavras.Id, NoId = pal1.Id, Tipo = "PalavraInicial", Pontos = 10,
                    Enunciado = $"Qual palavra começa com a letra {letra}?"
                };
                p.Opcoes.Add(new OpcaoResposta { Texto = correta.T, Emoji = correta.E, Correta = true });
                foreach (var e in erradas) p.Opcoes.Add(new OpcaoResposta { Texto = e.T, Emoji = e.E });
                db.Perguntas.Add(p);
            }
        }

        // 3) Perguntas dos demais nós: cria as que ainda não existem (compara pelo enunciado).
        //    Assim, perguntas novas adicionadas nesta lista entram também em bancos que já existem.
        var existentes = (await db.Perguntas.Where(p => p.NoId != null).Select(p => new { p.NoId, p.Enunciado }).ToListAsync())
            .Select(x => (x.NoId!.Value, x.Enunciado)).ToHashSet();
        foreach (var (codigo, itens) in PerguntasPorNo())
        {
            var no = nos[codigo];
            foreach (var it in itens.Where(i => !existentes.Contains((no.Id, i.Enunciado))))
            {
                var p = new Pergunta { DesafioId = palavras.Id, NoId = no.Id, Tipo = it.Tipo, Enunciado = it.Enunciado, Pontos = it.Pontos };
                p.Opcoes.Add(new OpcaoResposta { Texto = it.Correta, Emoji = it.EmojiCorreta, Correta = true });
                foreach (var e in it.Erradas) p.Opcoes.Add(new OpcaoResposta { Texto = e });
                db.Perguntas.Add(p);
            }
        }

        await db.SaveChangesAsync();
    }

    // =====================================================================
    // Conta de demonstração
    // =====================================================================

    private static async Task CriarDemoAsync(AppDbContext db, RelogioLocal relogio)
    {
        var resp = await db.Responsaveis.Include(r => r.Criancas).FirstOrDefaultAsync(r => r.Email == DemoEmail);
        if (resp == null)
        {
            resp = new Responsavel
            {
                Nome = "Responsável Demo",
                Email = DemoEmail,
                SenhaHash = BCrypt.Net.BCrypt.HashPassword(DemoSenha)
            };
            resp.Criancas.Add(new Crianca
            {
                Nome = "Ana", Idade = 7, Serie = "2º ano do Ensino Fundamental", TempoTelaEstimadoHoras = 4.5m,
                Configuracao = new ConfiguracaoCrianca
                {
                    LimiteDiarioMin = 150, InicioPermitido = "18:00", FimPermitido = "21:00",
                    Preferencias = "Memória,Puzzle", IntervencaoAdaptativa = true,
                    IntervirAposMin = 20, BloqueioSimulado = true
                }
            });
            db.Responsaveis.Add(resp);
            await db.SaveChangesAsync();
        }

        // Segunda criança (mostra o seletor de crianças do responsável).
        if (resp.Criancas.Count == 1 && resp.Criancas[0].Nome == "Ana")
        {
            var leo = new Crianca
            {
                ResponsavelId = resp.Id, Nome = "Leo", Idade = 5, Serie = "Pré-escola II", TempoTelaEstimadoHoras = 3m,
                Configuracao = new ConfiguracaoCrianca
                {
                    LimiteDiarioMin = 90, InicioPermitido = "17:00", FimPermitido = "19:30",
                    Preferencias = "Memória,Atenção", IntervencaoAdaptativa = true,
                    IntervirAposMin = 15, BloqueioSimulado = true
                }
            };
            db.Criancas.Add(leo);
            await db.SaveChangesAsync();
            await CriarHistoricoAsync(db, relogio, leo, new[] { ("VOG1", 13, 8, 4) }, jogosMemoria: 2, jogosAtencao: 1);
        }

        var ana = resp.Criancas.OrderBy(c => c.Id).First();
        var temTrilha = await db.Respostas.AnyAsync(r => r.CriancaId == ana.Id && r.Pergunta.No != null && r.Pergunta.No.Codigo != "PAL1");
        if (!temTrilha)
        {
            // (código do nó, dias atrás do 1º dia, quantidade de respostas, padrão de erro)
            // padrão 7 → ~86% de acertos (domina); padrão 3 → ~67% (ainda praticando).
            await CriarHistoricoAsync(db, relogio, ana, new[]
            {
                ("VOG1", 13, 10, 7), ("VOG2", 10, 10, 7), ("CON1", 7, 12, 7), ("CON2", 5, 12, 7), ("SIL1", 3, 12, 3)
            }, jogosMemoria: 5, jogosAtencao: 4);
        }
    }

    /// <summary>
    /// Gera histórico fictício (sessões, respostas e partidas) para o painel não ficar vazio.
    /// Padrão de erro determinístico: a resposta i é errada quando i % padrao == padrao / 2.
    /// </summary>
    private static async Task CriarHistoricoAsync(AppDbContext db, RelogioLocal relogio, Crianca crianca,
        (string No, int DiasAtras, int Qtd, int Padrao)[] plano, int jogosMemoria, int jogosAtencao)
    {
        var perguntas = await db.Perguntas.Include(p => p.Opcoes).Include(p => p.No)
            .Where(p => p.NoId != null).ToListAsync();
        var rnd = new Random(42 + crianca.Id);
        var agoraUtc = DateTime.UtcNow;
        var hojeLocal = relogio.AgoraLocal.Date;
        var pontos = 0;
        var sessoes = new List<SessaoUso>();

        SessaoUso NovaSessao(DateTime diaLocal, int hora)
        {
            var inicio = relogio.LocalParaUtc(diaLocal.AddHours(hora).AddMinutes(rnd.Next(0, 25)));
            var s = new SessaoUso
            {
                CriancaId = crianca.Id, InicioEm = inicio,
                FimEm = inicio.AddMinutes(rnd.Next(12, 26)), Abandonada = rnd.NextDouble() < 0.2
            };
            db.Sessoes.Add(s);
            sessoes.Add(s);
            return s;
        }

        foreach (var (codigo, diasAtras, qtd, padrao) in plano)
        {
            var doNo = perguntas.Where(p => p.No!.Codigo == codigo).ToList();
            if (doNo.Count == 0) continue;

            var porDia = (int)Math.Ceiling(qtd / 2.0);
            for (var i = 0; i < qtd; i++)
            {
                var dia = hojeLocal.AddDays(-(diasAtras - i / porDia));
                if (dia >= hojeLocal) dia = hojeLocal.AddDays(-1);
                var sessao = sessoes.LastOrDefault(s => relogio.ParaLocal(s.InicioEm).Date == dia) ?? NovaSessao(dia, 18);
                var p = doNo[i % doNo.Count];
                var acertou = i % padrao != padrao / 2;
                var opcao = acertou ? p.Opcoes.First(o => o.Correta) : p.Opcoes.Where(o => !o.Correta).OrderBy(_ => rnd.Next()).First();
                var ganhos = acertou ? p.Pontos : 0;
                pontos += ganhos;

                var quando = sessao.InicioEm.AddMinutes(1 + (i % porDia) * 2).AddSeconds(rnd.Next(0, 50));
                if (quando > agoraUtc) quando = agoraUtc.AddMinutes(-5);

                db.Respostas.Add(new RespostaCrianca
                {
                    CriancaId = crianca.Id, PerguntaId = p.Id, OpcaoId = opcao.Id, Sessao = sessao,
                    Acertou = acertou, Tentativa = 1, TempoRespostaMs = rnd.Next(1800, 4200),
                    PontosGanhos = ganhos, RespondidoEm = quando
                });
            }
        }

        void Jogos(string tipo, int qtd)
        {
            for (var i = 0; i < qtd; i++)
            {
                var dia = hojeLocal.AddDays(-(1 + i * 3 % 12));
                var sessao = sessoes.LastOrDefault(s => relogio.ParaLocal(s.InicioEm).Date == dia) ?? NovaSessao(dia, 19);
                var acertos = tipo == "Memoria" ? 6 : rnd.Next(5, 9);
                var erros = rnd.Next(1, 6);
                var pts = acertos * 5;
                pontos += pts;
                db.Jogos.Add(new ResultadoJogo
                {
                    CriancaId = crianca.Id, Sessao = sessao, Tipo = tipo, Nivel = 1,
                    Acertos = acertos, Erros = erros, DuracaoMs = rnd.Next(45000, 120000), Pontos = pts,
                    ConcluidoEm = sessao.InicioEm.AddMinutes(10)
                });
            }
        }

        Jogos("Memoria", jogosMemoria);
        Jogos("Atencao", jogosAtencao);

        crianca.Pontos += pontos;
        await db.SaveChangesAsync();
    }
}
