# SPEC 03 — Power pellets y modo asustado

> **Status:** Aprobado
> **Depends on:** SPEC 01, SPEC 02
> **Date:** 2026-12-23
> **Objective:** Añadir 4 power pellets que permiten a Pac-Man comer fantasmas durante un modo asustado temporal.

## Scope

**In:**

- 4 power pellets en las esquinas clásicas del mapa: `(1,3)`, `(26,3)`, `(1,23)`, `(26,23)`, reemplazando los dots existentes en esas celdas.
- Nuevo valor de tile `4` (power pellet) en el grid, representado con el carácter `o` en `MAZE_STR`.
- Los power pellets cuentan para `dotsRemaining` y para la condición de victoria, igual que un dot normal.
- Al comer un power pellet, Pac-Man suma 10 puntos (igual que un dot), el tile queda vacío y se activa el modo asustado por `360` frames.
- Si Pac-Man come otro power pellet mientras el modo asustado está activo, el contador se reinicia a `360` frames.
- Durante el modo asustado, los fantasmas vulnerables (no `exiting` y con `releaseIn === 0`) se mueven a velocidad `0.05` (mitad), eligen dirección aleatoria en intersecciones (sin invertir salvo callejón) e ignoran su personalidad.
- Al activarse el modo asustado, los fantasmas vulnerables invierten su dirección inmediatamente.
- Visual de fantasma asustado: cuerpo azul oscuro (`#2121de`) con pupilas/ojos blancos simples, sin parpadeo.
- Al colisionar con un fantasma vulnerable durante el modo asustado, Pac-Man lo come: suma `200` puntos, el fantasma reaparece en su celda de `GHOST_STARTS` con `dir: 'up'`, `exiting: true`, `releaseIn: 0` (sale inmediato por la puerta con la lógica de SPEC 02) y no se pierde vida.
- Un fantasma en modo `exiting` o esperando (`releaseIn > 0`) no es vulnerable aunque el modo asustado esté activo.
- Si un fantasma termina de salir de la pen mientras el modo asustado sigue activo, pasa a estado vulnerable (azul, lento, aleatorio) hasta que termine el timer.
- Al terminar el timer (`powerTimer` llega a 0), los fantasmas vuelven a su color y comportamiento normal.

**Out of scope (for future specs):**

- Parpadeo de advertencia al final del modo asustado.
- Puntuación escalada por fantasmas comidos en cadena (200/400/800/1600).
- Sonidos.
- Estado "ojos" que navega de vuelta a la pen (se usa respawn directo en la pen).
- Fruta/bonus, niveles adicionales o cambios de mapa.
- HUD específico del modo asustado.

## Data model

`src/js/maze.js` — `MAZE_STR` reemplaza el `.` por `o` en las 4 esquinas:

```js
// fila 3:  '#o####.#####.##.#####.####o#'  (cols 1 y 26)
// fila 23: '#o..##................##..o#'  (cols 1 y 26)
```

`parseTile` añade:

```js
if ( ch === 'o' ) return 4; // power pellet
```

`src/js/game.js` — constantes nuevas:

```js
const FRIGHTENED_DURATION = 360; // frames (~6s a 60fps)
const FRIGHTENED_SPEED = 0.05;   // 1/20 celda/frame (alineación cada 20 frames)
const GHOST_EAT_SCORE = 200;
const POWER_PELLET_SCORE = 10;
```

`createGame()` añade al estado:

```js
return {
  // ...campos existentes...
  powerTimer: 0, // frames restantes de modo asustado; 0 = inactivo
};
```

`dotsRemaining` cuenta tiles con valor `2` o `4` (ambos).

Cada fantasma conserva su forma actual. No se añade flag permanente de "frightened" por fantasma: la vulnerabilidad se deriva de:

```js
function isFrightened( game, g ) {
  return game.powerTimer > 0 && !g.exiting && g.releaseIn === 0;
}
```

Velocidad efectiva (solo se recalcula cuando el fantasma está alineado, para no romper la alineación al cambiar de velocidad a mitad de celda):

```js
const speed = isFrightened( game, g ) ? FRIGHTENED_SPEED : GHOST_SPEED;
```

`src/js/render.js` — constantes nuevas:

```js
const POWER_DOT_RADIUS = 6;
const FRIGHTENED_COLOR = '#2121de';
const FRIGHTENED_EYE_COLOR = '#ffffff';
```

