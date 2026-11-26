# Artigo GuiaFoco × sistema (versão 2)

Referência: *GuiaFoco: Sistema de Intervenção Adaptativa Baseado em IA para Alfabetização Infantil*
(Camila Cavalcante, Marcos Victor, orient. Luana Leal). Atualizado em 25/11/2026 para a versão 2 do sistema.

Legenda: ✅ feito · 🟡 parcial · 📱 previsto para a versão móvel (trabalho futuro)

## Requisitos funcionais
| Req. | O que o artigo pede | Situação no sistema |
|---|---|---|
| RF01 | Responsável define limite de tempo | ✅ limite diário, "intervir após X min" e horário permitido, por criança |
| RF02 | Serviço em segundo plano que sobrepõe a tela | 🟡 simulado no site (verifica o uso a cada 30 s e abre o aviso). Serviço real 📱 |
| RF03 | Microdesafio **selecionado a partir do grafo** | ✅ `GET /api/criancas/{id}/atividade`: o motor escolhe o nó e as perguntas |
| RF04 | Registrar precisão e latência em ms | ✅ `respostas_crianca.acertou` e `tempo_resposta_ms` |
| RF05 | A* com latência e erros na heurística; rota de menor dificuldade se houver fadiga | ✅ `Services/MotorTrilha.cs`: o custo considera domínio, dificuldade (taxa < 50%) e fadiga (tempo de sessão) |
| RF06 | Só libera após resposta correta | 🟡 resposta errada mantém na pergunta; o aviso ainda tem o botão "Encerrar sessão" |

## Requisitos não funcionais
| Req. | Situação |
|---|---|
| RNF01 offline / SQLite local | 📱 a PoC usa API + MySQL (o artigo já diz isso na seção 3.3) |
| RNF02 sem dados para terceiros | ✅ nada sai do servidor próprio; a IA é heurística e roda na própria API. Exclusão da criança apaga todos os dados dela |
| RNF03 CPU/bateria | 📱 (o A* sobre 10 nós roda em microssegundos) |
| RNF04 matriz de adjacência O(1) | ✅ `double?[,] Matriz` montada a partir de `arestas_trilha`; exibida na tela Trilha |
| RNF05 PoC web HTML/CSS/JS | ✅ |

## Regras de negócio
| Regra | Situação |
|---|---|
| RN01 dispara ao atingir o limite | ✅ (também avisa fora do horário permitido) |
| RN02 errar não pune, gera nova tentativa | ✅ com dica por tipo de questão |
| RN03 latência acima do limite **ou 2 erros seguidos no mesmo nó** → Caminho de Reforço | ✅ volta ao pré-requisito da rota (aresta de reforço) até 3 acertos; limite de latência 8 s (configurável) |
| RN04 avanço de nó com ≥ 80% nos últimos 10 desafios do nó | ✅ exatamente assim; o site comemora quando a etapa é dominada |
| RN05 dados locais, apagados com o app | 📱 (na PoC: botão "Excluir criança" apaga tudo em cascata) |

## Diagrama de classes (artigo → código)
| Artigo | Código |
|---|---|
| `Responsavel`, `Crianca` | `Models/Entities.cs` |
| `SessaoTelemetria` | `SessaoUso` + `RespostaCrianca` + `ResultadoJogo` |
| `Microdesafio` | `Desafio` / `Pergunta` (campos novos `NoId` e `Tipo`) |
| `GrafoAlfabetizacao` | tabelas `nos_trilha` + `arestas_trilha` → matriz em `MotorTrilha` |
| `NoFonema` | `NoTrilha` (VOG1, VOG2, CON1, CON2, CON3, SIL1, SIL2, PAL1, PAL2, PAL3) |
| `MotorIA_Heuristica` | `Services/MotorTrilha.cs` (A*, RN03, RN04) |

## Adaptação pela idade (perfil) + desempenho
| Idade | Alternativas | Perguntas/rodada | RN03: lento acima de | Fadiga no A* | Memória | Atenção | Áudio | Nivelamento |
|---|---|---|---|---|---|---|---|---|
| até 5 | 3 | 3 | 12 s | × 1,5 | 4 pares | 20 letras / 60 s | automático | não (começa nas vogais) |
| 6–7 | 4 | 5 | 8 s | × 1,0 | 6 pares | 30 letras / 40 s | 6 anos: automático | 6: VOG1–CON1 · 7: até SIL1 |
| 8+ | 4 | 6 | 6 s | × 0,8 | 8 pares | 36 letras / 30 s | botão | até SIL2 |

Nivelamento: 2 perguntas por etapa; etapas acertadas de primeira (em sequência) contam como dominadas.
Se a criança passar a errar muito numa etapa pulada (< 50% em 3+ respostas), ela volta a ser praticada.
As respostas do teste não disparam a RN03.

## O grafo
- **Vértices (10)**: Vogais A,E,I → Vogais O,U → Consoantes B,P,M / D,T,N / F,V,L,S → Sílabas BA..BU / com M,P,T → Letra inicial → Juntar sílabas → Completar a palavra.
- **Arestas de avanço (14)** com custo: caminho completo = 1 por passo; atalhos = 1,8 a 2,5. Cada uma tem a aresta inversa de **reforço**.
- **A\***: `custo(u,v) = base × (v dominado ? 0,25 : 1) + 0,5 (se taxa recente < 50%) + fadiga × 0,3 × dificuldade/5`;
  `h(v) = passos até a meta × 0,25` (admissível → rota ótima).
- Efeito: uma criança nova segue o caminho completo; quando ela já domina etapas de um atalho, o A* passa a preferir o atalho.

## Trechos do artigo para atualizar
- **3.3** dizia "recomendação por regras" e "A* como trabalho futuro": agora o A* e as regras RN03/RN04 estão implementados.
- **3.3** *localStorage*: os dados ficam no MySQL via API. O navegador guarda só o login e as preferências visuais.
- **3.3** *endpoints /api/teste e /api/banco*: não existem. Há API completa com JWT.
- **3.4** acrescentar: jogos de Memória e Atenção, gráficos de evolução, conquistas, várias crianças e relatório do período.
- **Resultados**: dá para citar a tela Trilha (mapa + rota + matriz) como evidência do RF03, RF05 e RNF04.
- Declaração de uso de IA: incluir o Claude (Anthropic), usado na geração do back-end e na integração.
