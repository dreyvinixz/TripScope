# AI_HANDOFF — TripScope / TravelAI

## Monitor Ubuntu / WhatsApp — retomada 2026-11-19

- Branch `feat/ubuntu-hourly-flight-monitor-2026-11-19`, criada a partir de `2d24665`; merge limpo da `fix/ci-flights-playwright-2026-11-19` em `e52aabe`. PR #2 continua aberto e direcionado à branch `fix/...`; manter o status draft e não integrar à `main`.
- Único fluxo de passagens ativo localmente: `PASSAGENS / SOMENTE IDA`. O formulário antigo ida/volta e seu handler local não são montados; os arquivos do modo legado ficam preservados.
- A UI expõe ativar, executar agora, parar e última execução. O middleware local só aceita loopback e exige origem local para mutações; configurações e status ficam em `config/`, ignorados pelo Git. Não guardar credenciais no repositório.
- Worker: configura rota e intervalo (1–31 dias), busca as datas futuras em lotes de até duas datas, reutiliza o navegador e limita cada data a 3 vendedores concorrentes (máximo total: 6 páginas). Uma falha não interrompe as outras; digest valida, deduplica e ordena o Top 5. Sem token WhatsApp, imprime a mensagem e não envia; `--dry-run` não envia mesmo com credenciais; `--sample` usa preços fictícios.
- Timer user-systemd `OnCalendar=hourly` com `Persistent=true`; instalar via `bash scripts/install-flight-monitor.sh`. Habilitar `loginctl enable-linger "$USER"` para manter ativo após logout/reinício (requer autorização do sistema). A UI e APIs não devem ser expostas publicamente.
- Verificações locais: 25 arquivos/85 testes Vitest, lint, typecheck, build e 7 testes Node do monitor passaram. E2E completo: 133 passaram, 3 smoke públicos foram pulados por falta de URL pública e 2 cenários mobile falharam; após corrigir a grade responsiva e reconhecer abortos intencionais, ambos passaram em execução focal. Teste E2E de busca de ida passou nos projetos desktop, tablet e mobile. Build mantém aviso de bundle JS acima de 500 kB.
- Ubuntu 24.04.5 acessível via Tailscale como `ginfolab@100.107.190.8`, Node 24.22.3 instalado. `npm ci`, 7 testes Node e `--sample` passaram; `--dry-run` real de POA–MAB em 03/12/2026 retornou 13 ofertas válidas no Top 5, sem envio. GOL retornou 403, Zupper expirou e Decolar não disponibilizou resultado nessa sessão; cobertura parcial foi mantida. O Chromium empacotado em `@sparticuz/chromium` funcionou; download opcional do navegador Playwright expirou por timeout. `npm ci` informou 17 vulnerabilidades de dependências (12 moderadas, 5 altas); não foi feito `npm audit fix` amplo.
- Próximos passos: commit e push das correções finais; validar instalação/unidades systemd no Ubuntu, ativar somente o monitor de ida e confirmar linger para persistir após logout/reinício. A execução real de busca usou `--dry-run`, portanto nenhuma mensagem real foi enviada. Não ativar deploy Vercel nesta etapa.


## Atualização de pesquisa de passagens — 2026-11-19

- Verificação adicional Decolar: 85 testes unitários, lint, typecheck e build passaram. E2E de ida em desktop, isolado e com uma execução, passou. A suíte E2E completa foi interrompida após múltiplos timeouts em cenários de destinos e passagens executados em paralelo; investigar antes de atribuir causa. Teste real ponta a ponta aguarda nova sessão remota ativa (anterior 502).

- Coletor direto Decolar integrado à busca de ida: URL de resultados por IATA/data, validação de cartão, preço final e link para a pesquisa; pode incluir cupom. Coleta isolada em navegador remoto autorizado retornou LATAM POA–MAB 03/12/2026 por R$ 1.317 com taxa e cupom. URL da sessão não foi armazenada. O endpoint completo foi tentado com DECOLAR_BROWSER_CDP_URL, mas a sessão expirou (502) antes da conexão; Decolar retornou erro e outras fontes continuaram. Sem navegador remoto, ambiente local anterior recebeu 403. Renovar sessão e testar endpoint completo e datas múltiplas; não houve deploy. Teste focal, typecheck e build passaram; gates completos consultar resultado desta sessão.

- Prioridade do usuário: Decolar, Trip.com e Skyscanner; Azul pode ser pulada. Em POA–MAB 03/12/2026 o Voopter carrega vendedores gradualmente: espera de até 12 s pelo término foi adicionada e coleta real incluiu Decolar R$ 1.414,00, LATAM, fonte Voopter. O botão da Decolar abriu desafio Skyscanner, sem preço final confirmado; link retornado pelo produto abre a busca no Voopter. Não afirmar integração direta Decolar. Página de rota Decolar retornou 403; páginas de rota Trip.com e Skyscanner mostraram verificação. Typecheck e 3 testes existentes do parser Voopter passaram; não cobrem a espera. Sem deploy.

