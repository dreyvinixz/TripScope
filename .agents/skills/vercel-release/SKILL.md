---
name: vercel-release
description: Use quando mudar integração Vercel, variáveis de ambiente, rotas SPA, função serverless ou validar deploy público do TripScope.
---

# Skill: publicação Vercel

## Ler primeiro
`vercel.json`, `vite.config.ts`, `api/gemini.ts`, `server/viteApiPlugin.ts`, `README.md` e `.agents/instructions/security-ai.md` se houver IA.

## Procedimento
1. Confira se há impacto em `dist`, rewrites SPA e preservação de `/api/gemini`.
2. Valide configuração serverless, tempos máximos, includeFiles e contrato de ambiente (`.env.example`); nunca leia/divulgue o valor da chave.
3. Execute `npm run build` e testes relevantes antes de publicar.
4. Quando houver acesso autorizado ao deploy, confirme URL/ambiente exatos e status; execute smoke público (`E2E_BASE_URL` e filtro `[public]`).
5. Verifique navegação por rota direta, assets, resposta HTTP do endpoint e ausência de segredo no bundle, conforme permitido.
6. Registre o que foi verificado em produção e o que ainda depende de teste manual. Não afirme “deploy realizado” sem evidência.

## Saída esperada
URL e commit do deploy (se confirmados), comandos/resultados, regressões e plano de rollback proporcional; sem publicar ou promover versões fora do pedido.
