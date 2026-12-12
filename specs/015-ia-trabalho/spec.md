# Spec 015 — IA para o trabalho: texto para o cliente e memorial descritivo

**Status:** 📝 planejada (pedido do usuário em 2026-12-12: "vamos fazer 1 e 2"; perguntas respondidas: memorial no formato padrão e botão do WhatsApp)

## Motivação
O público do EngCalc são **profissionais** (eletricistas, técnicos, engenheiros, pessoal de obra),
não estudantes. Depois do cálculo, eles ainda gastam tempo em duas tarefas de escrita:

1. **Convencer o cliente:** explicar em linguagem de leigo por que o cabo, o disjuntor ou a viga
   precisam ser daquele jeito, normalmente pelo WhatsApp e junto do orçamento.
2. **Entregar o memorial descritivo:** o documento formal com critérios, normas e resultados,
   pedido por cliente, condomínio, prefeitura ou junto da ART. Hoje é feito à mão.

## Princípio (herdado da spec 014)
> **Os números vêm só do `packages/core`.** A IA não calcula, não corrige valor, não dá preço
> e não cita norma que não esteja no relatório. Ela só **redige**.

No memorial isso vai além: as partes com números (dados de entrada, resultados, verificações e
pendências) são **montadas pelo código**, não pela IA. A IA escreve só os trechos de texto corrido.

## Funcionalidades
| # | O quê | Onde |
|---|-------|------|
| **F5** | **Texto para o cliente**: botão depois do resultado que gera uma mensagem curta, em linguagem de leigo, pronta para colar no WhatsApp | folha de cálculo |
| **F6** | **Memorial descritivo (rascunho)**: botão no projeto que monta o memorial de todos os cálculos salvos nele | tela do projeto |

## Requisitos comuns
Valem todos os requisitos C1–C9 da spec 014 (login, cotas, falha graciosa, privacidade, registro
de uso sem texto, chave fora do front, texto puro e aviso fixo), com estes acréscimos:

| ID | Requisito |
|----|-----------|
| K1 | `ai_usage.kind` passa a aceitar `client` e `memorial` (migração 008). |
| K2 | **Privacidade:** nome do projeto, cliente, descrição, nome do responsável e e-mail **nunca** vão para a IA. Eles entram no documento só no navegador, depois da resposta. A C5 da 014 é ajustada: o conteúdo técnico dos cálculos salvos no projeto pode ir; dados de pessoas, não. |
| K3 | Toda saída passa pela verificação de números da 014 (E4): número que não está no relatório gera aviso. |
| K4 | A resposta em outro alfabeto é descartada, e a IA ganha uma segunda chance (como na 014). |

## F5 — Texto para o cliente
| ID | Requisito |
|----|-----------|
| W1 | `POST /api/ai/client-text` com o mesmo corpo da explicação (`{ areaKey, calcId, values }`). O servidor **refaz o cálculo** e usa o relatório dele, nunca o do navegador. |
| W2 | Texto para leigo: até **120 palavras**, frases curtas, sem fórmulas e sem siglas sem explicação. Diz o que foi dimensionado, o que precisa ser usado e **por quê**, em termos de segurança e funcionamento. No máximo 4 números, só os que o cliente entende (bitola, disjuntor, medidas). |
| W3 | **Proibido:** preço, prazo, marca, promessa ("garantido", "nunca vai dar problema") e afirmar que está aprovado quando o relatório tem ✗. Com ✗ ou ⚠, o texto diz que é preciso ajustar ou confirmar antes de executar. |
| W4 | Na tela: botão "texto para o cliente" na fileira de ações do resultado, ao lado de "explicar com IA". O painel mostra o texto, **copiar**, **enviar pelo WhatsApp** (abre o WhatsApp com o texto, e a pessoa escolhe o contato), **compartilhar** (menu do celular, quando houver) e o aviso fixo. |
| W5 | O texto é editável na tela antes de copiar: o profissional ajusta o tom. Nada é salvo no servidor. |

