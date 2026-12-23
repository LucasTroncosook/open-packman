# SPEC 02 — Salida de fantasmas desde la pen al mapa

> **Status:** Aprovado
> **Depends on:** SPEC 01
> **Date:** 2026-12-23
> **Objective:** Hacer que los cuatro fantasmas aparezcan dentro de la pen y salgan de forma coordinada al mapa al iniciar la partida y al reiniciar tras perder una vida.

## Por qué esta spec existe

Con la personalización de SPEC 01, Pinky, Inky y Clyde eligen dirección minimizando distancia Manhattan (que ignora paredes). Al arrancar dentro de la pen (fila 14) con `dir: 'up'`, sus objetivos los empujan a moverse lateralmente o a quedarse dentro, por lo que no cruzan la puerta y quedan atrapados. Blinky puede salir porque usa BFS, pero la corrección se aplica a los cuatro para mantener un comportamiento consistente.

Un intento anterior (incorrecto) colocaba a los 4 fantasmas directamente en `GHOST_EXIT` fuera de la pen al iniciar/resetear. Eso provocaba un bug visible: los 4 aparecían apilados fuera de la jaula y se separaban "uno tras otro" desde la misma celda. Esta versión corrige eso: spawn dentro de la pen y salida coordinada hacia el mapa.

## Scope

**In:**

- Al crear la partida y al reiniciar posiciones tras perder una vida, colocar los 4 fantasmas en sus posiciones de inicio dentro de la pen (`GHOST_STARTS`), cada uno en su propia celda.
- Definir un punto de salida en el mapa, justo arriba de la puerta de la pen: `GHOST_EXIT = (13, 11)`.
- Hacer que los 4 fantasmas salgan de la pen de forma coordinada: aparecen los 4 en la jaula y salen en orden fijo escalonado (`blinky`, `pinky`, `inky`, `clyde`) con un retardo fijo entre cada uno.
- Mientras un fantasma está en modo "saliendo de la pen" (`exiting`), su objetivo de navegación es `GHOST_EXIT` y usa BFS (no su personalidad Manhattan) para garantizar que cruce la puerta y no quede atrapado. Al alcanzar `GHOST_EXIT` (alineado), pasa a su IA normal.
- Mientras un fantasma espera su turno de salida, permanece visible en su celda de la pen sin moverse.
- Aplicar la misma regla a los 4 fantasmas (`blinky`, `pinky`, `inky`, `clyde`).
- Conservar dirección inicial `up`, velocidad `0.1`, personalidades, colisión, vidas y reinicio existentes.

**Out of scope (for future specs):**

- Animación compleja celda-a-celda artesanal más allá de la navegación por objetivo BFS hacia `GHOST_EXIT`.
- Cambio de velocidades, IA, objetivos o colores de los fantasmas (fuera del modo `exiting`).
- Power pellets, modo asustado, colisión fantasma-fantasma o cambios de HUD/mapa.

## Data model

`src/js/maze.js` — se mantienen las dos constantes (roles distintos):

```js
const GHOST_STARTS = [
  { x: 13, y: 14, kind: 'blinky' },
  { x: 14, y: 14, kind: 'pinky' },
  { x: 12, y: 14, kind: 'inky' },
  { x: 15, y: 14, kind: 'clyde' },
];
const GHOST_EXIT = { x: 13, y: 11 }; // punto de salida en el mapa, encima de la puerta
```

`GHOST_STARTS` define la posición de spawn/reset (casa, dentro de la pen) y el roster/orden. `GHOST_EXIT` define el objetivo de salida al mapa (no es la posición de spawn).

`src/js/game.js` — cada fantasma recibe estado de salida al crear/resetear:

```js
const GHOST_RELEASE_DELAY = 50; // frames entre salidas (orden del roster)

ghosts: GHOST_STARTS.map((g, i) => ({
  x: g.x,
  y: g.y,
  dir: 'up',
  speed: GHOST_SPEED,
  kind: g.kind,
  exiting: true,
  releaseIn: i * GHOST_RELEASE_DELAY,
})),
```

- `exiting: true` mientras el fantasma está saliendo de la pen (su target es `GHOST_EXIT`).
- `releaseIn`: frames restantes antes de empezar a moverse. Mientras `> 0`, el fantasma se queda en su celda de pen.
- Al alcanzar `GHOST_EXIT` alineado, se pone `exiting = false` y desde ahí usa su IA normal.

`resetPositions()` restaura la misma forma: posición `GHOST_STARTS` propia, `dir: 'up'`, `exiting: true`, `releaseIn` según índice del roster.

Conventions:

- Coordenadas `(x,y)` enteras, origen arriba-izquierda.
- `GHOST_EXIT` es una celda transitable del mapa (no pared ni puerta).
- Los fantasmas no colisionan entre sí (regla vigente desde MVP/SPEC 01).
- El orden de liberación es el orden de `GHOST_STARTS` (blinky, pinky, inky, clyde).

## Implementation plan

