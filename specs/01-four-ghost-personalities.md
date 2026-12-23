# SPEC 01 — Cuatro fantasmas con personalidades arcade

> **Status:** Aprovado
> **Date:** 2026-12-23
> **Objective:** Incorporar cuatro fantasmas con comportamientos arcade diferenciados, incluyendo un perseguidor agresivo que calcula la ruta más corta hasta Pac-Man.

## Scope

**In:**

- Cuatro fantasmas con `kind` propio: `blinky` (perseguidor agresivo), `pinky` (emboscador), `inky` (flanqueador) y `clyde` (tímido).
- Decisión de dirección por objetivo diferente según `kind`, con `blinky` usando BFS sobre el laberinto y los otros tres usando distancia Manhattan.
- Cuatro posiciones iniciales distintas dentro de la pen, con salida inmediata al empezar la partida.
- Colores asociados a `kind` (rojo, rosa, cian, naranja) en `src/js/render.js`.
- Misma velocidad (`0.1` celda/frame) y mismas reglas de colisión, vidas y reinicio que el MVP actual.

**Out of scope (for future specs):**

- Power pellets, modo asustado y puntuación por comer fantasmas.
- Salida escalonada de la pen o temporizadores de liberación.
- Velocidades distintas entre fantasmas.
- Colisiones entre fantasmas ni HUD con nombres.

## Data model

`src/js/maze.js` — `GHOST_STARTS` pasa de 2 a 4 entradas (todas en la fila del túnel 14, dentro de la pen, columnas 11–16):

```js
const GHOST_STARTS = [
  { x: 13, y: 14, kind: 'blinky' }, // perseguidor agresivo
  { x: 14, y: 14, kind: 'pinky' },  // emboscador
  { x: 12, y: 14, kind: 'inky' },   // flanqueador
  { x: 15, y: 14, kind: 'clyde' },  // timido
];
```

`src/js/game.js` — cada objeto de `game.ghosts` conserva su forma actual y recibe el valor de `kind` correspondiente:

```js
{ x, y, dir: 'up', speed: 0.1, kind: 'blinky' | 'pinky' | 'inky' | 'clyde' }
```

`src/js/render.js` — mapa por `kind` que sustituye al array indexado:

```js
const GHOST_COLORS = {
  blinky: '#ff0000',
  pinky: '#ffb8ff',
  inky: '#00ffff',
  clyde: '#ffb852',
};
```

Conventions:

- Coordenadas `(x,y)` con origen arriba-izquierda; celdas enteras tras alinear.
- `game.pacman.dir` es la dirección que Pac-Man está usando en el momento de la decisión.
- Distancia Manhattan: `|x1 - x2| + |y1 - y2|`.
- Desempate determinista: orden `Object.keys(DIRS)` = `left, right, up, down`; gana la primera dirección con distancia estrictamente menor.
- Los fantasmas no invierten su dirección (`OPPOSITE[g.dir]`) salvo en callejón sin otra salida, como ya hace `decideGhost`.

## Implementation plan

1. Ampliar `GHOST_STARTS` en `src/js/maze.js` a las 4 entradas del modelo de datos. Verificación manual: abrir `src/index.html`, comprobar en consola `GHOST_STARTS.length === 4` y que la partida arranca sin errores.
2. Sustituir `GHOST_COLORS` en `src/js/render.js` por el mapa por `kind` y usar `GHOST_COLORS[g.kind] || '#ff0000'` en `draw`. Verificación manual: cada fantasma muestra su color asociado a su personalidad.
3. Refactorizar `decideGhost` en `src/js/game.js` para calcular un objetivo por `kind` y elegir la dirección que minimiza la distancia Manhattan a ese objetivo: `blinky` → celda de Pac-Man; `pinky` → 4 celdas por delante de `p.dir`; `inky` → `2 * ahead2 - blinkyTile` (con `ahead2` = 2 celdas por delante de Pac-Man); `clyde` → celda de Pac-Man si su distancia a él es mayor que 8, si no la esquina `(1,29)`. Verificación manual: los 4 fantasmas se mueven sin errores y siguen rutas distintas.
4. Añadir `bfsDistance(grid, from, to, actor)` en `src/js/game.js` considerando walkability de fantasma y el envoltorio del túnel en `TUNNEL_ROW`, y usarla solo para `blinky` (fallback a Manhattan si el objetivo es inalcanzable). Verificación manual: Blinky rodea las paredes hacia Pac-Man en lugar de quedarse bloqueado frente a un muro.