Conventions:

- `powerTimer` se mide en frames de `update()` (solo mientras `game.state === 'playing'`).
- Tile `4` se trata como transitable y comestible por Pac-Man, igual que tile `2`.
- La inversión de dirección al activarse el pellet solo aplica a fantasmas con `!g.exiting && g.releaseIn === 0`.

## Implementation plan

1. En `src/js/maze.js`, reemplazar en `MAZE_STR` los `.` de las esquinas `(1,3)`, `(26,3)`, `(1,23)`, `(26,23)` por `o` y ampliar `parseTile` para devolver `4` cuando `ch === 'o'`. Verificación manual: en consola `MAZE[3][1] === 4`, `MAZE[3][26] === 4`, `MAZE[23][1] === 4`, `MAZE[23][26] === 4` y el conteo total de dots/pellets es el esperado.
2. En `src/js/game.js`, añadir constantes (`FRIGHTENED_DURATION`, `FRIGHTENED_SPEED`, `GHOST_EAT_SCORE`, `POWER_PELLET_SCORE`) y `powerTimer: 0` en `createGame()`. Actualizar el conteo inicial de `dotsRemaining` para incluir tiles `2` y `4`. Verificación manual: la partida inicia sin errores y `game.powerTimer === 0`.
3. En `src/js/game.js`, modificar `movePacman` para que al comer tile `4` sume `POWER_PELLET_SCORE`, decremente `dotsRemaining`, deje la celda en `0` y active el modo asustado: `game.powerTimer = FRIGHTENED_DURATION`; además invertir `dir` (`OPPOSITE`) de cada fantasma vulnerable (`!g.exiting && g.releaseIn === 0`). Verificación manual: comer un pellet grande activa el modo (comprobar `game.powerTimer` en consola) y los fantasmas cambian de rumbo.
4. En `src/js/game.js`, añadir `isFrightened(game, g)`. Modificar `decideGhost` para que, si el fantasma está asustado, elija una dirección aleatoria entre las opciones válidas (sin invertir salvo callejón) en lugar de usar personalidad/BFS a objetivo. Modificar `moveGhost` para usar velocidad efectiva `FRIGHTENED_SPEED` cuando esté asustado (actualizada solo en alineación). Verificación manual: con modo asustado activo los fantasmas se mueven más lento y de forma errática.
5. En `src/js/game.js`, modificar la resolución de colisiones en `update()`: si hay colisión y el fantasma está asustado, sumar `GHOST_EAT_SCORE`, respawnear ese fantasma a su `GHOST_STARTS` (por `kind`/índice), con `dir: 'up'`, `exiting: true`, `releaseIn: 0`, sin perder vida ni resetear a Pac-Man/otros fantasmas; si no está asustado, mantener la lógica actual de pérdida de vida/reset. Decrementar `game.powerTimer` al final de `update()` cuando sea `> 0`. Verificación manual: comer un fantasma asustado suma 200, lo devuelve a la pen y sale; al expirar el timer vuelven a ser peligrosos.
6. En `src/js/render.js`, dibujar tile `4` como un círculo grande (`POWER_DOT_RADIUS`) del mismo color de dot. Dibujar fantasmas asustados con cuerpo `FRIGHTENED_COLOR` y pupilas blancas simples; fantasmas no asustados mantienen `GHOST_COLORS` actual. Verificación manual: se ven 4 pellets grandes en las esquinas y los fantasmas se vuelven azules durante el modo asustado.

## Acceptance criteria

