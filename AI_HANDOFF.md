# AI_HANDOFF — TripScope / TravelAI

**Atualizado:** 2026-11-19  
**Tipo:** passagem de contexto operacional, não substitui `git status` nem o código.  
**Base inspecionada:** `main` em `af4c3cad3c0c8fefa63d9da52afab7d110507536` (26/10/2026).  
**Escopo desta atualização:** instituir `AGENTS.md`, `.agents/`, `AI_HANDOFF.md` e `MEMORY.md`, sem modificar runtime.

## Resumo verificável da aplicação

- SPA React 19 + TS/Vite, com identidade TravelAI, no repositório TripScope.
- `useDestination` conduz busca, seleção, requisições canceláveis e estados independentes de clima/país/câmbio.
- `src/services` valida dados públicos via Zod; `src/types` contém modelos internos.
- Planejamento e perguntas com Gemini passam por `/api/gemini` e `server/gemini.ts`, com schema, timeout e fallback de modelos. A chave é do servidor.
- CI em `.github/workflows/ci.yml` cobre lint, tipos, testes, cobertura, build, E2E e smoke condicional.
- `README.md` aponta URL de demonstração do projeto acadêmico; **não** foi verificado um deploy em tempo real nesta sessão.

## Estado deste trabalho

- Branch: `docs/agents-trip-scope-2026-11-19`; commit inicial `b8278f859c7b6af097383e4764c2b904d1d2f35f`; PR aberto: [#1](https://github.com/dreyvinixz/TripScope/pull/1). Confira a HEAD/CI do PR, pois podem mudar.
- Apenas documentação operacional foi commitada. Não foram modificados códigos, dependências, testes, deploy ou dados do produto.
- **Testes:** não executados nesta sessão de documentação; não inferir status atual da CI.
- **Pontos de atenção:** `Roadmap.md` tem checklists históricos, inclusive itens com status potencialmente divergente da implementação atual. Confirmar no código/testes antes de afirmar que algo falta.
- **Decisões novas duradouras:** registrar em `MEMORY.md` apenas se confirmadas.

## Próxima ação para o agente seguinte

1. Consultar `git status --short`, `git branch --show-current`, commit e PR ativos; não presumir o estado acima.
2. Ler `AGENTS.md` e escolher a skill específica do próximo pedido; não reler o repositório inteiro.
3. Conferir CI do PR/documentação; se for implementar funcionalidade, criar plano e testes com escopo próprio.
4. Atualizar **este arquivo** ao terminar trabalho substantivo: resultados reais, riscos e próximo passo.

## Modelo curto de atualização

- Objetivo e escopo:
- Branch / commit / PR (confirmados):
- Mudanças concluídas:
- Verificação (comando → resultado ou não executado):
- Bloqueios / riscos:
- Próxima ação:
