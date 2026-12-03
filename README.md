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

> **Aviso importante:** o GuiaFoco é uma Prova de Conceito (PoC) acadêmica. Na demonstração pública, utilize somente dados fictícios. A intervenção no tempo de tela é simulada dentro da própria aplicação web: o sistema não monitora, intercepta nem bloqueia aplicativos externos no sistema operacional do dispositivo.

---

## 📋 1. Apresentação

O **GuiaFoco** é uma Prova de Conceito (PoC) web desenvolvida como Trabalho de Conclusão de Curso do Bacharelado em Ciência da Computação do Centro Universitário CEUNI – FAMETRO. A solução foi concebida para crianças de **5 a 8 anos**, em fase de alfabetização, e propõe transformar parte do tempo de uso de dispositivos digitais em oportunidades de atividades educativas.

A proposta utiliza o conceito de **pedágio cognitivo**: em vez de se limitar a um bloqueio estático, o sistema apresenta microdesafios educacionais após o limite de tempo configurado no ambiente simulado. As atividades contemplam leitura, reconhecimento de letras e sílabas, memória e atenção.

A progressão é organizada por uma trilha de aprendizagem representada por um **grafo direcionado ponderado**, cuja navegação utiliza uma matriz de adjacência e o algoritmo de busca heurística **A***. O mecanismo considera indicadores operacionais de desempenho, como acertos, erros e latência de resposta, para orientar a seleção de desafios e os caminhos de reforço.

O desenvolvimento reúne interface web, API REST e banco de dados relacional. A versão atual demonstra o conceito dentro do navegador e não corresponde a um aplicativo móvel nativo com monitoramento de outros aplicativos em segundo plano.

## 🎯 2. Objetivos e público-alvo

### 2.1 Objetivo geral

Desenvolver uma Prova de Conceito web do GuiaFoco capaz de organizar intervenções educativas por meio de microdesafios adaptativos, utilizando uma trilha de alfabetização baseada em grafos e indicadores de desempenho.

### 2.2 Objetivos específicos

- Modelar a trilha de aprendizagem fonética por meio da Teoria dos Grafos e de matrizes de adjacência.
- Desenvolver um mecanismo adaptativo baseado em busca heurística A*.
- Utilizar o tempo de resposta e a taxa de erros como indicadores operacionais para orientar a dificuldade dos desafios.
- Implementar uma experiência web para responsáveis e crianças.
- Registrar respostas e informações de utilização para permitir o acompanhamento do desempenho.
- Demonstrar a intervenção educativa após o limite de tempo configurado no ambiente simulado.

### 2.3 Público-alvo

Crianças de **5 a 8 anos** em fase de alfabetização, com acompanhamento de pais ou responsáveis.

## ✨ 3. Funcionalidades do sistema

- **Cadastro e autenticação:** acesso dos responsáveis à aplicação.
- **Gerenciamento do perfil infantil:** cadastro e consulta das informações da criança.
- **Configuração do tempo de uso:** definição de parâmetros de utilização pelo responsável.
- **Ambiente infantil:** espaço de interação da criança com as atividades educativas.
- **Simulação do uso do celular:** apresentação de aplicativos fictícios e demonstração do fluxo de intervenção dentro da aplicação web.
- **Microdesafios educativos:** atividades de leitura, reconhecimento de letras, associação, memória e atenção.
- **Trilha adaptativa:** mapa de habilidades organizado por pré-requisitos, com caminhos de progressão e reforço.
- **Mecanismo heurístico:** serviço MotorTrilha com grafo direcionado, matriz de adjacência e algoritmo A*.
- **Teste de nivelamento:** atividade inicial para apoiar a identificação do nível de partida da criança.
- **Registro de desempenho:** armazenamento de respostas, acertos, erros e latência.
- **Jogos educativos:** modalidades de Memória e Atenção.
- **Painel do responsável:** visualização de indicadores, evolução, conquistas e relatórios.
- **Relatórios por período:** consulta de sessões, tempo de utilização, respostas, taxa de acertos e habilidades trabalhadas.

