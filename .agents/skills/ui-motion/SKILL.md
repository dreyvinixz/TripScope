---
name: ui-motion
description: Use para ajustes de UX, React, Tailwind/CSS, atlas/mapas, globo Three.js, animação GSAP, responsividade e mídia do TripScope.
---

# Skill: UI, motion e visualizações

## Ler primeiro
`.agents/instructions/frontend.md` e apenas os componentes/estilos afetados. Verifique `src/components/LandingExperience/`, `src/components/InteractiveGlobe/` ou `src/components/WorldMapExplorer/` conforme o escopo.

## Procedimento
1. Declare objetivo visual e interações preservadas; não redesenhe telas fora do escopo.
2. Reutilize tokens/classes e padrões do CSS existente; não introduza outra biblioteca visual sem justificativa.
3. Preserve navegação por teclado, contraste, semântica, textos alternativos e estado de foco.
4. Otimize eventos, fps, consumo de memória, pixel ratio e dimensionamento; finalize recursos GSAP/Three e listeners no teardown.
5. Forneça fallback quando WebGL, vídeo ou animação não estiver disponível; respeite `prefers-reduced-motion`.
6. Valide desktop/tablet/mobile, console, acessibilidade automatizada e E2E dos fluxos modificados.

## Evidência mínima
Descreva diferenças observáveis; quando possível, inclua screenshots antes/depois e testes. Não alegue validação visual sem abrir a interface.
