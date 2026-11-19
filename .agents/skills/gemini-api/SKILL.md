---
name: gemini-api
description: Use ao alterar geração de roteiros, perguntas contextualizadas, endpoint Gemini, prompts, modelos de fallback ou contratos de IA do TripScope.
---

# Skill: Gemini server-side

## Ler primeiro
`.agents/instructions/security-ai.md`, `src/types/travel.ts`, `server/gemini.ts`, `api/gemini.ts`, `src/services/geminiService.ts` e os testes de IA existentes (localize com `rg "Gemini|generatePlan|askDestination" tests`).

## Procedimento
1. Defina o contrato de entrada e de saída antes de mudar prompt ou UI.
2. Mantenha o segredo somente em `process.env` do servidor e valide método, origem, corpo e schema.
3. Garanta saída JSON estruturada validada e erros seguros; preserve timeout/fallback finito.
4. Teste, com fetch mockado: sucesso `plan` e `question`, body inválido, key ausente, timeout, 429/5xx, fallback e resposta malformada.
5. Teste fluxo do planejador sem chamadas reais ao Gemini; evite expectativas de texto gerativo não determinístico.
6. Revise risco de alucinação de preços, horários e previsões; não apresente IA como fonte oficial.

## Evidência mínima
Aponte mudanças nos schemas e caminhos cliente/servidor, testes executados e qualquer risco de custo/segurança. Não registre segredo em logs.