- [ ] `MAZE_STR` contiene `o` en `(1,3)`, `(26,3)`, `(1,23)`, `(26,23)` y `parseTile('o')` devuelve `4`.
- [ ] Al iniciar la partida se ven 4 power pellets grandes en las 4 esquinas y la consola no registra errores.
- [ ] `dotsRemaining` incluye los 4 power pellets; comer un power pellet suma 10 puntos y decrementa `dotsRemaining` en 1.
- [ ] Comer un power pellet activa `powerTimer = 360`; comer otro mientras está activo lo reinicia a 360.
- [ ] Al activarse el modo asustado, los fantasmas que están fuera de la pen (no `exiting`, `releaseIn === 0`) invierten su dirección.
- [ ] Durante el modo asustado, los fantasmas vulnerables se mueven a velocidad `0.05` y eligen dirección aleatoria en intersecciones (sin invertir salvo callejón).
- [ ] Los fantasmas en estado `exiting` o con `releaseIn > 0` no son vulnerables, no cambian a azul y mantienen su salida normal de la pen.
- [ ] Un fantasma que sale de la pen mientras `powerTimer > 0` se vuelve vulnerable (azul, lento, aleatorio) al terminar su salida.
- [ ] Colisionar con un fantasma vulnerable suma 200 puntos, lo respawnea en su `GHOST_STARTS` con `exiting: true` y `releaseIn: 0`, y no resta vidas ni resetea a Pac-Man.
- [ ] Colisionar con un fantasma no vulnerable mantiene el comportamiento actual (pierde 1 vida, resetea posiciones; en 0 vidas `PERDISTE`).
- [ ] Cuando `powerTimer` llega a 0, los fantasmas recuperan color y comportamiento normal.
- [ ] Comer todos los dots y power pellets sigue mostrando `GANASTE`.
- [ ] Reiniciar desde `GANASTE` o `PERDISTE` devuelve el juego al estado inicial (incluidos los 4 power pellets y `powerTimer = 0`).

## Decisions

- **Sí:** 4 pellets en esquinas clásicas `(1,3),(26,3),(1,23),(26,23)`. Son posiciones de dot existentes y reconocibles.
- **Sí:** tile `4` + carácter `o` en `MAZE_STR`. Extiende el formato actual de forma mínima.
- **Sí:** `powerTimer` global en `game` (360 frames, reiniciable). Simple y suficiente para un solo nivel.
- **Sí:** vulnerabilidad derivada (`powerTimer > 0 && !g.exiting && g.releaseIn === 0`) en vez de flag por fantasma. Evita estado duplicado.
- **Sí:** velocidad asustada `0.05` y movimiento aleatorio. Diferencia clara respecto al modo normal.
- **Sí:** invertir dirección al activar pellet (solo fantasmas vulnerables). Feedback clásico inmediato.
- **Sí:** comer fantasma = +200 puntos y respawn en `GHOST_STARTS` con `exiting: true`, `releaseIn: 0`. Reutiliza la lógica de salida de SPEC 02 sin añadir estado "ojos".
- **Sí:** fantasma en `exiting`/`releaseIn` no vulnerable. Evita casos raros dentro de la jaula.
- **Sí:** power pellet da 10 puntos (igual que dot) además de activar el modo. Mantiene consistencia con el conteo existente.
- **No:** parpadeo de fin de modo. Añade complejidad visual/temporal; se puede agregar en otra spec.
- **No:** puntuación escalada 200/400/800/1600. Requiere contador por activación; fuera de alcance mínimo.
- **No:** estado "ojos" de retorno. Requiere nuevo modo de movimiento/render; el respawn directo es más simple.

## Risks

| Risk | Mitigation |
| --- | --- |
| Cambio de velocidad a mitad de celda rompe la alineación | Actualizar velocidad efectiva solo cuando el fantasma está alineado a celda; `0.05` (1/20) y `0.1` (1/10) son ambos divisores exactos del paso de celda. |
| Reverso inmediato al activar pellet mueve al fantasma a una celda inválida | Solo invertir dirección si la dirección opuesta es transitable para ghost; si no, mantener dirección actual y dejar que elija en la próxima intersección. |
| Orden de evaluación en `update()` genera doble efecto (comer y morir en el mismo frame) | Mantener orden: mover Pac-Man (puede activar pellet) → mover fantasmas → resolver colisiones con el `powerTimer` ya activo; procesar colisiones por fantasma y no aplicar pérdida de vida si el fantasma era vulnerable en ese momento. |
| Fantasma comido reaparece y colisiona raro en la pen | Respawn con `exiting: true` y `releaseIn: 0` lo marca no vulnerable hasta salir; la colisión solo aplica a vulnerables/fuera-de-pen según regla. |
| `Math.random()` hace comportamiento no determinista | Aceptado: el movimiento asustado es deliberadamente aleatorio; las decisiones deterministas previas se conservan fuera del modo asustado. |

## What is **not** in this spec

- Parpadeo de advertencia al final del modo asustado.
- Puntuación escalada 200/400/800/1600 por cadena.
- Estado "ojos" volviendo a la pen.
- Sonidos, fruta, niveles extra o cambios de HUD/mapa.

Cada una de estas, si entra más adelante, va en su propio spec.
