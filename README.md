# GUIAFOCO

### Sistema de intervenção adaptativa baseado em IA para alfabetização infantil

<p align="center">
  <img src="docs/guiafoco-banner.svg" alt="Banner do GuiaFoco com identidade visual educativa" width="100%">
</p>

<p align="center">
  <strong>Uma experiência educativa que transforma o tempo de tela em oportunidades de aprendizagem.</strong>
</p>

<p align="center">
  <a href="https://camilacavalcante-ti.github.io/GuiaFoco-2.3/">🌐 Acessar sistema</a> •
  <a href="https://guiafoco.onrender.com/swagger">📚 API / Swagger</a> •
  <a href="https://github.com/CamilaCavalcante-TI/GuiaFoco-2.3/issues">🐛 Reportar problema</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-Prova%20de%20Conceito%20(PoC)-2E8B57" alt="Status: PoC">
  <img src="https://img.shields.io/badge/.NET-8.0-512BD4?logo=dotnet&logoColor=white" alt=".NET 8">
  <img src="https://img.shields.io/badge/C%23-ASP.NET%20Core-512BD4?logo=csharp&logoColor=white" alt="C# ASP.NET Core">
  <img src="https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white" alt="MySQL">
  <img src="https://img.shields.io/badge/license-Acadêmico-lightgrey" alt="Projeto acadêmico">
</p>

> **Aviso:** o GuiaFoco é um protótipo acadêmico. Utilize somente dados fictícios na demonstração. A versão web simula a intervenção dentro do próprio sistema e não monitora nem bloqueia aplicativos externos do celular.

---

## 📋 1. Apresentação

O **GuiaFoco** é uma Prova de Conceito (PoC) web desenvolvida como Trabalho de Conclusão de Curso de Ciência da Computação do Centro Universitário CEUNI – FAMETRO. A solução foi concebida para crianças de **5 a 8 anos**, em fase de alfabetização, e propõe transformar parte do tempo de uso de dispositivos digitais em oportunidades de atividades educativas.

Em vez de apresentar apenas uma restrição de acesso, a proposta organiza microdesafios de leitura, memória e atenção. A progressão das atividades é orientada por uma trilha adaptativa, representada por um grafo direcionado. O mecanismo computacional considera os registros de desempenho para selecionar atividades e indicar reforços.

O desenvolvimento reúne interface web, API REST e banco de dados relacional. A intervenção no tempo de tela é demonstrada em um ambiente simulado dentro da própria aplicação.

## ✨ 2. Sobre o projeto

O sistema apresenta uma área destinada ao responsável e uma experiência infantil para a realização das atividades. O responsável pode configurar parâmetros de uso e acompanhar indicadores de utilização e progresso. No ambiente infantil, são apresentados desafios educativos e uma trilha organizada por habilidades e pré-requisitos.

### 2.1 Objetivo

Propor uma experiência digital que associe o uso do dispositivo a atividades de apoio à alfabetização infantil, utilizando uma trilha adaptativa para orientar a apresentação dos desafios.

### 2.2 Público-alvo

Crianças de **5 a 8 anos** em fase de alfabetização, com acompanhamento de seus responsáveis.

## 🚀 3. Funcionalidades

- **Área do responsável:** cadastro, autenticação e gerenciamento do perfil infantil.
- **Configuração do uso:** definição de limite diário, duração da sessão e período permitido.
- **Simulação da intervenção:** ambiente que representa o uso de aplicativos fictícios e apresenta uma atividade educativa quando a condição configurada é atingida.
- **Microdesafios educativos:** atividades de leitura, reconhecimento de letras e sílabas, memória e atenção.
- **Trilha adaptativa:** mapa de habilidades organizado por pré-requisitos, com estados de domínio, prática, liberação e reforço.
- **Mecanismo heurístico:** algoritmo A* aplicado ao grafo para calcular uma rota de menor custo considerando domínio, desempenho recente, dificuldade e fadiga estimada pela duração da sessão.
- **Regras de progressão e reforço:** aplicação das regras RN03 e RN04 para orientar a retomada de pré-requisitos e o avanço entre habilidades.
- **Acompanhamento parental:** painel com indicadores, gráficos de evolução, conquistas e relatórios.
- **Acessibilidade e personalização:** recursos de contraste e modo de exibição disponíveis na interface.

## 📐 4. Requisitos e regras de negócio

### 4.1 Requisitos funcionais contemplados na PoC

