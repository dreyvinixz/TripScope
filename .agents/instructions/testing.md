# Qualidade, testes e CI

**Aplicar quando:** modificar código, CI, testes ou preparar PR.

## Fluxo local
- Instalar: `npm ci` (Node.js >= 20; lockfile versionado).
- Dev: `npm run dev`.
- Teste focal: `npx vitest run tests/unit/<arquivo>.test.ts` (ajustar caminho/extensão).
- Suite: `npm run lint`; `npm run typecheck`; `npm test`; `npm run test:coverage`; `npm run build`.
- E2E: `npm run test:e2e` (script inicializa Vite localmente; projetos desktop/tablet/mobile em `playwright.config.ts`). Instalar Chromium se necessário: `npx playwright install chromium`.
- Smoke público: definir `E2E_BASE_URL` e executar `npm run test:e2e -- --grep "[public]" --project=desktop-chromium`, usando sintaxe apropriada ao shell.

## Princípios
- Unitários e E2E devem ser determinísticos com fixtures em `tests/fixtures` e interceptações em `tests/e2e/support`. Não dependa da disponibilidade de APIs para testes locais obrigatórios.
- `npm run test:contract` chama serviços públicos; use somente quando a rede for apropriada e reporte separadamente.
- Cobrir casos positivos, vazios, schema inválido, rede offline, HTTP 5xx, timeout, cancelamento, busca concorrente e falha parcial conforme a área modificada.
- Mudanças visuais: teste teclado, acessibilidade, viewport pequena, redução de movimento e console do navegador.
- `.github/workflows/ci.yml` executa lint, tipos, testes, cobertura, build, E2E e smoke público condicionado à variável de repositório.
- Registre **executado e resultado**, ou **não executado e por quê**. Não confunda compilação/bundle bem-sucedidos com teste funcional em produção.