1. En `src/js/maze.js`, confirmar que `GHOST_STARTS` contiene las 4 posiciones de pen y `GHOST_EXIT = { x: 13, y: 11 }` existe y se exporta en `window`. Verificación manual: en consola `GHOST_STARTS` tiene 4 entradas en la pen y `GHOST_EXIT` vale `{x:13,y:11}`.
2. En `src/js/game.js`, cambiar `createGame()` para que cada fantasma nazca en su propia celda de `GHOST_STARTS` (`g.x/g.y`) con `exiting: true` y `releaseIn` escalonado por índice (`i * GHOST_RELEASE_DELAY`). Verificación manual: al iniciar, los 4 fantasmas se ven dentro de la pen en celdas distintas.
3. En `src/js/game.js`, cambiar `resetPositions()` para restaurar a cada fantasma a su celda de `GHOST_STARTS` con `dir: 'up'`, `exiting: true` y `releaseIn` escalonado. Verificación manual: tras perder una vida, los 4 reaparecen en la pen.
4. En `src/js/game.js`, actualizar `moveGhost`/`decideGhost`: si `releaseIn > 0`, decrementar y no mover; si `exiting`, usar `GHOST_EXIT` como target y BFS para elegir dirección; al llegar alineado a `GHOST_EXIT`, marcar `exiting = false` y continuar con IA normal. Verificación manual: los 4 salen por la puerta en orden (blinky primero), ninguno queda atrapado, y luego se comportan según su personalidad.

## Acceptance criteria

- [ ] `src/js/maze.js` exporta `GHOST_STARTS` (4 posiciones dentro de la pen) y `GHOST_EXIT` con valor `{ x: 13, y: 11 }`.
- [ ] Al iniciar la partida, los 4 fantasmas (`blinky`, `pinky`, `inky`, `clyde`) aparecen dentro de la pen, cada uno en su celda de `GHOST_STARTS` (no apilados fuera de la pen).
- [ ] Los 4 fantasmas salen de la pen al mapa por la puerta de forma coordinada y escalonada en orden `blinky`, `pinky`, `inky`, `clyde`.
- [ ] Ningún fantasma queda atrapado dentro de la pen.
- [ ] Tras salir al mapa, cada fantasma retoma su comportamiento de personalidad normal (SPEC 01).
- [ ] Tras perder una vida (con vidas restantes > 0), los 4 fantasmas reaparecen en sus celdas de `GHOST_STARTS` y repiten la salida coordinada.
- [ ] Cada fantasma conserva su `kind`, su color y su velocidad `0.1` celda/frame.
- [ ] La colisión con cualquier fantasma sigue restando 1 vida; al llegar a 0 vidas se muestra `PERDISTE`.
- [ ] Comer todos los dots sigue mostrando `GANASTE`; reiniciar desde `GANASTE` o `PERDISTE` coloca los 4 fantasmas dentro de la pen y repite la salida.
- [ ] La consola no registra errores al cargar, jugar, perder una vida y reiniciar.

## Decisions

- **Sí:** spawn/reset dentro de la pen usando `GHOST_STARTS` (posición de casa por fantasma). Corrige el bug de aparecer apilados fuera de la jaula.
- **Sí:** mantener `GHOST_EXIT` como target de salida (encima de la puerta), separado del spawn. Rol claro y constante nombrada.
- **Sí:** modo `exiting` + objetivo `GHOST_EXIT` resuelto con BFS. Garantiza salida determinista por la puerta incluso para fantasmas cuyas personalidades Manhattan los empujarían lateralmente dentro de la pen.
- **Sí:** salida escalonada en orden fijo del roster con retardo constante. Es coordinada, evita amontonamiento en la puerta y hace visible que los 4 están en la jaula.
- **Sí:** aplicar la misma regla a los 4 fantasmas para comportamiento consistente.
- **No:** teletransportar a `GHOST_EXIT` al iniciar/resetear (causaba el bug reportado).
- **No:** usar personalidad Manhattan mientras el fantasma está dentro/saliendo de la pen. Es la causa raíz de que se queden atrapados.

## Risks

| Risk | Mitigation |
| --- | --- |
| Fantasmas se amontonan en la puerta al salir | Salida escalonada por índice (`releaseIn`) separa los tiempos de salida. |
| Un fantasma no encuentra ruta a `GHOST_EXIT` | `bfsDistance` ya soporta grid completo y puerta (ghost no bloqueado por 3); `GHOST_EXIT` es celda transitable conocida. |
| Regresión: volver a quedar atrapados | Mientras `exiting` es true el target es fijo `GHOST_EXIT` y se usa BFS, no la personalidad. |
| El jugador colisiona con un fantasma que aún espera en la pen | Posible pero raro (pen lejos del inicio de Pac-Man); se acepta como comportamiento simple. La colisión sigue las reglas existentes. |

## What is **not** in this spec

- Cambios de IA, objetivos, velocidades o colores fuera del modo de salida.
- Power pellets, modo asustado, colisión entre fantasmas o cambios de HUD/mapa.
- Ajustes de dificultad del temporizador más allá de un retardo fijo constante.

Si alguno de estos entra más adelante, va en su propia spec.
