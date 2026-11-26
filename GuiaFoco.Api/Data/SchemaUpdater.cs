using System.Data.Common;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;

namespace GuiaFoco.Api.Data;

/// <summary>
/// Atualiza um banco criado pela versão 1 para a versão 2 SEM apagar dados.
/// - cria as tabelas novas (nos_trilha, arestas_trilha, resultados_jogo);
/// - acrescenta as colunas novas em "perguntas" (no_id, tipo) e em "criancas" (nivelamento).
/// O comando CREATE TABLE é gerado pelo próprio EF Core, então fica igual ao de um banco novo.
/// Funciona no MySQL local (Docker) e no TiDB Cloud.
/// </summary>
public static class SchemaUpdater
{
    private static readonly string[] TabelasNovas = { "nos_trilha", "arestas_trilha", "resultados_jogo" };

    public static async Task RunAsync(AppDbContext db, ILogger log)
    {
        var con = db.Database.GetDbConnection();
        var abriu = false;
        if (con.State != System.Data.ConnectionState.Open) { await con.OpenAsync(); abriu = true; }

        try
        {
            // Banco ainda vazio? Então o EnsureCreated cuida de tudo.
            if (!await TabelaExiste(con, "perguntas")) return;

            var script = db.Database.GenerateCreateScript();
            var comandos = Regex.Split(script, @";\s*\r?\n").Select(c => c.Trim()).Where(c => c.Length > 0).ToList();

            foreach (var tabela in TabelasNovas)
            {
                if (await TabelaExiste(con, tabela)) continue;
                log.LogInformation("Atualização do banco: criando tabela {Tabela}", tabela);

                var create = comandos.First(c => c.StartsWith($"CREATE TABLE `{tabela}`", StringComparison.OrdinalIgnoreCase));
                await Executar(con, create);

                foreach (var idx in comandos.Where(c => Regex.IsMatch(c, $@"^CREATE (UNIQUE )?INDEX .* ON `{tabela}`", RegexOptions.IgnoreCase)))
                    await Executar(con, idx);
            }

            if (!await ColunaExiste(con, "perguntas", "no_id"))
            {
                log.LogInformation("Atualização do banco: adicionando perguntas.no_id");
                await Executar(con, "ALTER TABLE `perguntas` ADD COLUMN `no_id` int NULL");
                await Executar(con, "CREATE INDEX `IX_perguntas_no_id` ON `perguntas` (`no_id`)");
            }

            if (!await ColunaExiste(con, "criancas", "nivelamento"))
            {
                log.LogInformation("Atualização do banco: adicionando criancas.nivelamento");
                await Executar(con, "ALTER TABLE `criancas` ADD COLUMN `nivelamento` varchar(120) NULL");
            }

            if (!await ColunaExiste(con, "perguntas", "tipo"))
            {
                log.LogInformation("Atualização do banco: adicionando perguntas.tipo");
                await Executar(con, "ALTER TABLE `perguntas` ADD COLUMN `tipo` varchar(30) NOT NULL DEFAULT 'Escolha'");
            }
        }
        finally
        {
            if (abriu) await con.CloseAsync();
        }
    }

    private static async Task<bool> TabelaExiste(DbConnection con, string tabela) =>
        await Contar(con, "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = @t",
            ("@t", tabela)) > 0;

    private static async Task<bool> ColunaExiste(DbConnection con, string tabela, string coluna) =>
        await Contar(con, "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = @t AND column_name = @c",
            ("@t", tabela), ("@c", coluna)) > 0;

    private static async Task<long> Contar(DbConnection con, string sql, params (string Nome, object Valor)[] ps)
    {
        await using var cmd = con.CreateCommand();
        cmd.CommandText = sql;
        foreach (var (nome, valor) in ps)
        {
            var p = cmd.CreateParameter();
            p.ParameterName = nome;
            p.Value = valor;
            cmd.Parameters.Add(p);
        }
        return Convert.ToInt64(await cmd.ExecuteScalarAsync());
    }

    private static async Task Executar(DbConnection con, string sql)
    {
        await using var cmd = con.CreateCommand();
        cmd.CommandText = sql;
        await cmd.ExecuteNonQueryAsync();
    }
}
