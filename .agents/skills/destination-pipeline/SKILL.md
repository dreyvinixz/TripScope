---
name: destination-pipeline
description: Use para criar, corrigir ou auditar busca, geocodificação, clima, países, câmbio e contratos normalizados de destinos no TripScope.
---

# Skill: pipeline de destinos

## Ler primeiro
`.agents/instructions/integrations.md`, `src/hooks/useDestination.ts`, o serviço-alvo em `src/services/`, o tipo correspondente em `src/types/` e o teste relacionado. Não abra todos os serviços se apenas um mudou.

## Procedimento
1. Desenhe o fluxo entrada → fonte externa → schema Zod → modelo de domínio → componente.
2. Identifique consumidores e propriedades opcionais; preserve a nomenclatura e unidades existentes.
3. Implemente transformação segura e erros `ServiceError` conhecidos. Respeite `AbortSignal` e respostas obsoletas.
4. Mantenha carregamentos e erros parciais isolados; sem fallback numérico inventado.
5. Atualize fixture e teste de unidade/integração para sucesso, vazio, schema inválido e indisponibilidade.
6. Se alterou orquestração, teste troca rápida de destinos e pesquisa cancelada em `tests/unit/useDestination.test.tsx` e E2E.

## Evidência mínima
Informe serviço/contrato alterado, comportamento antes/depois e saída de teste focal; execute gates completos antes do PR, quando possível.
