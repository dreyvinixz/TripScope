# Integrações e pipeline de destinos

**Aplicar quando:** alterar `src/services`, `src/hooks/useDestination.ts` ou `src/types`.

- Entrada do usuário → `normalizeCityInput` → `searchLocations` → `Location`; após seleção, clima e país são buscados, e o câmbio depende de moeda compatível.
- Centralize `fetch` e erros em `src/services/httpClient.ts`. Preserve timeout, `AbortSignal` combinado, `ServiceError` e mensagens de domínio.
- Respostas externas entram como `unknown` e devem ser validadas por Zod no serviço; converter DTOs em modelos internos antes de renderizar.
- Preserve cancelamento de requisições e `requestId` em `useDestination`: respostas obsoletas nunca sobrescrevem buscas recentes.
- Clima, país e câmbio podem falhar independentemente, sem derrubar os outros recursos. Não invente valor cambial, previsão ou moeda ausente.
- Ao adicionar provedor ou campo: documente fonte, unidade, data de referência, limites, fallback e restrições de uso; acrescente fixture, testes de sucesso/erro e contrato.
- Não use chaves privadas no navegador; se o provedor exigir segredo, proponha endpoint server-side.
- Provedores atuais: Open-Meteo Geocoding/Forecast, countries.dev e Frankfurter. O Gemini tem fluxo separado (ver `security-ai.md`).