> **Escopo da implementação:** as funcionalidades de intervenção no tempo de tela são demonstradas em um ambiente simulado no navegador. A PoC não executa interceptação nativa nem bloqueia aplicativos de terceiros.

## 📐 4. Requisitos do sistema

Os requisitos abaixo reproduzem a especificação apresentada no artigo final. A coluna de observações diferencia o comportamento especificado daquilo que está efetivamente demonstrado na PoC web.

### 4.1 Requisitos funcionais (RF)

Os requisitos funcionais definem as funções que o sistema deve executar para realizar a proposta de intervenção adaptativa.

| Identificador | Nome | Descrição | Observação sobre a PoC |
|---|---|---|---|
| **RF01** | Configuração de Temporizador | O sistema deve permitir que o usuário adulto (pais/responsáveis) defina um limite de tempo contínuo para o uso de aplicativos de entretenimento passivo, tomando como referência recomendada as diretrizes pediátricas vigentes: máximo de 1 hora diária para crianças de 5 anos e de 1 a 2 horas diárias para crianças de 6 a 8 anos. | A configuração e a contagem são demonstradas no ambiente web. |
| **RF02** | Interceptação em Segundo Plano | O sistema deve atuar como um serviço em segundo plano (background), monitorando o tempo de uso e sobrepondo a tela do dispositivo assim que o limite configurado for atingido. | **Não implementado em nível de sistema operacional.** A PoC apresenta uma simulação dentro da própria aplicação web. |
| **RF03** | Apresentação do Microdesafio | Imediatamente após a interceptação, o sistema deve exibir um microdesafio fonético (sílabas/palavras), selecionado a partir do grafo de aprendizagem, exigindo interação ativa da criança. | Os microdesafios são apresentados no ambiente infantil e associados à trilha de aprendizagem. |
| **RF04** | Coleta de Indicadores de Desempenho | Durante a resolução do desafio, o sistema deve registrar a precisão da resposta (acertos e erros) e calcular a latência em milissegundos como indicadores comportamentais de rendimento. | A aplicação registra respostas e indicadores utilizados pelo mecanismo adaptativo. |
| **RF05** | Adaptação Heurística (IA) | O sistema utilizará o algoritmo A* para processar os indicadores de desempenho (latência e taxa de erros); caso esses parâmetros ultrapassem os limiares operacionais de queda de rendimento ou sobrecarga cognitiva momentânea, a IA deve recalcular a rota na matriz de adjacência para um desafio de menor complexidade. | Implementado no serviço MotorTrilha, com critérios operacionais de reforço e progressão. |
| **RF06** | Liberação da Interface | O sistema só deve desbloquear a tela e devolver o acesso ao aplicativo original após a conclusão correta do microdesafio. | A continuidade é representada no fluxo simulado da aplicação; não há desbloqueio de aplicativos externos. |

**Nota sobre RF04 e RF05:** a latência de resposta e a taxa de erros são utilizadas estritamente como indicadores quantitativos de desempenho e parâmetros heurísticos de dificuldade na tarefa. Não constituem diagnóstico clínico ou psicométrico validado de fadiga cognitiva.

### 4.2 Requisitos não funcionais (RNF)

Os requisitos não funcionais estabelecem características de qualidade e restrições relacionadas à execução, segurança, desempenho e portabilidade da aplicação.

