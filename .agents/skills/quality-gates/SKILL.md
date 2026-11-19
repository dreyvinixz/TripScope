---
name: quality-gates
description: Use antes de PR/merge, ao investigar CI vermelha, falhas de Vitest/Playwright ou riscos de regressão no TripScope.
---

# Skill: verificação de qualidade

## Ler primeiro
`.agents/instructions/testing.md`, `package.json`, `.github/workflows/ci.yml` e os testes diretamente ligados à alteração.

## Procedimento
1. Consulte diff e estado do trabalho; classifique risco (documentação, contrato, UI, servidor).
2. Rode primeiro testes focais; não execute E2E completo repetidamente durante pequenos ajustes.
3. Faça `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. Para mudança de código, acrescente `npm run test:e2e` quando viável.
4. Investigue logs do primeiro erro real; se ambiente/rede falhar, classifique como bloqueio ambiental, sem mascarar o resultado.
5. `npm run test:contract` é verificação externa opcional, não gate determinístico.
6. Gere tabela sucinta: comando, status real, evidência e pendência; atualize o PR/handoff.

## Saída esperada
Não declare “tudo verde” se faltam comandos. Não modifique testes para esconder defeitos sem demonstrar a correção do comportamento.
