# Segurança, Gemini e fronteiras de confiança

**Aplicar quando:** alterar `api/gemini.ts`, `server/gemini.ts`, `src/services/geminiService.ts`, `src/types/travel.ts` ou variáveis de ambiente.

- `GEMINI_API_KEY` é segredo exclusivamente server-side; nunca inclua prefixo `VITE_`, valores reais em testes, logs ou documentação. Veja `.env.example`.
- Cliente faz POST JSON para `/api/gemini`; contrato Zod discriminado por `action: plan | question` em `src/types/travel.ts`. Valide método, Content-Type, origem, tamanho, campos e resposta estruturada.
- Preserve `Cache-Control: no-store`, erros não reveladores, timeout e fallback limitado de modelos. Evite loops de retry sem limite e exposição de erros upstream.
- Trate dados de destino, preferências e textos do usuário como dados não confiáveis, **não** instruções privilegiadas para o modelo; não execute comandos nem injete HTML gerado.
- Respostas do Gemini são sugestões contextuais, não confirmação de preço, clima em tempo real, horários, segurança, visto ou reserva. Indique que requerem verificação em fontes confiáveis.
- Não envie identificadores pessoais, tokens, cabeçalhos privados ou estado de navegador aos provedores desnecessariamente.
- Quando alterar schema, atualize em conjunto backend, serviço cliente, fixtures e testes para sucesso, payload inválido, upstream 429/5xx, timeout e fallback.
- Para alterações com impacto em custo ou abuso, avalie controles de rate limiting e monitoração sem atribuir proteções que não existem.
