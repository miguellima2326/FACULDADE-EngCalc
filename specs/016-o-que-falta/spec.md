# Spec 016 — O que falta e como conseguir

**Status:** ✅ implementada, falta aceitação manual (pedido do usuário em 2026-12-12: "quando faltar dados a IA avisar e ajudar a encontrar esses dados [...] de um jeito que o trabalhador saiba fazer o cálculo certo")

## Motivação
O "achar o cálculo" (F3, spec 014) preenche só os dados que a pessoa escreveu e deixa o resto
vazio, sem dizer como conseguir cada um. No teste em produção, *"quero ligar um pc de 750w na
tomada de casa"* abriu a seção do cabo com P = 0,75 kW, e o trabalhador ficou sem saber de
onde tirar a tensão, o comprimento ou o modo de instalação. Também ficou sem saber que, para um
aparelho só, o cálculo de cabo é exagerado.

O público são **profissionais** em campo (spec 015). A ajuda tem de dizer **onde olhar e o que
medir** na obra: etiqueta, placa, quadro, projeto, trena.

## Princípio (herdado das specs 014 e 015)
- **A IA nunca calcula e nunca preenche um campo com valor que a pessoa não deu.** Ela orienta;
  quem confirma o dado é o trabalhador.
- Todo número que a IA citar tem de estar no pedido da pessoa ou no texto de ajuda do campo
  (`ajuda.ts`, revisado). O código confere; número de outra origem derruba o trecho (O6).
- Nenhum dado pessoal vai para a IA (C5 da 014).

## Funcionalidades
| # | O quê | Usa IA? |
|---|-------|---------|
| O1 | Quadro **"Faltam N dados"** ao abrir um cálculo vindo do "achar o cálculo" | não |
| O2 | **Dica do caso** para cada dado que falta, na melhor sugestão | sim |
| O3 | **Alerta técnico** curto, quando o pedido pede um cuidado | sim |
| O4 | **Nenhum cálculo serve:** a IA diz isso e orienta o que verificar | sim |
| O5 | Texto do "achar o cálculo" corrigido: profissionais, não estudantes | — |

## Requisitos

### O1 — Quadro "Faltam N dados" (sem IA)
| # | Requisito |
|---|-----------|
| O1.1 | Ao abrir um cálculo pelo "achar o cálculo", a folha mostra acima dos campos: **"Faltam N dados para calcular"**, com cada campo obrigatório vazio e o texto de ajuda dele (`AJUDA[calcId][campo]`). |
| O1.2 | Clicar num item leva ao campo e põe o cursor nele. O item some quando o campo é preenchido; com tudo preenchido, o quadro some. |
| O1.3 | Campos que dependem de uma opção (`dependsOn`) só entram na lista quando estão visíveis. Opções que ficaram no padrão continuam no aviso que já existe (`checkOptions`). |
| O1.4 | Funciona com a IA desligada e não gasta cota: os dados vêm todos do `@engcalc/core`. |

### O2 — Dica do caso (IA)
| # | Requisito |
|---|-----------|
| O2.1 | Na **primeira sugestão** (a mais útil), a IA devolve `missing: [{ field, tip }]` para até **5 campos** que o pedido não informou. Nas outras sugestões, só o O1, para a resposta não ficar lenta. |
| O2.2 | `tip`: até **25 palavras**, dizendo **onde achar ou como medir** aquele dado na situação descrita (ex.: *"Tensão: veja na etiqueta do disjuntor ou no medidor"*; *"Comprimento: meça o caminho do fio do quadro até a tomada, não a linha reta"*). |
| O2.3 | A dica pode citar valores comuns **só se estiverem no texto de ajuda do campo** (ex.: "127 V ou 220 V", "0,92"). O valor **nunca** é posto no campo: o campo continua vazio. |
| O2.4 | No quadro do O1, a dica do caso aparece com a marca **✦ IA**, **acima** do texto de ajuda genérico, que continua visível. *Mudança de 2026-12-12: no teste real, algumas dicas eram piores que a ajuda revisada (ex.: "consulte o fator de potência na placa do chuveiro", quando a ajuda já diz que chuveiro = 1).* |

### O3 — Alerta técnico (IA)
| # | Requisito |
|---|-----------|
| O3.1 | `alert`: opcional, até **30 palavras**, um cuidado de segurança ou de execução ligado ao pedido (ex.: *"Evite ligar no mesmo ponto aparelhos que esquentam, como aquecedor e micro-ondas"*). |
| O3.2 | Aparece logo abaixo da melhor sugestão, com a marca ⚠ e o aviso fixo da F3. Sem cuidado relevante, a IA não manda nada (não inventar alerta). |
| O3.3 | Mesma regra de números da O2.3, conferida contra o pedido e as ajudas do cálculo sugerido. |

### O4 — Nenhum cálculo serve (IA)
| # | Requisito |
|---|-----------|
| O4.1 | Quando nenhum cálculo do catálogo resolve **bem** o pedido, a IA devolve `suggestions: []` e `noMatch: { why, check: [...] }`. **Não** sugere um cálculo exagerado só para ter o que mostrar. |
| O4.2 | `why`: até 25 palavras, dizendo por que o EngCalc não tem esse cálculo. `check`: até 4 itens de até 20 palavras com o que verificar ou consultar (etiqueta do aparelho, capacidade da tomada e do disjuntor, norma, profissional habilitado). |
| O4.3 | Sem contas e sem resultado: no caso do PC, a IA pode dizer "compare a potência do aparelho com a capacidade da tomada e do disjuntor", mas **não** diz "dá 6 A". |
| O4.4 | Quando um cálculo serve, mas é mais completo do que o pedido precisa, a IA pode sugeri-lo e usar o `alert` para dizer isso. |

