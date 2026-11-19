# AI_HANDOFF — TripScope / TravelAI

## Pesquisa de passagens em andamento — 2026-11-19

- Ao seguir o botão Decolar do Voopter para POA–MAB 03/12/2026, a janela terminou em `www.skyscanner.com.br` com desafio de robô, sem preço final ou compra verificáveis. Não tratar esse botão como oferta Decolar validada.

- Nova inspeção Voopter: os detalhes para POA–MAB 03/12/2026 mostraram CVC e Decolar com valores distintos; clicar no primeiro abriu uma janela ainda em `voopter.com.br`. O destino final e o total com taxas não foram comprovados; não integrar esses valores como preços de compra.

- Voopter em busca de ida POA–MAB 03/12/2026 mostrou resultados e filtros para Decolar, Azul, GOL e outros vendedores; uma segunda tentativa de abrir detalhes expirou após 60 segundos. Preço final e link específico dos vendedores ainda não foram verificados; não integrar valores como ofertas confirmadas até reproduzir o redirecionamento e conferir taxas/data.

- Inspeção Vercel conectada: projeto `travelai-furg` está `live: false`; deployment de produção mais recente `dpl_HmCLYWZAiVbeecSnaBo6aMWe89aW` está `BLOCKED`, vinculado ao commit `8022051ab88caf3c3c074a39f3238b8fe9f9a5ed` anterior ao trabalho local. O domínio histórico retorna `DEPLOYMENT_PAUSED`. O código de passagens deste workspace não foi implantado. Não reativar/promover sem tratar estado do projeto e confirmar lançamento.

- Rechecagem de empacotamento: build Vite passou; build Vercel no Windows falhou por symlink EPERM. WSL disponível, mas sem Node instalado; Docker daemon indisponível. Não há evidência de execução do Chromium em Vercel. Bundle cliente avisa tamanho >500 kB.

- Correção local: `server/viteApiPlugin.ts` instala as rotas também em `vite preview`; antes a pré-visualização era apenas estática. Uma chamada real no preview para POA–MAB em 03/12/2026 retornou ofertas de três fontes. `README.md` documenta instalação do Chromium e execução. `npm run lint` e testes de timeout/intervalo (4) passaram. Identificar o endereço usado pelo usuário e validar produção ainda é necessário.

- `npx vercel build --yes` em Windows falhou por EPERM ao criar symlinks no cache de builders; não produziu validação de pacote e não houve deploy. A CLI baixou `.vercel/.env.preview.local` (ignorado; não divulgar conteúdo). O erro global de Chromium agora retorna mensagem específica com `sources: []` e log server-side `flight_browser_unavailable`; falhas individuais permanecem identificadas por fornecedor.

- Nova reprodução em 19/11/2026: Vite local na porta 5191 e POST de POA–MAB 03/12/2026 retornaram ofertas válidas dos três vendedores. Verificação direta retornou HTTP 403 em Decolar, LATAM, Azul e GOL e desafio em Skyscanner e Trip.com. Interface informa que essas fontes não estão incluídas e inicia com data futura. A diferença entre execução local e ambiente do usuário continua por diagnosticar; não há validação da correção em Vercel.

- Investigação de falhas: `vercel.json` passou a incluir explicitamente os binários do `@sparticuz/chromium`; falha de inicialização agora é identificada na mensagem. Isso é uma hipótese de correção, ainda sem validação de deploy. GET/POST ao endereço histórico `travelai-furg.vercel.app` retornou HTTP 503 `DEPLOYMENT_PAUSED` em 19/11/2026. Testes de intervalo e timeout passaram (4 testes). Não houve deploy.

- OurTrip adicionada à pesquisa de ida: resumo com data, aeroportos, passageiro e total com taxas verificado. Fluxo real via interface local POA–MAB em 03/12/2026 retornou ofertas OurTrip, MaxMilhas e 123milhas, ordenadas por preço. OurTrip ainda não confirma forma de pagamento ou companhia no resumo normalizado. Typecheck passou; testar outros percursos e deploy continua pendente.

- Correção solicitada: buscar somente ida em cada dia de um intervalo inclusivo. `OneWaySearch.tsx` gera as datas e chama `/api/flights-one-way` por dia, com até duas consultas simultâneas, progresso, cancelamento e resultados ordenados. `oneWayMaxmilhas.ts` e `oneWay123.ts` coletam e validam resumos de um trecho. Fluxo real pelo navegador local em 19/11/2026: POA–MAB de 03 a 04/12/2026 consultou 2/2 datas e retornou quatro ofertas, duas por vendedor, ordenadas por preço, com links de busca contendo as datas corretas. E2E com respostas simuladas passou em desktop e mobile: confirmou três datas, ordenação, link e erro por fornecedor. Ainda faltam outros vendedores e validação em deploy. Typecheck, lint, build e teste de geração de datas passaram.

- Objetivo: pesquisa de ida/volta por aeroportos IATA, flexibilidade de datas, ofertas com link de compra e estado por fonte. Interface e endpoint foram integrados; cobertura permanece parcial e o produto não afirma que encontrou o menor preço geral.
- Estado: branch `main`, sem commit ou PR confirmado. Preservar a alteração concorrente em `.gitignore` (`*.mjs`). `AI_HANDOFF.md`, `package.json`, `package-lock.json`, `tsconfig.app.json`, `vercel.json`, `api/flights.ts`, `server/flights/`, `src/components/FlightSearch/`, `src/services/flightsService.ts`, `src/types/flights.ts`, `src/App.tsx`, `src/styles/experience.css`, `server/viteApiPlugin.ts`, testes e diagnósticos têm mudanças deste trabalho.
- Fluxo: formulário na página principal → `/api/flights` → schema Zod compartilhado → coletores Playwright de OurTrip, 123milhas e MaxMilhas → cartões com resumo de compra conferido e link da busca. Faixa de ±0 a ±3 dias (até 49 combinações); consulta paralela com limite de 48 s e inventário sempre sinalizado como parcial. Respostas e links são validados antes de chegar à interface. Não há reserva ou compra.
- Diagnóstico de servidor: `POST /api/flights`, validado em Vite local e configurado como função Vercel de até 60 s. A integração headless na Vercel ainda não foi executada/deployada; validar limites de pacote, Chromium e bloqueios de saída no ambiente publicado.
- Teste real local em 19/11/2026: GRU–REC, ida 24/12/2026, volta 31/12/2026, datas exatas. A API devolveu 1 oferta verificada da MaxMilhas; OurTrip e 123milhas falharam nessa execução. Decolar, LATAM, Azul, GOL, Skyscanner e Trip.com constam bloqueados na verificação de 19/11/2026; Voopter, Volar e Fly Mundo permanecem sem validação de tarifa final nesta integração.
- A coleta lê somente o primeiro resultado candidato que consegue conferir na página carregada; não cobre paginação nem inventário total. Pagamento varia por vendedor; UI avisa que valores podem não ser comparáveis. Não rotular nenhuma oferta como “mais barata encontrada no mercado”.
- Comandos/evidência: `npm run typecheck`, `npm run lint`, `npm test` (64 testes em 17 arquivos) e `npm run build` passaram. O build mantém aviso de bundle cliente >500 kB. E2E da busca passou em desktop e mobile (2/2) com fixture; também foi feita busca real via API local para GRU–REC com retorno de uma oferta MaxMilhas.
- Dependências novas de runtime: `@sparticuz/chromium` e `playwright-core@1.63.0` para Chromium serverless e tipagem alinhada ao Playwright do projeto.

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
