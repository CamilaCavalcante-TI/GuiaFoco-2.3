# GuiaFoco: site + API (C# / ASP.NET Core 8 + MySQL)

Este pacote tem o **site do GuiaFoco já ligado à API**. Os dados do painel, do cadastro e dos desafios
agora vêm do banco MySQL, e não mais do navegador.

```
GuiaFoco/
├── docker-compose.yml     → liga o MySQL pelo Docker (opcional)
├── database/schema.sql    → script do banco (opcional: a API cria as tabelas sozinha)
└── GuiaFoco.Api/          → a API em C#
    └── wwwroot/           → o SITE (index.html, css, js). A API abre ele em http://localhost:5080
```

---

## Como rodar no Windows (passo a passo)

### 1. Ter o .NET instalado
Abra o `cmd` e digite `dotnet --list-sdks`.
- O recomendado é ter uma linha começando com **8.** Se não tiver, instale o **.NET 8 SDK**:
  https://dotnet.microsoft.com/download/dotnet/8.0 → coluna **SDK** → **Windows x64**.
- Se só aparecer o **10.**, o projeto também deve funcionar, porque ele foi configurado para
  rodar no .NET mais novo quando o 8 não estiver instalado.

### 2. Ligar o MySQL (escolha UMA opção)

> Neste projeto o MySQL do Docker usa a porta **3307** (a 3306 costuma estar ocupada por outro MySQL).

**Opção A: com Docker** (o Docker Desktop precisa estar aberto e mostrando *Engine running*)
```
cd "C:\Users\camil\Downloads\GuiaFoco Claude\GuiaFoco"
docker compose up -d
```

**Opção B: sem Docker, com o MySQL instalado no Windows**
1. Instale o **MySQL Community Server** (versão 8.4 LTS, instalador *MSI* para Windows):
   https://dev.mysql.com/downloads/mysql/. Durante a instalação, anote a senha do usuário `root`.
   Instale também o **MySQL Workbench**: https://dev.mysql.com/downloads/workbench/
2. Abra o MySQL Workbench, conecte com o `root` e rode:
   ```sql
   CREATE DATABASE guiafoco CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'guiafoco'@'localhost' IDENTIFIED BY 'guiafoco123';
   GRANT ALL PRIVILEGES ON guiafoco.* TO 'guiafoco'@'localhost';
   FLUSH PRIVILEGES;
   ```
   Depois, no `GuiaFoco.Api/appsettings.json`, troque `Port=3307` por `Port=3306`
   (o MySQL instalado no Windows usa a 3306).

### 3. Rodar a API
```
cd GuiaFoco.Api
dotnet run
```
Espere aparecer `Now listening on: http://localhost:5080`. **Deixe essa janela aberta.**
Na primeira vez, a API cria as tabelas, carrega as perguntas e cria a conta de demonstração.

### 4. Abrir o site
Abra no navegador: **http://localhost:5080**

| Para testar | E-mail | Senha |
|---|---|---|
| Botão "Entrar na demonstração" | — | — |
| Login normal | demo@guiafoco.com | Demo@1234 |

Também dá para criar uma conta nova em **Criar uma conta**.

Outras páginas úteis:
- http://localhost:5080/swagger → lista e teste de todas as rotas da API
- http://localhost:5080/health → deve responder `{"status":"ok"...}`

Para desligar a API, volte na janela preta e aperte **Ctrl + C**.

---

## Versão 2.3: identidade visual (logo do sauim + tema verde)
- Logo própria (sauim-de-coleira lendo um livro, `img/logo-guiafoco.png`) com fundo removido, ícone `img/logo-icone.png` e mascote `img/mascote.png`.
- Tema verde "Jardim Sensorial Calmo": menu lateral verde-escuro, fundo menta, botões de ação em coral.

## Versão 2.2: celular da criança + identidade visual
- **Modo celular** (`/celular.html`): simula o celular da criança. Ela usa apps de diversão (fictícios),
  o GuiaFoco conta o tempo em segundo plano e, quando acaba, **cobre a tela** com um microdesafio da trilha (A\*).
  Acertou: ganha mais tempo. Limite do dia: modo descanso até o responsável liberar com a senha.
  Inclui o app "GuiaFoco" (modo criança: Ler, Memória, Atenção). Tudo é gravado na API.