- Página pública alternativa da Azul acessível em passagens.voeazul.com.br: MAB–POA exibiu ida em 03/12/2026 por R$ 2.064,34, “visto: 1 dia atrás”, e esclarece que valores foram coletados nas últimas 48 horas. São preços históricos de referência, não compra validada. O clique no cartão e na linha nessa sessão não gerou mudança de URL nem popup; não foi validado link exato para reservar. Página POA–MAB retornou 404; GOL e LATAM nas páginas de rota retornaram 403. Investigar fluxo do botão Azul e mapeamento de rotas antes de integrar e rotular idade do preço.

- Google Flights: coleta passou a devolver a menor tarifa visível por companhia, em vez de apenas uma tarifa geral; rótulo remove sufixo Operado por e a chave do cartão inclui companhia. Consulta real POA–MAB 03/12/2026 retornou GOL R$ 1.224 e LATAM R$ 1.825 no Google; links abrem a pesquisa Google, sem preço final ou vendedor direto validados. Cobertura depende dos cartões carregados. Teste focal (4 casos), typecheck e lint passaram. Sem deploy.

- Volar: ajustada a seleção para acionar o filtro do aeroporto de origem exato quando disponível e procurar cartão com origem, destino e data solicitados. GRU–LIS 24/12/2026 exibia primeiro voos saindo de VCP; depois da mudança a coleta não retornou oferta (o destino do vendedor não passou na validação), sem validar compra. POA–MAB 03/12/2026 retornou LATAM/City.Travel por R$ 1.356 na coleta real; preço final não conferido. `npm run lint`, `npm run typecheck` e `npm test -- --run tests/unit/oneWayVolar.test.ts` passaram; este teste cobre o parser existente, não o novo filtro em navegador. Não houve deploy.

- Volar, busca POA–MAB 03/12/2026: detalhes do primeiro voo mostraram 11 agências, inclusive identificador `trip_ru` com preço próprio. Ao clicar nessa linha, o navegador abriu `us.mytrip.com`, com rota/data no formulário, e não Trip.com; o valor final não foi confirmado. O identificador interno não prova o vendedor. A implementação atual reconhece Trip.com somente quando o destino validado é domínio trip.com. Outra tentativa não alcançou o botão da oferta e expirou.

- Rechecagem de detalhes do Google Flights: em POA–MAB 03/12/2026, a lista mostrou GOL R$ 1.224; clicar na primeira opção abriu a página de reserva, que exibiu “Algo deu errado”, sem vendedores ou link de compra validado. Uma tentativa independente GRU–REC 24/12/2026 expirou aguardando os resultados. Não inferir preço direto de companhia a partir da lista do Google.