| Identificador | Atributo de qualidade | Descrição / restrição |
|---|---|---|
| **RNF01** | Disponibilidade (Computação em Nuvem) | O sistema deve estar disponível por meio da plataforma Render, utilizando conexão com a internet para acessar a API e o banco de dados MySQL. O Service Worker deve permitir o armazenamento em cache dos arquivos estáticos da aplicação, sem garantir o funcionamento integral em modo offline. |
| **RNF02** | Privacidade e Segurança (LGPD e ECA) | Em observância aos princípios de proteção de dados pessoais, à Lei Geral de Proteção de Dados Pessoais (LGPD) e ao Estatuto da Criança e do Adolescente (ECA), o sistema deve utilizar autenticação por tokens JWT (JSON Web Token) e armazenamento de senhas por meio de hash com BCrypt, protegendo o acesso às informações dos responsáveis e das crianças. |
| **RNF03** | Desempenho e Eficiência | O sistema deve executar as operações de consulta, registro de respostas e processamento das trilhas de aprendizagem de maneira eficiente, evitando operações desnecessárias que possam comprometer o desempenho e a utilização da aplicação. |
| **RNF04** | Complexidade Computacional e Desempenho | A verificação de adjacência entre os nós do grafo deve ocorrer em tempo constante, O(1), por meio de uma matriz de adjacência mantida em memória, facilitando as consultas de transição entre os desafios e o processamento do algoritmo A*. |
| **RNF05** | Portabilidade e Padrão Visual | A PoC deve ser desenvolvida com tecnologias web (HTML5, CSS3 e JavaScript), garantindo interface responsiva e compatibilidade com navegadores modernos. A aplicação deve utilizar recursos PWA, como Manifest e Service Worker, e permitir a conteinerização por meio do Docker. |

## 📏 5. Regras de negócio

As regras de negócio estabelecem as condições e restrições que determinam o funcionamento do GuiaFoco durante a intervenção, a liberação do ambiente, a adaptação dos desafios, a evolução na trilha e a proteção dos registros.

| Identificador | Regra | Condição lógica e restrições |
|---|---|---|
| **RN01** | Critério de Disparo da Intervenção | A intervenção educativa no ambiente simulado deve ser acionada quando o temporizador atingir o limite de tempo configurado pelo responsável, interrompendo o fluxo de utilização do ambiente de entretenimento. |
| **RN02** | Política de Sucesso e Liberação | O ambiente simulado de entretenimento somente deve ser liberado mediante resposta correta ao microdesafio. Respostas incorretas não geram punição de tempo, mas mantêm a criança na atividade, permitindo novas tentativas. |
| **RN03** | Condição de Adaptação Heurística | Se a latência ultrapassar o limiar operacional definido pelo perfil etário ou houver dois erros consecutivos no mesmo nó, o motor de trilhas deve considerar esses indicadores no cálculo do algoritmo A*, priorizando um caminho de reforço conforme os pré-requisitos de aprendizagem. Nos testes funcionais descritos no artigo, a condição de latência considera a média das três últimas respostas. A retomada da habilidade exige três acertos no pré-requisito. |
| **RN04** | Restrição de Evolução no Grafo | O avanço para o próximo nó do grafo requer que a taxa de acertos no nó atual seja igual ou superior a **80%**, considerando uma janela amostral das últimas **10 respostas registradas**. |
| **RN05** | Inviolabilidade de Dados Sensíveis | As métricas de erros, acertos e latência devem ser armazenadas no banco de dados MySQL, por meio da API do sistema. O acesso a essas informações deve utilizar os mecanismos de autenticação e proteção implementados na aplicação. |

### 5.1 Resumo do fluxo adaptativo

1. O responsável configura os parâmetros de utilização.
2. No ambiente de demonstração, o temporizador acompanha a sessão simulada.
3. Ao atingir o limite configurado, o ambiente apresenta a intervenção educativa.
4. A criança realiza o microdesafio e o sistema registra a resposta e a latência.
5. O MotorTrilha considera o desempenho recente e aplica as condições de reforço ou progressão.
6. A trilha é recalculada quando necessário, respeitando os pré-requisitos das habilidades.
7. O domínio de um nó considera o mínimo de 80% de acertos nas últimas dez respostas daquele nó.

> As regras RN01 e RN02 descrevem o comportamento da intervenção proposta, representado na PoC dentro do navegador. Elas não significam que a versão atual consiga controlar aplicativos externos do dispositivo.

## 🧠 6. Modelagem e mecanismo adaptativo

### 6.1 Grafo direcionado ponderado

A trilha de aprendizagem é modelada como um grafo direcionado ponderado **G = (V, E, w)**:

- **V (vértices):** representam estados de competência fonético-silábica, organizados por complexidade linguística.
- **E (arestas):** representam as transições pedagógicas possíveis entre habilidades.
- **w (pesos):** representam o custo associado às transições entre os nós.