## Acceptance criteria

- [ ] `GHOST_STARTS` tiene exactamente 4 entradas con `kind` en `{blinky, pinky, inky, clyde}` y 4 posiciones distintas dentro de la pen.
- [ ] Al empezar la partida se dibujan 4 fantasmas y la consola no registra errores.
- [ ] Cada fantasma mantiene su color por `kind` (rojo, rosa, cian, naranja) aunque se reordene `GHOST_STARTS`.
- [ ] Blinky elige la dirección que minimiza la distancia BFS real hasta la celda de Pac-Man, incluyendo el túnel de `TUNNEL_ROW`.
- [ ] Pinky calcula su objetivo 4 celdas por delante de la dirección actual de Pac-Man.
- [ ] Inky calcula su objetivo duplicando el vector desde la celda de Blinky hasta 2 celdas por delante de Pac-Man.
- [ ] Clyde apunta a Pac-Man cuando está a más de 8 celdas de distancia Manhattan y a `(1,29)` cuando está a 8 o menos.
- [ ] Ningún fantasma invierte su dirección salvo que no tenga otra salida.
- [ ] Los 4 fantasmas conservan `speed = 0.1` celda/frame.
- [ ] La colisión con cualquiera de los 4 resta 1 vida y reinicia las posiciones de Pac-Man y los 4 fantasmas; al llegar a 0 vidas se muestra `PERDISTE`.
- [ ] Comer todos los dots sigue mostrando `GANASTE`, y reiniciar desde cualquiera de los dos estados vuelve a colocar los 4 fantasmas en la pen.

## Decisions

- **Yes:** personalidades clásicas Blinky/Pinky/Inky/Clyde. Son comportamientos conocidos, mutuamente distinguibles y encajan con la geometría del nivel 1 ya implementada.
- **Yes:** BFS solo para Blinky y Manhattan para los otros tres. El agresivo persigue de verdad sin atascarse en callejones; el resto sigue siendo simple y barato.
- **Yes:** desempate fijo en orden `left, right, up, down`. Hace las decisiones reproducibles y facilita la verificación manual.
- **Yes:** colores por `kind` en lugar de por índice de array. El color sigue a la personalidad si cambia el orden de `GHOST_STARTS`.
- **No:** velocidades distintas. La diferenciación pedida es de comportamiento, no de rapidez; se conserva `GHOST_SPEED = 0.1`.
- **No:** salida escalonada de la pen. Evita añadir estado de liberación; los 4 salen desde el inicio como los 2 actuales.
- **No:** power pellets ni modo asustado. Cambian las reglas de colisión y el HUD; merecen su propio spec.

## Risks

| Risk | Mitigation |
| --- | --- |
| Coste del BFS de Blinky (hasta 4 recorridos de 28×31 celdas) | Se ejecuta solo cuando Blinky está alineado a una celda (1 de cada 10 frames); coste despreciable. |
| Cuatro fantasmas sin colisión entre sí compartiendo la pen | Posiciones iniciales distintas y `dir: 'up'` para todos; se mantiene la regla del MVP de ignorar fantasma-fantasma. |
| Distancia Manhattan greedy en los callejones de Pinky/Inky/Clyde | La prohibición de invertir salvo en callejón sin salida evita oscilaciones en un mismo tile; se acepta como aproximación arcade simple. |

## What is **not** in this spec

- Power pellets, modo asustado ni puntos por comer fantasmas.
- Salida escalonada de la pen o temporizadores de liberación.
- Velocidades o aceleraciones diferentes por fantasma.
- Colisión fantasma-fantasma, HUD con nombres o nuevos mapas.
- Si alguno de estos entra más adelante, va en su propio spec.
