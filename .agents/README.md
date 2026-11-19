# Guia de agentes do TripScope

O arquivo de entrada é [`AGENTS.md`](../AGENTS.md). Esta pasta contém **instruções por domínio** e **skills de execução sob demanda**.

## Pastas

- `instructions/frontend.md` — frontend, UI, visualização 3D, acessibilidade e performance.
- `instructions/integrations.md` — Web Services, Zod, cache/estado e cancelamento.
- `instructions/security-ai.md` — Gemini, limite de confiança e proteção dos segredos.
- `instructions/testing.md` — comandos e critérios de teste, CI e smoke.
- `skills/destination-pipeline/SKILL.md` — mudança controlada no pipeline da busca.
- `skills/gemini-api/SKILL.md` — mudança controlada no endpoint de IA.
- `skills/ui-motion/SKILL.md` — mudança em componentes, visual/3D.
- `skills/quality-gates/SKILL.md` — auditoria reproduzível da qualidade.
- `skills/vercel-release/SKILL.md` — validação de configuração e publicação.
- `skills/session-handoff/SKILL.md` — atualização eficiente de handoff/memória.

## Política de ativação

1. Identifique qual área o pedido envolve.
2. Carregue **somente a skill principal** e a instrução de domínio correspondente; agregue outra apenas se a tarefa realmente cruzar fronteiras.
3. Faça leituras focadas em código, teste e contratos, nunca um dump do repositório.
4. Execute verificações proporcionais e registre comandos/resultados.
5. Para continuação de trabalho, escreva estado transitório em [`AI_HANDOFF.md`](../AI_HANDOFF.md) e decisões permanentes em [`MEMORY.md`](../MEMORY.md).

Skills são procedimentos documentados, não substituem a inspeção do código atual e não habilitam ferramentas externas por conta própria.