As arestas podem representar progressão para um conteúdo mais complexo ou consolidação de uma habilidade anterior. A matriz de adjacência é construída em memória para apoiar as consultas de conexão entre os nós.

### 6.2 Algoritmo A*

O serviço **MotorTrilha** utiliza o algoritmo A* para buscar uma rota de menor custo na estrutura de aprendizagem. A avaliação dos nós considera a função:

`f(n) = g(n) + h(n)`

Em que:

- **g(n):** custo acumulado desde o estado inicial até o nó atual.
- **h(n):** estimativa heurística do custo restante até o objetivo.
- **f(n):** estimativa do custo total do caminho passando pelo nó avaliado.

O mecanismo adaptativo atualiza os custos das transições com base nos indicadores de desempenho e nos parâmetros definidos para a atividade. O replanejamento considera o domínio das habilidades, o desempenho recente, a dificuldade dos desafios e a fadiga estimada pela duração da sessão.

### 6.3 Indicadores utilizados

- Precisão das respostas (acertos e erros).
- Quantidade de erros consecutivos.
- Latência de resposta em milissegundos.
- Média das três últimas latências, utilizada na condição de reforço descrita nos testes funcionais.
- Percentual de acertos nas últimas dez respostas de um nó.
- Duração da sessão, considerada na estimativa operacional de fadiga.

**Importante:** os indicadores são parâmetros computacionais de desempenho durante a tarefa. Não são diagnóstico médico, psicológico, clínico ou psicométrico.

## 🏗️ 7. Arquitetura do sistema

A Prova de Conceito está organizada em três camadas principais: interface web, serviços de back-end e persistência de dados.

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
   ├── Controllers: endpoints e comunicação HTTP
   ├── Services: MotorTrilha, métricas, painel e autenticação
   ├── Data: contexto, mapeamento e inicialização
   ├── DTOs: transferência de dados
   └── Models: entidades da aplicação
   │
   │ Entity Framework Core + Pomelo
   ▼