- **Instalável no celular (PWA)**: `manifest.webmanifest` + `sw.js`; abre em tela cheia com o ícone do GuiaFoco
  (precisa de HTTPS: link do Render ou do ngrok).
- **Identidade visual**: logo "estrela-guia" (`img/logo.svg`) e a mascote **Lumi** em 5 poses (`img/lumi-*.svg`).

## Versão 2: o que há de novo
- **Trilha adaptativa com IA heurística (grafo + A\*)**: o conteúdo virou um grafo de 10 habilidades
  (vogais → consoantes → sílabas → palavras). As arestas têm custo e ficam numa **matriz de adjacência**.
  O algoritmo **A\*** calcula a rota de menor custo até a meta e escolhe a próxima atividade
  (`GuiaFoco.Api/Services/MotorTrilha.cs`).
- **RN04 (avanço)**: a criança domina uma etapa com **80% de acertos nas últimas 10 respostas**.
- **RN03 (reforço)**: com **2 erros seguidos** (ou respostas muito lentas), a trilha volta para o
  pré-requisito até ela acertar 3 vezes, e depois retoma.
- **Novos tipos de pergunta**: som inicial da vogal, letra inicial, sílaba inicial, juntar sílabas e completar a palavra (109 perguntas).
- **Adaptação pela idade** (`Services/PerfilIdade.cs`): nº de alternativas (3 ou 4), perguntas por rodada (3 a 6),
  tempo considerado lento na RN03 (12 s, 8 s ou 6 s), peso da fadiga no A\*, tamanho dos jogos e áudio automático.
- **Teste de nivelamento** (6 anos ou mais, na 1ª vez): 2 perguntas por etapa; as etapas que a criança já sabe são puladas.
- **Desafios melhores**: 🔊 leitura da pergunta em voz alta, dica que elimina uma alternativa errada após o erro,
  dicas faladas, estrelas no fim da rodada e comemoração.
- **Jogos de Memória e Atenção** funcionando (o resultado é salvo e soma pontos).
- **Mapa visual da trilha**, com a rota do A\*, explicação da decisão e a matriz de adjacência.
- **Gráficos de evolução** (acertos, tempo de tela e tempo de resposta por dia).
- **Conquistas** (13 medalhas).
- **Várias crianças por responsável**, com seletor no topo, cadastro, edição e exclusão (LGPD).
- **Relatório do período** para imprimir ou salvar em PDF.

**Banco que já existia:** ao iniciar, a API cria as tabelas novas e acrescenta as colunas novas
sozinha (`Data/SchemaUpdater.cs`). **Nenhum dado é apagado.**

## O que mudou no site (versão 1)
- **Login, cadastro e demonstração** usam a API (senha conferida no banco, com token JWT).
- **Início e Desempenho**: os números são calculados pela API a partir das sessões e respostas gravadas.
- **Tempo de tela**: o uso do dia e o relógio da sessão são reais. As opções de intervenção são salvas no banco.
- **Aviso "Hora de uma pausa!"**: aparece sozinho quando a sessão passa do tempo configurado, quando o
  limite diário acaba ou quando o uso está **fora do horário permitido**. Ele só abre como janela se
  "Bloqueio/interrupção" estiver ligado. Se estiver desligado, aparece só um aviso no canto.
- **Microdesafios**: 5 perguntas sorteadas do banco. Cada resposta é gravada (acerto, tentativa,
  tempo de resposta) e soma pontos.
- **Acessibilidade** (modo escuro, alto contraste, fonte) fica salva na conta.

Arquivos do site: `GuiaFoco.Api/wwwroot/index.html`, `css/style.css`, `js/app.js`,
`js/guiafoco-api.js` (conversa com a API) e `js/config.js` (endereço da API).

---

## Publicar na internet (link público, grátis)
O projeto já está pronto para rodar na nuvem:
- **Render** (render.com): roda a API + o site a partir do `Dockerfile` deste repositório (plano Free).
- **TiDB Cloud Starter** (tidbcloud.com): banco de dados **compatível com MySQL**, grátis, sem cartão.

Variáveis de ambiente a configurar no Render:

| Nome | Valor |
|---|---|
| `ConnectionStrings__Default` | `Server=HOST;Port=4000;Database=guiafoco;User=USUARIO;Password=SENHA;SslMode=Required;CharSet=utf8mb4;` (dados do TiDB) |
| `Jwt__Key` | uma frase secreta com 32+ caracteres |

Na primeira execução a API cria o banco `guiafoco`, as tabelas, as perguntas e a conta de demonstração.

No plano gratuito do Render, o serviço "dorme" após 15 minutos sem acesso e leva cerca de
1 minuto para acordar no primeiro acesso.

**Aviso (LGPD/ECA):** esta é uma prova de conceito acadêmica. Na versão publicada, use apenas
dados fictícios. O artigo prevê que, na versão final, os dados das crianças fiquem só no dispositivo.

O `js/config.js` já aponta o site do GitHub Pages para `https://guiafoco.onrender.com`;
se o endereço do Render for outro, troque nesse arquivo.

---

## Problemas comuns
| O que aparece | O que fazer |
|---|---|
| `Unable to connect to any of the specified MySQL hosts` / `Banco indisponível (tentativa X/10)` | O MySQL não está ligado. Faça o passo 2. |
| `Access denied for user 'guiafoco'` | Usuário ou senha do banco diferentes. Confira o passo 2 (Opção B) ou ajuste `ConnectionStrings:Default` no `appsettings.json`. |
| Site mostra "Não foi possível conectar à API" | A janela do `dotnet run` foi fechada. Rode de novo. |
| `Port 3306 is already in use` (Docker) | Já existe um MySQL instalado no Windows. Use a Opção B. |
| `address already in use` na porta 5080 | A API já está rodando em outra janela. |

## Configurações (`GuiaFoco.Api/appsettings.json`)
| Chave | O que faz |
|---|---|
| `ConnectionStrings:Default` | Conexão com o MySQL |
| `Jwt:Key` | Chave do login. Para publicar, troque por uma chave secreta sua (32+ caracteres). |
| `Cors:Origins` | Sites que podem chamar a API de fora (já inclui o GitHub Pages) |
| `App:TimeZone` | Fuso usado para "hoje" e horário permitido (`America/Manaus`) |
| `App:EnableDemo` | Liga a conta e o botão de demonstração |
| `Motor:Janela` / `Motor:Dominio` | RN04: quantas respostas avaliar (10) e a meta de acertos (0.8) |
| `Motor:ErrosReforco` / `Motor:LatenciaMs` | RN03: erros seguidos (2) e tempo máximo de resposta (8000 ms) |

## Rotas da API
| Tela | Rota |
|---|---|
| Entrar / Criar conta / Demonstração | `POST /api/auth/login` · `POST /api/auth/register` · `POST /api/auth/demo` |
| Restaurar login ao recarregar | `GET /api/auth/me` |
| Início | `GET /api/criancas/{id}/resumo` |
| Criança | `GET/PUT /api/criancas/{id}` |
| Desempenho | `GET /api/criancas/{id}/desempenho` · `GET /api/criancas/{id}/recomendacao` |
| Tempo de tela | `GET /api/criancas/{id}/uso-hoje` · `PUT /api/criancas/{id}/configuracoes` |
| Sessões | `POST /api/sessoes` · `PATCH /api/sessoes/{id}/encerrar` · `POST /api/sessoes/{id}/intervencao` |
| Desafios | `GET /api/desafios` · `GET /api/desafios/{id}/perguntas` · `POST /api/respostas` |
| Trilha (grafo + A\*) | `GET /api/criancas/{id}/trilha` · `GET /api/criancas/{id}/atividade?no=&quantidade=` · `POST /api/criancas/{id}/nivelamento` |
| Jogos | `POST /api/jogos/resultado` |
| Gráficos, conquistas e relatório | `GET /api/criancas/{id}/evolucao?dias=14` · `/conquistas` · `/relatorio?dias=7` |
| Várias crianças | `GET/POST /api/criancas` · `DELETE /api/criancas/{id}` |

Senhas são guardadas com BCrypt, cada rota confere se a criança pertence ao responsável logado e
a resposta certa nunca é enviada ao site antes de a criança responder.