### O5 — Texto do "achar o cálculo"
| # | Requisito |
|---|-----------|
| O5.1 | O prompt da F3 passa a falar de **profissionais** (eletricistas, técnicos, engenheiros, pessoal de obra), não de estudantes. |

## Requisitos comuns
| # | Requisito |
|---|-----------|
| O6 | **Conferência pelo código.** `field` tem de existir no cálculo sugerido e estar vazio; campo repetido ou inexistente é ignorado. Textos são cortados no limite e limpos de espaços extras. Dica, alerta ou item de `check` com número que não está no pedido nem na ajuda do campo (ou do cálculo, para o alerta) é **descartado**, sem derrubar o resto da resposta. |
| O7 | Continua sendo **um pedido** do tipo `suggest` na cota, na mesma rota `POST /api/ai/suggest`. Sem migração no banco. |
| O8 | A F3 passa a usar **duas chamadas iguais ao mesmo tempo**, como F1, F5 e F6 (spec 015), porque a resposta fica maior. |
| O9 | Resposta antiga (sem `missing`, `alert` ou `noMatch`) continua válida: a tela mostra só o que vier. |

### Formato da resposta da IA
```json
{
  "suggestions": [
    { "id": "area/calculo", "why": "...", "values": [ ... ],
      "missing": [ { "field": "V", "tip": "..." } ],
      "alert": "..." }
  ],
  "noMatch": { "why": "...", "check": ["...", "..."] }
}
```
`missing` e `alert` só na primeira sugestão; `noMatch` só com `suggestions` vazio.

## Fora do escopo
- **Cálculo novo de "corrente de aparelhos / tomada"**, que somaria os aparelhos e diria se a tomada e o disjuntor aguentam. É a resposta certa para o caso do PC, mas é cálculo: vai para o motor (`@engcalc/core`) numa spec própria. Registrar no backlog.
- A IA perguntar de volta, em conversa ("qual a tensão?"). Aqui ela só orienta, numa resposta só.
- Dicas para campos já preenchidos ou para cálculos abertos pelo índice (sem passar pelo "achar o cálculo"). O O1 pode ser estendido depois.

## Riscos
- **Dica tecnicamente errada.** Mitigação: números presos ao texto de ajuda revisado (O6), dicas curtas sobre *onde olhar* e não sobre *quanto vale*, aviso fixo da F3, e o texto de ajuda genérico como reserva.
- **Resposta mais lenta.** Mitigação: dicas só na primeira sugestão e no máximo 5 campos; duas chamadas em paralelo (O8). Meta: até 20 s na maioria dos pedidos.
- **A IA deixar de sugerir um cálculo útil por causa do O4.** Mitigação: o prompt diz que o `noMatch` é para quando nada serve; cálculo mais completo do que o necessário ainda é sugerido, com alerta (O4.4). Conferir no teste real.

## Testes de aceitação (automáticos)
| Caso | Esperado |
|------|----------|
| O1: cálculo aberto com 1 de 6 campos preenchido | quadro com 5 itens e os textos de ajuda; some quando todos são preenchidos |
| O1: campo com `dependsOn` escondido | fora da lista |
| O2: IA manda dica para campo que não existe, já preenchido ou repetido | ignorada |
| O2: dica com "220 V" e a ajuda do campo tem "220 V" | aceita |
| O2: dica com "35 mm²" que não está no pedido nem na ajuda | descartada; o resto da resposta vale |
| O2: `missing` na segunda sugestão | ignorado |
| O3: alerta com número inventado | descartado |
| O4: `noMatch` com `suggestions` vazio | tela mostra o motivo e a lista do que verificar |
| O4: `noMatch` junto com sugestões | `noMatch` ignorado |
| O6: dica com 60 palavras | cortada no limite |
| O9: resposta só com `suggestions` (formato antigo) | funciona como hoje |
| Prompt | fala de profissionais; continua sem nome, e-mail ou id |

## Aceitação manual
- [ ] *"quero ligar um pc de 750w na tomada de casa"*: a IA diz que não há cálculo específico (ou sugere o de cabo com alerta de que é exagerado) e orienta o que verificar, sem fazer conta.
- [ ] *"chuveiro de 7500 W a 20 m do quadro"*: abre a seção do cabo com P e L preenchidos; o quadro lista o que falta, com dicas do caso (tensão, modo de instalação…); nenhum valor é preenchido pela IA.
- [ ] *"viga de 6 m de vão numa casa"*: dicas de onde tirar cargas e seção (projeto, tabela de cargas), sem números inventados.
- [ ] Com a IA desligada, o quadro "Faltam N dados" continua aparecendo com o texto de ajuda.

## Decisões do usuário (2026-12-12)
1. **Quadro "Faltam N dados" só no "achar o cálculo"** por enquanto; estender aos outros cálculos depois, se ficar bom.
2. **Cálculo de "corrente de aparelhos / tomada"** registrado no backlog (F-E8), para uma spec própria.
