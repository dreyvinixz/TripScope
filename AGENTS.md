# AGENTS.md — TripScope / TravelAI

Instruções válidas para todo o repositório, inclusive para Codex e outros agentes de desenvolvimento. Use estas regras antes de modificar código. Responda em português do Brasil, salvo pedido contrário.

## Início de sessão (leitura incremental)

1. Leia `AGENTS.md`, `AI_HANDOFF.md` e `MEMORY.md`; confirme `git status --short` e branch atual.
2. Consulte `README.md` e `docs/architecture/README.md` somente nas seções relevantes; use `Roadmap.md` como histórico de planejamento, não como inventário de funcionalidades concluídas.
3. Localize os arquivos afetados (`rg --files` e `rg "<termo>"`); leia apenas a implementação, os tipos e os testes associados. Evite varreduras integrais, inspeções repetidas e arquivos binários.
4. Selecione **uma** skill em `.agents/skills/` quando seu gatilho corresponder à tarefa e carregue as instruções de `.agents/instructions/` apropriadas. Não carregue todas indiscriminadamente.
5. Defina escopo, critérios de aceite e testes proporcionais antes de editar. Respeite mudanças existentes; não sobrescreva trabalho de terceiros.

## Projeto e limites arquiteturais

Este repositório GitHub chama-se TripScope, mas o aplicativo e o nome do pacote são **TravelAI**. Não renomeie marca, pacote ou URL sem solicitação específica.

- Frontend: React 19, TypeScript estrito, Vite 8, Tailwind CSS 4, CSS local, GSAP e Three.js.
- Navegador: `src/App.tsx`, `src/components/`, `src/hooks/useDestination.ts`, `src/services/`, `src/types/` e `src/utils/`.
- Serviços públicos chamados pelo navegador: Open-Meteo Geocoding/Forecast, countries.dev e Frankfurter. `src/services` recebe `unknown`, valida com Zod e produz modelos internos.
- IA: `src/services/geminiService.ts` chama `/api/gemini`; a entrada Vercel é `api/gemini.ts`, com lógica em `server/gemini.ts`. O segredo `GEMINI_API_KEY` deve existir **somente no servidor**.
- Estado local: favoritos, histórico e tema em `localStorage`; não há autenticação nem banco de dados no projeto atual.
- Publicação: Vercel (ver `vercel.json`). Não migre frameworks, provedores ou arquitetura sem necessidade explícita.

## Regras de implementação

- Alterações mínimas e compatíveis com os contratos existentes; sem novas dependências ou refatorações amplas não solicitadas.
- Preserve cancelamento via `AbortController`, proteção contra resposta de busca obsoleta e falha independente de clima, país e câmbio.
- Preserve validação Zod de entrada/saída; não deixe componentes consumirem payloads crus. Não trate conteúdo gerado por IA como dado factual verificado.
- Nunca comite `.env`, tokens, credenciais, dados pessoais ou logs de payloads sensíveis. Não exponha chaves com prefixo `VITE_`.
- UI: manter a identidade visual existente, acessibilidade, teclado, responsividade, movimento reduzido e cleanup de recursos WebGL/animações.
- Não altere `docs/Sistemas_Distribuidos_Relatorio.pdf`, fontes de relatório ou assets grandes sem solicitação. Não apague arquivos de `tmp/` inadvertidamente.
- Em caso de ambiguidade, separe fatos verificados, suposições e pontos pendentes; não invente testes, deploys, requisitos ou decisões.

## Verificação por escopo

- Testes focais durante desenvolvimento: `npm test -- --run <arquivo>` (ou `npx vitest run <arquivo>`); para E2E específico, `npm run test:e2e -- --grep "<cenário>" --project=desktop-chromium`.
- Antes de concluir mudança de código, quando ambiente permitir: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` e `npm run test:e2e` (desktop/tablet/mobile).
- `npm run test:contract` usa rede e é opcional, separado dos testes determinísticos; não o use como substituto dos unitários.
- Quando algum teste não puder rodar, informe **não executado** com motivo, nunca “passou” por inferência.
- Consulte `.agents/instructions/testing.md` e a skill `quality-gates` para detalhes.

## Forma de entrega e continuidade

- Trabalhe preferencialmente em branch de escopo único e PR com resumo, arquivos/áreas alterados, riscos, evidências dos testes e pendências; não faça merge automaticamente.
- Ao fim de uma sessão com mudança significativa, atualize `AI_HANDOFF.md` com situação exata, branch/commit ou PR quando confirmados, próximos passos e bloqueios.
- Atualize `MEMORY.md` **somente** para decisões estáveis e fatos confirmados pelo código/documentação, nunca para relato temporário ou informação sensível.
- Dê ao próximo agente comandos reproduzíveis e caminhos concretos, em vez de narrativas longas. Se estiver apenas explorando, não apresente a exploração como implementação.

## Roteamento rápido

- Integração/normalização/busca → `.agents/skills/destination-pipeline/SKILL.md`
- Gemini, proxy serverless, prompt e contratos → `.agents/skills/gemini-api/SKILL.md`
- Interface, mapa/globo, animações → `.agents/skills/ui-motion/SKILL.md`
- Testes, regressão e CI → `.agents/skills/quality-gates/SKILL.md`
- Deploy e smoke na Vercel → `.agents/skills/vercel-release/SKILL.md`
- Passagem de contexto e memória de projeto → `.agents/skills/session-handoff/SKILL.md`
