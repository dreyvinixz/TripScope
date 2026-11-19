# MEMORY — decisões permanentes do TripScope

Esta é a **memória técnica do repositório**, versionada em Git. Use `AI_HANDOFF.md` para estado transitório e `AGENTS.md` para instruções gerais. Não registrar dados pessoais, credenciais, logs extensos nem intenções não aprovadas. Decisões devem ser verificáveis em arquivos/commits.

## Identidade e escopo atuais

- **Nome do repositório:** TripScope. **Nome apresentado na interface e `package.json`:** TravelAI (`src/App.tsx`, `package.json`, `README.md`). Não pressupor que renomear o repositório implica renomear o produto.
- Projeto originalmente desenvolvido para Sistemas Distribuídos da FURG; há material acadêmico e relatório em `docs/`. Preservar esses artefatos salvo solicitação expressa.
- Aplicação web de exploração e planejamento de destinos; reúne localização, clima, país, câmbio e conteúdo contextual gerado por IA.

## Decisões arquiteturais confirmadas

- Frontend React 19 + TypeScript estrito + Vite; estilos Tailwind CSS 4/CSS e visualizações GSAP/Three.js.
- Dados públicos obtidos no navegador por Open-Meteo, countries.dev e Frankfurter; `src/services` valida respostas com Zod e converte para modelos internos.
- `useDestination` protege contra respostas obsoletas, cancela buscas anteriores e mantém estados independentes dos recursos.
- Gemini **não** é chamado com segredo pelo navegador: `/api/gemini` usa função Vercel e `GEMINI_API_KEY` apenas no ambiente do servidor.
- Contratos Gemini em `src/types/travel.ts` distinguem `plan` e `question`; respostas são validadas e recomendações não são fatos garantidos.
- Sem contas ou banco de dados na implementação atual; histórico, favoritos e tema persistidos via `localStorage`.
- Deploy configurado para Vercel em `vercel.json`; roteamento SPA preserva `/api/*`.
- Qualidade: Vitest + Testing Library, Playwright com projetos desktop/tablet/mobile, ESLint, typecheck, build e GitHub Actions.

## Convenções e limites

- Alteração pequena e testável > refatoração ampla sem requisito.
- Não versionar segredos ou afirmar preços, disponibilidade, previsão ou informações geradas pela IA sem fonte verificável.
- Testes locais determinísticos usam fixtures/mocks; testes de contrato em rede são opcionais.
- Não usar checklists de `Roadmap.md` como status de produção sem conferir código, testes e CI.
- Para performance em 3D, priorizar fallback, limpeza de recursos e compatibilidade mobile.
- Só atualizar esta memória após confirmar mudança duradoura; incluir referência concreta à implementação, não suposições.

## Histórico desta memória

- **2026-11-19:** baseline técnico documentado a partir de `main` em `af4c3cad3c0c8fefa63d9da52afab7d110507536`. Sem testes ou deploy executados neste levantamento.