- Skyscanner: o usuário definiu que a consulta deve usar o próprio site, sem a API. A integração opcional da API foi removida nesta retomada. Uma navegação anterior partindo de links do Voopter chegou ao desafio de robô do site Skyscanner; ainda não há preço de compra direto validado.
- Prioridades pendentes: Decolar, LATAM e Azul seguem sem preço direto de compra validado, devido aos bloqueios 403/desafios já observados nos sites. GOL tem um coletor que tenta o formulário oficial de ida, mas ainda não conseguiu carregar a página no navegador automatizado. Trip.com pode aparecer como vendedor em resultado do Volar, mas a origem da cotação é Volar e o checkout do vendedor não teve preço final confirmado. Não rotular essas fontes como integradas diretamente.
- GOL em 19/11/2026: a página pública `/motor-de-busca` respondeu 200 a uma requisição simples e o HTML contém um formulário “Só ida” com POA e MAB. Porém, a consulta real via navegador headless recebeu HTTP 403 `Access Denied` antes de carregar o formulário. O coletor de UI foi adicionado para aceitar resultado apenas após confirmar rota/data/preço; nessa execução marcou GOL como erro, sem emitir oferta. Decolar e Azul também retornaram 403 em URLs diretas de busca; LATAM expirou nesta verificação. Não tentar contornar o bloqueio. O controle de navegador integrado ficou indisponível por erro no recurso interno de browser runtime esperado, então nenhuma sessão real de usuário foi testada.
- Filtro de preço adicionado aos resultados da busca somente ida. O mínimo e o máximo são independentes; aceitam formato decimal brasileiro, validam limites invertidos e filtram as ofertas já carregadas sem repetir as pesquisas dos sites. Há ação para limpar o filtro.
- Google Flights e Zupper integrados como fontes via navegação e leitura das páginas dos próprios sites (sem API). O Google consulta rota/data exatas, extrai a opção mais barata exibida com companhia e preço; seu link abre a busca no Google para escolher um parceiro. Zupper consulta rota/data exatas, lê o total por adulto com taxas e impostos e liga à página de resultados do Zupper. Em teste real local do endpoint POA–MAB 03/12/2026, as cinco fontes responderam: Google Flights/GOL R$ 1.224, Zupper/LATAM R$ 1.596,59, MaxMilhas R$ 1.350,19, 123milhas/LATAM R$ 1.350,19 e OurTrip R$ 1.252,31. Uma execução anterior na mesma sessão teve erro do Google em paralelo; o coletor passou a executar Google sozinho antes dos quatro vendedores e a execução seguinte terminou com 5/5 fontes.
- O resultado do Zupper mostrou 8 voos, mas 5 grupos de tarifa estavam carregados e tiveram o total lido; não afirmar cobertura completa do inventário. O site oferece parcelamento com juros. Link abre a busca exata, não checkout.
- Voopter integrado como sexta fonte. A coleta navega e preenche o formulário do próprio site, escolhe ida e data, abre o resultado e valida rota/data antes de ler o vendedor e o menor preço na primeira oferta. Busca real do coletor POA–MAB em 03/12/2026 retornou LATAM / CVC Viagens por R$ 1.356,74 e LATAM / Zupper por R$ 1.412,64; o link abre os resultados exatos no Voopter. O botão CVC do Voopter redirecionou para um deep link do Skyscanner, mas o navegador automatizado recebeu desafio de robô; não afirmar checkout direto ou compra verificada. Os valores variaram nas consultas, então são evidência histórica e não tarifa atual.
- Volar integrado como sétima fonte via página de busca do próprio site, sem API. O coletor define ida/data, escolhe “Mais barato”, valida a rota e data no resultado, captura o vendedor e abre o deep link direto. Em POA–MAB 03/12/2026, a página exibiu 146–322 ofertas em consultas diferentes; uma coleta retornou LATAM/City.Travel por R$ 1.356,00. O deep link abriu no City.Travel com Porto Alegre–Marabá e 03/12/2026 no título/formulário; a página automatizada continuou em “Por favor, aguarde” após 10 s e exibiu aviso de cookies, portanto o valor final no vendedor não foi confirmado. A captura lê a primeira opção mais barata e não pagina todo o inventário.
- Rechecagem do Mundi em 19/11/2026: a página da rota POA–MAB apresenta ofertas de datas variadas (ex.: ida em 23/12 com retorno em janeiro), portanto esses preços não são válidos para uma busca de ida por data exata. No formulário da própria página, foi possível selecionar “Só ida” e 03/12/2026; após acionar “Buscar”, a URL e a lista de ofertas da página continuaram exibindo conteúdo misto de datas, sem resultado de voo verificável para 03/12. A página também exibiu a faixa de privacidade e um calendário com estimativas por dia. Não integrar os preços dessa página como ofertas do intervalo até validar um resultado exato e o link do vendedor.
- Validação após Voopter e Volar: 5 testes unitários dos parsers e 3 E2E (desktop/tablet/mobile) passaram; `npm run lint`, `npm run typecheck` e `npm run build` passaram. O build mantém o aviso do bundle acima de 500 kB. Coleta real do Voopter isolada validou rota/data, companhia, vendedor, preço e URL de resultados. POST real pelo endpoint Vite local em POA–MAB 03/12/2026 concluiu com 7/7 fontes em 20,3 s e incluiu Volar/LATAM/City.Travel por R$ 1.356,00, além das opções Voopter/CVC e Zupper; valores são momentâneos e podem mudar. A busca direta na homepage da CVC retornou 403/Cloudflare. Uma tentativa de busca pela homepage Mundi não chegou a resultados exatos por falha na seleção de aeroportos/estado do formulário; nenhuma fonte Mundi foi integrada.
- Busca real local levou cerca de 12 segundos para uma data. Um intervalo real de 21 dias foi iniciado, mas o usuário o interrompeu após duas respostas; não há evidência de conclusão desse intervalo.
- Validação final: 12 testes unitários focais passaram; E2E da busca e filtro passou em desktop/tablet/mobile (6/6); `npm run lint`, `npm run typecheck` e `npm run build` passaram. Build mantém aviso de bundle acima de 500 kB. Teste real local do endpoint retornou 5/5 fontes em POA–MAB 03/12/2026, em 22,3 s.
- Decolar (403), LATAM (403), Azul (403), GOL (403) e Trip.com (432, WhaleGuard) foram rechecados diretamente pelo navegador em 19/11/2026. Nesta retomada, as homepages LATAM, Azul e GOL continuaram respondendo 403/Access Denied antes de exibir os formulários de busca. Skyscanner já mostrou desafio; no Mundi, o formulário aceitou uma data exata de ida, mas a página permaneceu com ofertas de datas variadas e sem preço específico validado. Nenhum desses é coletor direto. Google Flights agrega companhias como GOL/LATAM/Azul quando disponíveis, mas não foi validado vendedor/link direto de checkout em cada resultado. Zupper tem preço exato de busca integrado.
- Não houve deploy nem validação em produção. Código segue no workspace com mudanças não commitadas; verificar estado da branch antes de nova edição.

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
