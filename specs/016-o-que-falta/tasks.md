# Tarefas — Spec 016

Legenda: 👤 = precisa do usuário.

## Fase 1 — O1: quadro "Faltam N dados" (sem IA)
- [x] T1.1 `missingFields(calc, values)` no `@engcalc/core` (função pura): campos visíveis, não opcionais, não `select`, vazios; testes com `dependsOn` e `optional`
- [x] T1.2 `MissingBox` na folha: lista com texto de ajuda, clique foca o campo, some quando completo; só com origem "achar o cálculo"
- [x] T1.3 Estilos (claro/escuro, celular)

## Fase 2 — Servidor
- [x] T2.1 Prompt: profissionais (O5), `missing` e `alert` na 1ª sugestão, `noMatch` (O4)
- [x] T2.2 `checkTips`, `checkAlert`, `checkNoMatch` com `unknownNumbers` (O6); resposta `{ suggestions, noMatch? }`; formato antigo válido (O9)
- [x] T2.3 `parallel: 2` na F3 (O8)
- [x] T2.5 Regra no prompt: aparelho comum numa tomada que já existe → `noMatch` (no 1º teste real, o PC ainda abria o cálculo de cabo)
- [x] T2.4 Testes: campo inexistente/preenchido/repetido, número da ajuda aceito, número inventado descartado, `missing` na 2ª ignorado, `noMatch` com e sem sugestões, cortes de tamanho, prompt sem dados pessoais

## Fase 3 — Tela
- [ ] T3.1 `SuggestBox`: alerta na 1ª sugestão e bloco "nenhum cálculo serve"
- [ ] T3.2 Dicas chegam à folha (`onOpen` → `openCalc` → `Preset.missingTips`) e substituem a ajuda genérica com a marca ✦ IA
- [ ] T3.3 Conferência visual (computador e celular, claro e escuro)

## Fase 4 — Fechamento
- [ ] T4.1 Teste com a IA real: PC 750 W, chuveiro 7500 W a 20 m, viga de 6 m; medir tempo e taxa de dicas descartadas
- [ ] T4.2 `npm test`, build, `grep` de segredos no `dist`; `specs/README.md`
- [ ] T4.3 👤 Aceitação local (checklist da spec)
