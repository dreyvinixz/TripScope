# Frontend e experiência visual

**Aplicar quando:** alterar `src/App.tsx`, componentes, CSS, animações ou visualizações.

- Preserve React/TS estrito e as interfaces/props existentes. Reutilize `src/components`, `src/styles/index.css` e `src/styles/experience.css` antes de criar abstrações.
- Use HTML semântico, labels, foco perceptível, feedback de erro e navegação por teclado. Teste mobile, tablet, desktop, zoom e overflow.
- Mantenha a identidade editorial do TravelAI; não substitua o design por componentes genéricos sem pedido.
- `LandingExperience`, `InteractiveGlobe` e `WorldMapExplorer` combinam interações e assets; assegure fallback em dispositivos sem WebGL e tolerância a falhas de renderização.
- Em Three.js/GSAP, limpe listeners, `requestAnimationFrame`, timers, animações, geometrias, materiais, texturas e renderers quando aplicável; previna inicializações duplicadas.
- Respeite `prefers-reduced-motion`; evite animação contínua ou efeitos caros desnecessários em dispositivos modestos.
- Mantenha vídeos/imagens em `public/` otimizados; não adicione media pesada sem medir impacto e esclarecer licença.
- Não acople chamadas HTTP a componentes quando existir um serviço em `src/services`. Preserve estados parciais independentes.
- Cubra mudanças de interação com Vitest/Testing Library e, quando houver fluxo, Playwright nas três viewports.