Banco de dados MySQL
```

A interface apresenta as funcionalidades e envia requisições à API. O back-end aplica as regras de negócio, processa as atividades e intermedeia o acesso ao banco de dados. O serviço MotorTrilha consulta os nós e as arestas persistidos, constrói a matriz de adjacência em memória e executa a busca A*.

## 🧰 8. Tecnologias e ferramentas utilizadas

### 8.1 Front-end

| Tecnologia | Utilização |
|---|---|
| **HTML5** | Estrutura das telas de cadastro, autenticação, painel parental, ambiente infantil e microdesafios. |
| **CSS3** | Apresentação visual, estilos e responsividade da interface. |
| **JavaScript** | Interações, atualização das telas e requisições HTTP à API. |
| **localStorage** | Armazenamento local de informações necessárias à navegação, como dados de autenticação e preferências da interface. |
| **Manifest e Service Worker** | Recursos PWA e cache de arquivos estáticos, sem garantia de funcionamento integral offline. |

### 8.2 Back-end

| Tecnologia | Utilização |
|---|---|
| **C#** | Linguagem utilizada na camada de serviços. |
| **ASP.NET Core 8** | Desenvolvimento e disponibilização da API REST. |
| **Entity Framework Core** | Mapeamento objeto-relacional e comunicação com o banco de dados. |
| **Pomelo.EntityFrameworkCore.MySql** | Provedor utilizado na integração com o MySQL. |
| **JWT (JSON Web Token)** | Autenticação e proteção das rotas. |
| **BCrypt** | Geração de hash para armazenamento de senhas. |
| **Swagger / OpenAPI** | Documentação interativa das rotas da API. |

### 8.3 Banco de dados e infraestrutura

| Tecnologia / ferramenta | Utilização |
|---|---|
| **MySQL** | SGBD relacional utilizado na versão web. |
| **Docker** | Conteinerização do ambiente de execução. |
| **Docker Compose** | Inicialização dos serviços utilizados no ambiente local. |
| **Render** | Hospedagem da aplicação e da API. |
| **Visual Studio Code** | Ambiente de edição e manutenção do código-fonte. |
| **Live Server** | Apoio à execução e aos testes iniciais da interface web. |

O SQLite foi considerado no planejamento inicial, mas **não integra a persistência da versão web atual**. Seu uso é previsto como possibilidade para uma futura versão móvel com armazenamento local.

## ⚙️ 9. Pré-requisitos

Para executar o projeto localmente, são necessários:

- Windows, Linux ou macOS.
- **.NET 8 SDK**.
- **MySQL** ou Docker Desktop com Docker Compose.
- Git, caso deseje clonar o repositório.

## 💻 10. Instalação e execução

### 10.1 Clonar o repositório

```bash
git clone https://github.com/CamilaCavalcante-TI/GuiaFoco-2.3.git
cd GuiaFoco-2.3
```

### 10.2 Iniciar o banco de dados

Com o Docker Desktop em execução, utilize:

```bash
docker compose up -d
```

O projeto contém configuração de ambiente local por Docker Compose. Caso utilize uma instalação própria do MySQL, ajuste a string de conexão conforme as configurações da API.

### 10.3 Restaurar dependências e executar a API

```bash
cd GuiaFoco.Api
dotnet restore
dotnet run
```

A API disponibiliza a aplicação web e os endpoints configurados no projeto. Consulte o endereço indicado no terminal após a inicialização. O Swagger pode ser acessado pelo caminho `/swagger`, quando habilitado no ambiente.

> Antes de iniciar, confirme se o serviço MySQL está ativo e se a string de conexão corresponde ao ambiente local. Não publique senhas nem chaves de autenticação no repositório.

## 🔧 11. Configuração e segurança do ambiente

As configurações de execução são mantidas nos arquivos de configuração da API e/ou em variáveis de ambiente. Entre os dados necessários estão:

- String de conexão com o banco MySQL.
- Chave de assinatura dos tokens JWT.
- Origens autorizadas para comunicação com a API (CORS).
- Parâmetros operacionais do mecanismo adaptativo.

Não inclua credenciais reais, chaves JWT ou dados pessoais em arquivos versionados. Para ambientes publicados, utilize variáveis de ambiente e mantenha os dados de demonstração fictícios.

## 🌐 12. Publicação e demonstração

- **Aplicação web:** [Acessar o GuiaFoco](https://camilacavalcante-ti.github.io/GuiaFoco-2.3/)
- **API hospedada na Render:** [https://guiafoco.onrender.com](https://guiafoco.onrender.com)
- **Documentação Swagger:** [Abrir Swagger](https://guiafoco.onrender.com/swagger)

A demonstração reúne a área do responsável, a experiência infantil, a trilha adaptativa, os microdesafios e a simulação do uso do celular. Os aplicativos exibidos no modo celular são fictícios e fazem parte do ambiente demonstrativo.

## 📖 13. Como utilizar

1. Acesse a aplicação web pelo endereço de demonstração.
2. Utilize o fluxo de cadastro ou autenticação disponível.
3. Na área do responsável, consulte o perfil infantil e as configurações de uso.
4. Acesse o ambiente infantil para visualizar os microdesafios e a trilha de aprendizagem.
5. Realize as atividades para que as respostas sejam registradas.
6. Consulte o painel e os relatórios para visualizar os indicadores apresentados pelo sistema.

> Utilize somente dados fictícios na demonstração pública. O fluxo de intervenção é executado dentro do próprio GuiaFoco web.

## 🔌 14. API e comunicação

A API REST é responsável por receber as requisições da interface, aplicar as regras de negócio, consultar e persistir informações e disponibilizar os dados utilizados pelo painel do responsável e pelo ambiente infantil.

A documentação interativa das rotas é disponibilizada pelo Swagger/OpenAPI quando habilitada na configuração de execução. Como as rotas podem evoluir durante a manutenção do projeto, consulte o Swagger do ambiente em execução para obter a relação atualizada de endpoints, parâmetros e modelos de requisição.

## 📁 15. Estrutura do projeto

A estrutura geral do repositório está organizada da seguinte forma:

```text
GuiaFoco-2.3/
├── GuiaFoco.Api/
│   ├── Controllers/          # Endpoints da API REST
│   ├── Data/                 # Contexto e acesso a dados
│   ├── Dtos/                 # Objetos de transferência de dados
│   ├── Models/               # Entidades do sistema
│   ├── Services/             # Serviços e mecanismo MotorTrilha
│   └── wwwroot/              # Interface web disponibilizada pela API
│       ├── css/              # Estilos
│       ├── img/              # Imagens e identidade visual
│       ├── js/               # Scripts da interface
│       └── ...               # Páginas e recursos estáticos
├── database/                 # Arquivos relacionados ao banco
├── docs/                     # Documentação do projeto
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## 🔒 16. Segurança, privacidade e LGPD