| Requisito | Descrição | Implementação na versão web |
|---|---|---|
| RF01 | Configuração do tempo de uso | Configurações de limite e período permitido pelo responsável |
| RF02 | Intervenção após o tempo configurado | Simulação dentro do ambiente web; não há interceptação nativa de outros aplicativos |
| RF03 | Apresentação de microdesafios | Desafios selecionados conforme a trilha de aprendizagem |
| RF04 | Registro do desempenho | Registro de acertos, erros e tempo de resposta |
| RF05 | Adaptação heurística | MotorTrilha com grafo, matriz de adjacência e A* |
| RF06 | Liberação após conclusão | O fluxo simulado considera a resposta ao desafio para a continuidade da sessão |

### 4.2 Regras de negócio do mecanismo adaptativo

| Regra | Funcionamento |
|---|---|
| RN03 — Reforço | Dois erros consecutivos no mesmo nó ou média das três últimas latências acima do limite do perfil etário podem acionar o retorno ao pré-requisito. A retomada ocorre após três acertos no pré-requisito. |
| RN04 — Domínio | Uma habilidade é considerada dominada quando há pelo menos 80% de acertos nas últimas dez respostas daquele nó. |

Os limites utilizados pelo mecanismo são parâmetros operacionais da aplicação. A estimativa de fadiga é computacional e **não constitui diagnóstico clínico ou psicométrico**.

## 🧩 5. Tecnologias utilizadas

### Front-end
- **HTML5** — estrutura das páginas.
- **CSS3** — estilos, identidade visual e responsividade.
- **JavaScript** — interações, atualização das telas e comunicação com a API.
- **Progressive Web App (PWA)** — manifesto e Service Worker para cache de arquivos estáticos.

### Back-end
- **C#** — linguagem da API.
- **ASP.NET Core 8** — implementação da API REST e disponibilização do site.
- **Entity Framework Core** — mapeamento objeto-relacional.
- **Pomelo.EntityFrameworkCore.MySql** — provedor de acesso ao MySQL.
- **JWT** — autenticação baseada em token.
- **BCrypt** — hash de senhas.
- **Swagger / OpenAPI** — documentação e exploração das rotas.

### Banco de dados e infraestrutura
- **MySQL** — armazenamento relacional.
- **Docker e Docker Compose** — ambiente local de desenvolvimento.
- **Render** — hospedagem da aplicação.
- **Visual Studio Code** — ambiente de desenvolvimento.

## 🏗️ 6. Arquitetura do sistema

A PoC está organizada em três partes principais:

```text
Navegador
   │
   │ HTML5, CSS3 e JavaScript
   ▼
Interface Web — GuiaFoco.Api/wwwroot
   │
   │ Requisições HTTP / API REST
   ▼
Back-end — C# / ASP.NET Core 8
   ├── Controllers: autenticação, crianças, desafios, sessões e jogos
   ├── Services: MotorTrilha, métricas, painel e tokens
   ├── Data: contexto, atualização de esquema e carga inicial
   │
   ├── Entity Framework Core + Pomelo
   ▼
Banco de dados MySQL
```

O **MotorTrilha** carrega os nós e as arestas de aprendizagem persistidos no banco, constrói uma matriz de adjacência em memória e executa o algoritmo A* para calcular a rota. Os custos consideram o estado de domínio das habilidades, o desempenho recente, a dificuldade do desafio e a fadiga estimada pela duração da sessão.

## ⚙️ 7. Pré-requisitos

Para executar o projeto localmente, são necessários:

- Windows, Linux ou macOS.
- **.NET 8 SDK**.
- **MySQL 8** ou Docker Desktop com Docker Compose.
- Git (opcional, para clonar o repositório).

## 💻 8. Instalação e execução

### 8.1 Clonar o repositório

```bash
git clone https://github.com/CamilaCavalcante-TI/GuiaFoco-2.3.git
cd GuiaFoco-2.3
```

### 8.2 Iniciar o banco MySQL com Docker

Com o Docker Desktop em execução:

```bash
docker compose up -d
```

O arquivo `docker-compose.yml` disponibiliza o MySQL localmente na porta **3307**. Para utilizar uma instalação própria do MySQL, ajuste a configuração de conexão em `GuiaFoco.Api/appsettings.json` ou utilize variáveis de ambiente.

### 8.3 Executar a API e o site

```bash
cd GuiaFoco.Api
dotnet restore
dotnet run
```

A aplicação local utiliza os endereços:

- Site: [http://localhost:5080](http://localhost:5080)
- Swagger: [http://localhost:5080/swagger](http://localhost:5080/swagger), quando habilitado.
- Verificação de saúde: [http://localhost:5080/health](http://localhost:5080/health)

Mantenha o terminal aberto enquanto estiver utilizando o sistema. Para encerrar, pressione `Ctrl + C`.

> A API executa a inicialização do esquema e a carga inicial conforme as configurações do projeto. Confirme a conexão e as credenciais do MySQL antes de iniciar.

## 🔧 9. Configuração

As principais configurações locais ficam em `GuiaFoco.Api/appsettings.json`:

| Configuração | Finalidade |
|---|---|
| `ConnectionStrings:Default` | String de conexão do MySQL |
| `Jwt:Key` | Chave secreta usada para assinar tokens JWT |
| `Cors:Origins` | Origens autorizadas a acessar a API |
| `App:TimeZone` | Fuso horário utilizado pela aplicação |
| `Motor:Janela` | Quantidade de respostas consideradas no domínio (padrão: 10) |
| `Motor:Dominio` | Percentual mínimo de acertos (padrão: 0,8) |
| `Motor:ErrosReforco` | Quantidade de erros consecutivos para reforço (padrão: 2) |
| `Motor:LatenciaMs` | Limite padrão de latência (padrão: 8.000 ms) |
| `Motor:AcertosSaidaReforco` | Acertos necessários para sair do reforço (padrão: 3) |

**Segurança:** não publique chaves JWT, senhas ou credenciais pessoais. Em produção, configure os segredos por variáveis de ambiente e mantenha dados de demonstração fictícios.

## 🌐 10. Publicação e demonstração

- **Aplicação web (GitHub Pages):** [Acessar o GuiaFoco](https://camilacavalcante-ti.github.io/GuiaFoco-2.3/)
- **API hospedada na Render:** [https://guiafoco.onrender.com](https://guiafoco.onrender.com)
- **Documentação Swagger:** [Abrir Swagger](https://guiafoco.onrender.com/swagger)
- **Modo celular demonstrativo:** [Abrir modo celular](https://camilacavalcante-ti.github.io/GuiaFoco-2.3/celular.html) — experiência simulada no navegador.

A aplicação possui uma área destinada ao responsável e uma experiência infantil para a realização das atividades.

| Área | Conteúdo demonstrado |
|---|---|
| Painel do responsável | Indicadores de uso, progresso e recomendações |
| Trilha adaptativa | Mapa das habilidades e rota calculada pelo A* |
| Microdesafios | Atividades de leitura, memória e atenção |
| Simulação no modo celular | Fluxo de intervenção dentro da aplicação web |

## 📖 11. Como utilizar

1. Acesse a aplicação pelo link de demonstração.
2. Utilize o fluxo de acesso disponível na interface.
3. Na área do responsável, consulte o perfil infantil e as configurações de uso.
4. Acesse a experiência infantil para visualizar os desafios e a trilha de aprendizagem.
5. Consulte o painel para visualizar os indicadores e registros apresentados pelo sistema.

> A demonstração pública deve ser utilizada apenas com informações fictícias. A intervenção no tempo de tela é simulada dentro da aplicação web: o sistema não monitora nem bloqueia aplicativos externos do dispositivo.

## 🔌 12. Principais rotas da API

| Recurso | Rotas |
|---|---|
| Autenticação | `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/demo`, `GET /api/auth/me` |
| Crianças | `GET/POST /api/criancas`, `GET/PUT /api/criancas/{id}` |
| Desempenho | `GET /api/criancas/{id}/desempenho`, `GET /api/criancas/{id}/recomendacao` |
| Tempo de uso | `GET /api/criancas/{id}/uso-hoje`, `PUT /api/criancas/{id}/configuracoes` |
| Sessões | `POST /api/sessoes`, `PATCH /api/sessoes/{id}/encerrar`, `POST /api/sessoes/{id}/intervencao` |
| Desafios e respostas | `GET /api/desafios`, `GET /api/desafios/{id}/perguntas`, `POST /api/respostas` |
| Trilha adaptativa | `GET /api/criancas/{id}/trilha`, `GET /api/criancas/{id}/atividade`, `POST /api/criancas/{id}/nivelamento` |
| Jogos | `POST /api/jogos/resultado` |
| Evolução e relatórios | `GET /api/criancas/{id}/evolucao`, `GET /api/criancas/{id}/conquistas`, `GET /api/criancas/{id}/relatorio` |

A documentação interativa da API está disponível no Swagger quando habilitado no ambiente.

## 📁 13. Estrutura de pastas

```text
GuiaFoco-2.3/
├── GuiaFoco.Api/
│   ├── Controllers/          # Endpoints da API REST
│   ├── Data/                 # Contexto, atualização de esquema e dados iniciais
│   ├── Dtos/                 # Objetos de transferência de dados
│   ├── Models/               # Entidades do sistema
│   ├── Services/             # MotorTrilha, métricas, painel e autenticação
│   └── wwwroot/              # Aplicação web
│       ├── css/              # Estilos
│       ├── img/              # Logos, ícones e mascote
│       ├── js/               # Scripts da interface e integração com a API
│       ├── index.html        # Aplicação principal
│       ├── celular.html      # Modo celular simulado
│       ├── manifest.webmanifest
│       └── sw.js
├── database/
│   └── schema.sql            # Estrutura do banco
├── docs/
│   └── ARTIGO-x-SISTEMA.md   # Correspondência entre artigo e implementação
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## 🔒 14. Segurança, privacidade e proteção de dados

O projeto inclui autenticação por JWT, armazenamento de senhas com BCrypt e verificação de vínculo entre o responsável autenticado e os dados da criança consultada.

O GuiaFoco é uma PoC acadêmica e não deve receber dados reais de crianças na demonstração pública. A utilização em contexto real exige avaliação adicional de segurança, privacidade, consentimento e tratamento de dados pessoais, observando a legislação aplicável, incluindo a LGPD e as normas de proteção da criança e do adolescente.

## ♿ 15. Acessibilidade e usabilidade

A interface disponibiliza recursos de contraste e modos de exibição para apoiar a experiência de uso. A aplicação também foi organizada para apresentar as atividades de forma visual e adequada ao público infantil.

## ⚠️ 16. Limitações conhecidas

- A intervenção é simulada no ambiente web; a aplicação não monitora nem bloqueia aplicativos externos em nível de sistema operacional.
- Não há serviço nativo de execução em segundo plano para interceptar outros aplicativos.
- O Service Worker realiza cache de arquivos estáticos, mas não garante funcionamento completo offline.
- O mecanismo adaptativo utiliza regras e heurísticas computacionais; não realiza diagnóstico clínico ou pedagógico.
- Os resultados de validação apresentados correspondem à percepção de 29 participantes, não à eficácia da aprendizagem infantil.
- Os indicadores demonstrativos exibidos em relatórios não devem ser interpretados como resultados reais de aprendizagem.

## 📊 17. Validação de uso

A validação por formulário contou com **29 participantes**. Os principais resultados registrados no artigo foram:

| Indicador avaliado | Resultado |
|---|---:|
| Facilidade de uso — média | **4,76 / 5** |
| Realização das tarefas sem ajuda | **28 de 29 (96,6%)** |
| Avaliação máxima do funcionamento no dispositivo | **27 de 29 (93,1%)** |
| Intenção de recomendar o GuiaFoco | **28 de 29 (96,6%)** |

Os dados representam a percepção dos participantes sobre a experiência de utilização da PoC. Não foram realizados estudos longitudinais com crianças nem testes padronizados para medir evolução na leitura e na escrita.

## 🔭 18. Trabalhos futuros

- Desenvolvimento de uma aplicação móvel nativa.
- Integração com recursos autorizados do sistema operacional para acompanhamento do tempo de uso.
- Persistência local com SQLite para cenários sem conexão.
- Testes instrumentados de desempenho, acessibilidade e usabilidade.
- Estudos com crianças, sob os procedimentos éticos aplicáveis, para avaliar a adequação pedagógica das atividades e a progressão das habilidades.

## 🎓 19. Sobre o trabalho

Trabalho de Conclusão de Curso do Bacharelado em Ciência da Computação — Centro Universitário CEUNI / FAMETRO.

**Título:** GUIAFOCO: SISTEMA DE INTERVENÇÃO ADAPTATIVA BASEADO EM IA PARA ALFABETIZAÇÃO INFANTIL

**Autores**
- Camila Cavalcante Moura de Carvalho
- Marcos Victor da Silva Pereira

**Orientadora:** Profa. Luana Magalhães Leal

**Ano:** 2026

---

<p align="center">
  Desenvolvido para fins acadêmicos como Prova de Conceito de intervenção adaptativa para alfabetização infantil.
</p>