## F6 — Memorial descritivo (rascunho)
| ID | Requisito |
|----|-----------|
| M1 | `POST /api/ai/memorial/:projectId`: só o **dono** do projeto (403 para outros, inclusive quem tem o link de leitura). Projeto sem cálculos → 400. |
| M2 | Usa os cálculos **como foram salvos** no projeto (entradas e relatório da hora do cálculo). Acima de **20 cálculos**, pede para dividir o projeto (400 com mensagem). |
| M3 | **A IA escreve só três trechos**, em JSON: `objeto` (o que o conjunto de cálculos trata), `criterios` (premissas e normas que **aparecem nos relatórios**) e `consideracoes`, sem citar números. O resumo de cada cálculo (atende / não atende / a confirmar) é montado pelo **código** a partir das linhas ✓ ✗ ⚠. *Mudança de 2026-12-12: com um parágrafo por cálculo, 2 de 3 testes reais travavam; com três trechos, 5 de 5 saíram em 11–16 s.* |
| M4 | **O código monta o resto** do documento: cabeçalho (projeto, cliente, responsável, data), para cada cálculo a tabela de entradas e as linhas de resultado e verificação do relatório, e a seção **Pendências** com toda linha ✗ e ⚠. Se houver ✗, o topo do memorial diz em destaque que há itens que **não atendem**. |
| M5 | Campo faltando ou inválido: o código usa um texto neutro no lugar, em vez de falhar. Resposta toda inválida → nova tentativa, depois 503. São disparadas **duas chamadas iguais ao mesmo tempo** e vale a primeira boa (o modelo às vezes "pensa" sem parar); conta como um pedido só na cota. |
| M6 | Na tela: botão "memorial descritivo" na barra do projeto (só para o dono). O memorial abre numa área **editável**, com **copiar** (para colar no Word), **gerar PDF** (impressão, como o PDF do projeto) e o aviso: *"Rascunho gerado com apoio de IA. Revise antes de assinar; a responsabilidade técnica é de quem assina."* |
| M7 | O memorial não é salvo no servidor. Gerar de novo gasta outra vez a cota. |
| M8 | Cota própria por ser mais pesado: até **5 memoriais por usuário por dia** (`AI_USER_MEMORIAL_DAILY`), além de contar na cota diária geral. |

### Estrutura do memorial
```
MEMORIAL DESCRITIVO E DE CÁLCULO — <projeto>          (código, no navegador)
Cliente/obra · Responsável técnico · Data              (código, no navegador)
[⚠ Há itens que não atendem: ver Pendências]           (código, se houver ✗)
1. Objeto                                              (IA)
2. Critérios, normas e premissas                       (IA, só normas citadas nos relatórios)
3. Cálculos
   3.n <nome do cálculo>
       resumo: atende / não atende / a confirmar       (código, das linhas ✓ ✗ ⚠)
       Dados de entrada (tabela)                       (código)
       Resultados e verificações (linhas ✓ ✗ ⚠)        (código)
4. Pendências (todas as linhas ✗ e ⚠)                  (código)
5. Considerações finais                                (IA)
Campo de assinatura: nome, registro (CREA/CFT), ART    (código, em branco)
Aviso de rascunho com apoio de IA                      (código)
```

## Fora do escopo
- Preço ou orçamento feito pela IA (o orçamento continua vindo dos preços que o profissional digita, spec 013).
- Salvar o texto ou o memorial no servidor, ou versões do memorial.
- Modelo de memorial de uma concessionária ou prefeitura específica (o formato acima é genérico).
- Exportar em `.docx` (o caminho é copiar e colar no Word, ou gerar PDF).

## Riscos
- **A IA pode afirmar algo tecnicamente errado no texto corrido.** Mitigação: números e verificações saem do código; aviso de rascunho; verificação de números (K3); o profissional revisa e assina.
- **Tempo:** muitos cálculos deixam a resposta lenta. Mitigação: limite de 20 cálculos e IA só no texto corrido.
- **Modelo que "pensa" sem parar:** nos testes de 2026-12-12, cerca de 1 em 5 pedidos estourava o limite de tokens em ~20 s, sem relação com o tamanho do pedido. Mitigação: duas chamadas iguais ao mesmo tempo (vale a primeira boa, conta como um pedido na cota), nova tentativa automática se as duas falharem, função da Vercel com 60 s e IA com 50 s. Se ainda assim falhar, a tela pede para tentar de novo. Teste final: texto para o cliente 8 de 8 (2–17 s), memorial 5 de 5 (11–16 s).
- **Relatório salvo antigo:** se um cálculo mudou depois de salvo, o memorial mostra o resultado da época. É o comportamento esperado (o que foi entregue fica como estava).

## Testes de aceitação (automáticos)
| Caso | Esperado |
|------|----------|
| F5: pedido sem login / outro site | 401 / 403 |
| F5: prompt capturado pelo servidor simulado | sem nome, e-mail ou id |
| F5: resultado com ✗ | o prompt manda dizer que precisa ajustar; o texto passa pela verificação de números |
| F6: projeto de outro usuário ou só com link de leitura | 403 |
| F6: projeto vazio / com 21 cálculos | 400 |
| F6: prompt capturado | sem nome do projeto, cliente, descrição nem responsável |
| F6: IA devolve campo inválido ou JSON quebrado | texto neutro no lugar / nova tentativa e depois 503 |
| F6: projeto com um ✗ | aviso no topo e linha na seção Pendências, montados pelo código |
| F6: 6º memorial do dia | 429 |

## Aceitação manual
- [ ] F5: no cabo do chuveiro, gerar o texto, editar uma palavra, copiar e colar no WhatsApp.
- [ ] F5: num cálculo com ✗, o texto não diz que está tudo certo.
- [ ] F6: projeto com 3 cálculos (um com ✗) gera memorial com pendência destacada; copiar para o Word mantém os títulos legíveis; PDF sai limpo.
- [ ] F6: o nome do cliente aparece no documento, mas não no prompt (conferido no teste automático).

## Decisões do usuário (2026-12-12)
1. **Modelo do memorial:** formato genérico acima.
2. **WhatsApp:** botão que abre o WhatsApp com o texto, além de copiar e compartilhar.