O GuiaFoco foi especificado considerando a proteção das informações dos responsáveis e das crianças, em alinhamento aos princípios da **Lei Geral de Proteção de Dados Pessoais (LGPD — Lei nº 13.709/2018)** e às disposições de proteção da criança e do adolescente previstas no **Estatuto da Criança e do Adolescente (ECA)**.

### 16.1 Medidas técnicas descritas no projeto

- **Autenticação JWT:** a API utiliza tokens para autenticar as sessões e proteger rotas que exigem acesso autorizado.
- **Proteção de senhas com BCrypt:** as senhas são armazenadas por meio de hash, evitando sua gravação em texto aberto.
- **Verificação de vínculo:** as rotas protegidas verificam a associação entre a criança consultada e o responsável autenticado.
- **Proteção de informações dos desafios:** a API controla o envio das informações dos microdesafios, evitando disponibilizar a alternativa correta antes do registro da resposta.
- **Proteção dos registros:** as métricas de acertos, erros e latência são armazenadas no MySQL por meio da API, com acesso sujeito aos mecanismos de autenticação implementados.

### 16.2 Dados tratados pela aplicação

No escopo funcional descrito no artigo, a aplicação mantém informações relacionadas a:

- Cadastro e autenticação dos responsáveis.
- Perfil e informações cadastrais das crianças.
- Configurações de utilização.
- Sessões e intervenções registradas.
- Desafios, perguntas, alternativas e respostas.
- Nós e arestas da trilha de aprendizagem.
- Indicadores de desempenho, como acertos, erros e latência.
- Informações de jogos, evolução e conquistas.

### 16.3 Cuidados e limites da PoC

O uso de JWT e BCrypt representa medidas técnicas de segurança, mas **não significa, isoladamente, que a aplicação esteja integralmente adequada à LGPD**. A utilização em contexto real com dados de crianças exige avaliação jurídica, técnica e organizacional adicional, incluindo definição de finalidade e base legal, transparência, controle de acesso, retenção e descarte de dados, atendimento aos direitos dos titulares e observância do melhor interesse da criança.

A demonstração pública deve utilizar dados fictícios. Este projeto acadêmico não deve ser utilizado como repositório de informações reais de crianças sem as avaliações e providências necessárias.

## ♿ 17. Acessibilidade e usabilidade

O projeto considera princípios de usabilidade e as diretrizes **WCAG 2.2**, publicadas pelo W3C, como referência para contraste, legibilidade e dimensionamento adequado dos elementos interativos ao público infantil.

A interface foi organizada para separar a experiência do responsável e a experiência da criança, apresentando atividades de forma visual e interativa. A facilidade de uso também foi investigada por meio do formulário de validação.

A avaliação positiva dos participantes não deve ser interpretada como certificação de conformidade WCAG. Uma avaliação formal com tecnologias assistivas e testes específicos de acessibilidade permanece necessária.

## 🧪 18. Testes e validação

### 18.1 Testes funcionais

Foram realizados testes funcionais em ambiente controlado para verificar:

- Navegação e acesso à aplicação.
- Cadastro e autenticação.
- Gerenciamento de configurações.
- Apresentação dos microdesafios.
- Registro das respostas.
- Consulta à trilha de aprendizagem.
- Atualização dos indicadores do painel parental.
- Funcionamento dos jogos de Memória e Atenção.
- Aplicação das regras RN03 e RN04 pelo mecanismo adaptativo.

Os testes do mecanismo MotorTrilha verificaram a consulta da trilha, o registro das respostas, a atualização dos indicadores e a execução das condições de reforço e domínio. Esses testes demonstram o funcionamento lógico da PoC em ambiente controlado, não a eficácia pedagógica da adaptação.

### 18.2 Validação de uso com participantes

A validação de uso foi realizada por meio de formulário, com **29 respostas**. Os resultados representam a percepção declarada dos participantes sobre a versão testada.

| Indicador avaliado | Resultado |
|---|---:|
| Facilidade de utilização — média | **4,76 / 5** |
| Participantes que realizaram as tarefas sem ajuda | **28 de 29 (96,6%)** |
| Participantes que atribuíram nota máxima ao funcionamento no dispositivo | **27 de 29 (93,1%)** |
| Participantes que afirmaram que recomendariam o GuiaFoco | **28 de 29 (96,6%)** |
| Participantes que afirmaram que o sistema superou totalmente as expectativas | **22 de 29 (75,9%)** |

Os resultados indicam uma percepção favorável da experiência de utilização da PoC. Entretanto, não correspondem a medidas diretas de aprendizagem infantil, nem comprovam evolução na leitura, na escrita ou na retenção fonética.

### 18.3 Limitações da avaliação

- A validação de uso contou com 29 participantes e foi baseada em respostas a formulário.
- Não foi realizada avaliação longitudinal com crianças.
- Não foram aplicados testes padronizados de alfabetização.
- Não foram apresentados testes de carga ou medições instrumentadas de CPU, memória, bateria, disponibilidade ou tempo médio de resposta da API.
- A avaliação de facilidade de uso não substitui uma avaliação formal de acessibilidade.

## ⚠️ 19. Limitações conhecidas

- A intervenção no tempo de utilização é simulada dentro da aplicação web.
- A PoC não monitora, intercepta nem bloqueia aplicativos externos no sistema operacional do dispositivo.
- Não há serviço nativo em segundo plano para realizar a interceptação proposta fora do navegador.
- O Service Worker permite cache de arquivos estáticos, mas não garante funcionamento integral offline.
- O SQLite não integra a persistência da versão web atual.
- A estimativa de fadiga é um parâmetro operacional do mecanismo heurístico e não constitui diagnóstico clínico ou psicométrico.
- Os indicadores demonstrativos apresentados em relatórios são fictícios e não correspondem a resultados reais de aprendizagem.
- Os testes funcionais realizados não comprovam eficácia pedagógica ou melhoria na alfabetização.

## 🔭 20. Trabalhos futuros

- Desenvolver uma aplicação móvel nativa.
- Integrar recursos autorizados pelo sistema operacional para acompanhar o tempo de uso e realizar intervenções fora do navegador.
- Implementar persistência local com SQLite para ampliar o funcionamento em situações sem conexão com a internet.
- Realizar testes instrumentados de desempenho.
- Ampliar as avaliações de acessibilidade e usabilidade.
- Realizar estudos com crianças, observando os procedimentos éticos aplicáveis, para avaliar a adequação pedagógica das atividades, a progressão das habilidades e a contribuição do mecanismo adaptativo para o processo de alfabetização.

## 🎓 21. Sobre o trabalho

Trabalho de Conclusão de Curso do Bacharelado em Ciência da Computação — Centro Universitário CEUNI / FAMETRO.

**Título:** GuiaFoco: Desenvolvimento de um Sistema de Intervenção Adaptativa com IA para Alfabetização Infantil.

**Autores**
- Camila Cavalcante Moura de Carvalho
- Marcos Victor da Silva Pereira

**Orientadora:** Profa. Luana Magalhães Leal

**Ano:** 2026

---

<p align="center">
  Desenvolvido para fins acadêmicos como Prova de Conceito de intervenção adaptativa para alfabetização infantil.
</p>
