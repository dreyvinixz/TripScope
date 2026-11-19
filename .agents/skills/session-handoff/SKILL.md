---
name: session-handoff
description: Use ao retomar uma tarefa de agente, transmitir estado entre sessões ou atualizar AI_HANDOFF.md e MEMORY.md com contexto verificável.
---

# Skill: continuidade sem repetição

## Ler primeiro
`AGENTS.md`, `AI_HANDOFF.md`, `MEMORY.md`, `git status --short`, branch atual e diff recente. Leia arquivos adicionais só quando forem citados pela tarefa.

## Procedimento
1. Confirme estado no Git e diferencie artefatos já commitados, arquivos locais e hipóteses.
2. Reconcilie handoff com código atual; documentação pode estar desatualizada.
3. Em `AI_HANDOFF.md`, anote objetivo ativo, mudança comprovada, branch/commit/PR, testes com resultado, riscos, bloqueios e **próxima ação concreta**.
4. Em `MEMORY.md`, atualize apenas decisões duradouras e arquitetura confirmada; remova contradições verificadas, sem apagar histórico útil.
5. Mantenha o resumo escaneável. Não copie logs extensos, prompts, tokens, segredos nem dados pessoais.
6. Novos agentes devem conseguir continuar a partir do próximo passo sem nova exploração integral.

## Saída esperada
Resumo de 5–10 linhas com contexto suficiente e links internos de arquivos; sem prometer trabalho assíncrono.
