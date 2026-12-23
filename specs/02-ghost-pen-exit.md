# SPEC 02 — Salida de fantasmas desde la pen al mapa

> **Status:** Aprovado
> **Depends on:** SPEC 01
> **Date:** 2026-12-23
> **Objective:** Hacer que los cuatro fantasmas aparezcan en el mapa, fuera de la pen, al iniciar la partida y al reiniciar tras perder una vida.

## Por qué esta spec existe

Con la personalización de SPEC 01, Pinky, Inky y Clyde eligen dirección minimizando distancia Manhattan (que ignora paredes). Al arrancar dentro de la pen (fila 14) con `dir: 'up'`, sus objetivos los empujan a moverse lateralmente o a quedarse dentro, por lo que no cruzan la puerta y quedan atrapados. Blinky puede salir porque usa BFS, pero la corrección se aplica a los cuatro para mantener un comportamiento consistente.

## Scope

**In:**

- Definir un punto de salida único en el mapa, justo arriba de la puerta de la pen: `(13, 11)`.
- Al crear la partida y al reiniciar posiciones tras perder una vida, colocar los 4 fantasmas en ese punto de salida (teletransporte directo, sin animación de subida).
- Aplicar la misma regla a los 4 fantasmas (`blinky`, `pinky`, `inky`, `clyde`).
- Conservar dirección inicial `up`, velocidad `0.1`, personalidades, colisión, vidas y reinicio existentes.

**Out of scope (for future specs):**

- Salida escalonada por temporizador u orden (liberación secuencial).
- Animación de subida paso a paso por la puerta.
- Cambio de velocidades, IA, objetivos o colores de los fantasmas.
- Power pellets, modo asustado, colisión fantasma-fantasma o cambios de HUD/mapa.

## Data model

`src/js/maze.js` — nuevo punto de salida exportado (celda transitable del mapa, fila 11, justo encima de la puerta de la pen en fila 12):

```js
const GHOST_EXIT = { x: 13, y: 11 };

window.GHOST_EXIT = GHOST_EXIT;
```

`GHOST_STARTS` se mantiene sin cambios (sigue definiendo el roster de 4 fantasmas con su `kind`; sus coordenadas de pen quedan como referencia de "casa" pero ya no se usan como posición de spawn).

`src/js/game.js` — `createGame()` y `resetPositions()` usan `GHOST_EXIT` como posición inicial de todos los fantasmas:

```js
// createGame()
ghosts: GHOST_STARTS.map((g) => ({
  x: GHOST_EXIT.x,
  y: GHOST_EXIT.y,
  dir: 'up',
  speed: GHOST_SPEED,
  kind: g.kind,
})),

// resetPositions()
game.ghosts.forEach((g) => {
  g.x = GHOST_EXIT.x;
  g.y = GHOST_EXIT.y;
  g.dir = 'up';
});
```

Conventions:

- `GHOST_EXIT` es una coordenada `(x,y)` entera, origen arriba-izquierda, sobre una celda transitable (`MAZE[11][13] === 0/2` según el mapa; no es pared ni puerta).
- Los 4 fantasmas comparten la misma celda de salida en el momento del spawn/reset; no existe colisión fantasma-fantasma (regla vigente desde el MVP/SPEC 01).
- El spawn/reset es inmediato (no hay estado "saliendo de la pen").

## Implementation plan

1. En `src/js/maze.js`, agregar la constante `GHOST_EXIT = { x: 13, y: 11 }` y exponerla como `window.GHOST_EXIT = GHOST_EXIT`. Verificación manual: en consola `GHOST_EXIT` existe y vale `{x:13,y:11}`; la partida carga sin errores.
2. En `src/js/game.js`, cambiar `createGame()` para que cada fantasma nazca en `GHOST_EXIT.x/y` (en lugar de `g.x/g.y` de `GHOST_STARTS`). Verificación manual: al iniciar, los 4 fantasmas se dibujan en la fila 11, columna 13 (sobre el mapa, arriba de la puerta) y empiezan a moverse.
3. En `src/js/game.js`, cambiar `resetPositions()` para que al perder una vida los 4 fantasmas vuelvan a `GHOST_EXIT.x/y` con `dir: 'up'`. Verificación manual: tras una colisión con vidas restantes, Pac-Man y los 4 fantasmas reaparecen en sus posiciones de inicio y los fantasmas salen al mapa (no quedan en la pen).

## Acceptance criteria

- [ ] `src/js/maze.js` define y exporta `GHOST_EXIT` con valor `{ x: 13, y: 11 }`.
- [ ] Al iniciar la partida, los 4 fantasmas (`blinky`, `pinky`, `inky`, `clyde`) aparecen en `(13, 11)` y no dentro de la pen.
- [ ] Al iniciar la partida, los 4 fantasmas se mueven por el mapa y ninguno queda atrapado dentro de la pen.
- [ ] Tras perder una vida (con vidas restantes > 0), los 4 fantasmas reaparecen en `(13, 11)` con `dir: 'up'` y vuelven a moverse por el mapa.
- [ ] Cada fantasma conserva su `kind`, su color y su velocidad `0.1` celda/frame.
- [ ] La colisión con cualquier fantasma sigue restando 1 vida; al llegar a 0 vidas se muestra `PERDISTE`.
- [ ] Comer todos los dots sigue mostrando `GANASTE`; reiniciar desde `GANASTE` o `PERDISTE` coloca los 4 fantasmas en `(13, 11)`.
- [ ] La consola no registra errores al cargar, jugar, perder una vida y reiniciar.

## Decisions

- **Sí:** punto de salida único `(13, 11)` para los 4 fantasmas. Es la celda del mapa justo arriba de la puerta, simétrica y fácil de verificar; resuelve el atrapamiento de forma determinista.
- **Sí:** teletransporte directo al punto de salida en spawn/reset (sin animación de subida). Cambio mínimo, sin estado nuevo ni lógica de ruta de salida.
- **Sí:** aplicar la misma regla a los 4 fantasmas, incluido Blinky. Comportamiento consistente aunque Blinky podría salir solo con BFS.
- **Sí:** salida inmediata al iniciar y al reiniciar tras perder una vida. Mantiene la regla vigente de SPEC 01 ("salida inmediata").
- **Sí:** mantener `GHOST_STARTS` como roster de `kind` y agregar `GHOST_EXIT` como constante separada. Evita mezclar identidad del fantasma con la posición de spawn.
- **No:** salida escalonada por temporizador. Requiere estado de liberación y es un cambio de reglas propio de otra spec.
- **No:** forzar ruta de salida celda a celda desde dentro de la pen. Añade complejidad de estado ("saliendo") innecesaria para corregir el bug.

## Risks

| Risk | Mitigation |
| --- | --- |
| Los 4 fantasmas se solapan en `(13, 11)` al spawn/reset | No hay colisión fantasma-fantasma (regla vigente); sus objetivos por `kind` los hacen divergir en los siguientes ticks. |
| Un cambio futuro de mapa mueve la puerta y deja `GHOST_EXIT` desalineado | `GHOST_EXIT` queda como constante nombrada en `src/js/maze.js` junto al resto de datos del mapa, para actualizarse en conjunto. |
| Regresión con la expectativa de SPEC 01 de "volver a la pen" al reiniciar | Esta spec lo reemplaza explícitamente: el reinicio coloca en `GHOST_EXIT` (mapa), no en la pen. |

## What is **not** in this spec

- Salida escalonada, temporizadores de liberación o comportamiento de "espera" dentro de la pen.
- Animación de subida por la puerta.
- Cambios de IA, objetivos, velocidades o colores.
- Power pellets, modo asustado, colisión entre fantasmas o cambios de HUD/mapa.

Si alguno de estos entra más adelante, va en su propia spec.
