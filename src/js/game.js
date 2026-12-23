// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125; // 1/8 celda/frame -> alinea cada 8 frames
const GHOST_SPEED = 0.1;    // 1/10 celda/frame
const GHOST_RELEASE_DELAY = 50; // frames entre salidas de la pen (orden del roster)
const FRIGHTENED_DURATION = 360; // frames (~6s a 60fps)
const FRIGHTENED_SPEED = 0.05;   // 1/20 celda/frame (alineación cada 20 frames)
const GHOST_EAT_SCORE = 200;
const POWER_PELLET_SCORE = 10;

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  for ( const row of grid ) for ( const v of row ) if ( v === 2 || v === 4 ) dots++;

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    grid,
    powerTimer: 0, // frames restantes de modo asustado; 0 = inactivo
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map( ( g, i ) => ( {
      x: g.x,
      y: g.y,
      dir: 'up',
      speed: GHOST_SPEED,
      kind: g.kind,
      exiting: true,
      releaseIn: i * GHOST_RELEASE_DELAY,
    } ) ),
  };
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman: bloqueado por pared (1) y puerta (3)
//   ghost:  bloqueado solo por pared (1)
function isWall( grid, x, y, actor ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && actor === 'pacman' ) return true;
  return false;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty, actor );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot.
    if ( grid[ p.y ][ p.x ] === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    }
    // Comer power pellet: activa/reinicia modo asustado e invierte fantasmas vulnerables.
    if ( grid[ p.y ][ p.x ] === 4 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += POWER_PELLET_SCORE;
      game.dotsRemaining--;
      game.powerTimer = FRIGHTENED_DURATION;
      for ( const g of game.ghosts ) {
        if ( g.exiting || g.releaseIn > 0 ) continue;
        const rev = OPPOSITE[ g.dir ];
        // Invertir solo si el reverso es transitable; si no, decideGhost lo resolvera.
        if ( rev && canMove( grid, Math.round( g.x ), Math.round( g.y ), rev, 'ghost' ) ) {
          g.dir = rev;
        }
      }
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

function manhattan( ax, ay, bx, by ) {
  return Math.abs( ax - bx ) + Math.abs( ay - by );
}

function tileAhead( p, n ) {
  const d = DIRS[ p.dir ] || DIRS.left;
  return {
    x: Math.round( p.x ) + d.x * n,
    y: Math.round( p.y ) + d.y * n,
  };
}

function ghostTarget( game, g ) {
  if ( g.exiting ) {
    return { x: GHOST_EXIT.x, y: GHOST_EXIT.y };
  }

  const p = game.pacman;
  const px = Math.round( p.x );
  const py = Math.round( p.y );

  if ( g.kind === 'blinky' ) {
    return { x: px, y: py };
  }

  if ( g.kind === 'pinky' ) {
    return tileAhead( p, 4 );
  }

  if ( g.kind === 'inky' ) {
    const ahead2 = tileAhead( p, 2 );
    const blinky = game.ghosts.find( ( ghost ) => ghost.kind === 'blinky' );
    const bx = blinky ? Math.round( blinky.x ) : px;
    const by = blinky ? Math.round( blinky.y ) : py;
    return {
      x: ahead2.x * 2 - bx,
      y: ahead2.y * 2 - by,
    };
  }

  if ( g.kind === 'clyde' ) {
    const gx = Math.round( g.x );
    const gy = Math.round( g.y );
    if ( manhattan( gx, gy, px, py ) > 8 ) return { x: px, y: py };
    return { x: 1, y: 29 };
  }

  return { x: px, y: py };
}

function wrapX( x, y, width ) {
  if ( y === TUNNEL_ROW ) {
    if ( x < 0 ) return x + width;
    if ( x >= width ) return x - width;
  }
  return x;
}

function bfsDistance( grid, from, to, actor ) {
  const H = grid.length;
  const W = grid[ 0 ].length;
  const sx = wrapX( Math.round( from.x ), Math.round( from.y ), W );
  const sy = Math.round( from.y );
  const tx = wrapX( Math.round( to.x ), Math.round( to.y ), W );
  const ty = Math.round( to.y );

  if ( sy < 0 || sy >= H || ty < 0 || ty >= H ) return Infinity;
  if ( sx < 0 || sx >= W || tx < 0 || tx >= W ) return Infinity;
  if ( isWall( grid, sx, sy, actor ) || isWall( grid, tx, ty, actor ) ) return Infinity;
  if ( sx === tx && sy === ty ) return 0;

  const visited = Array.from( { length: H }, () => Array( W ).fill( false ) );
  const q = [ [ sx, sy, 0 ] ];
  visited[ sy ][ sx ] = true;

  for ( let head = 0; head < q.length; head++ ) {
    const [ x, y, dist ] = q[ head ];
    for ( const dir of Object.keys( DIRS ) ) {
      const d = DIRS[ dir ];
      let nx = x + d.x;
      const ny = y + d.y;
      if ( ny === TUNNEL_ROW ) {
        if ( nx < 0 ) nx += W;
        else if ( nx >= W ) nx -= W;
      }
      if ( ny < 0 || ny >= H || nx < 0 || nx >= W ) continue;
      if ( visited[ ny ][ nx ] ) continue;
      if ( isWall( grid, nx, ny, actor ) ) continue;
      const nd = dist + 1;
      if ( nx === tx && ny === ty ) return nd;
      visited[ ny ][ nx ] = true;
      q.push( [ nx, ny, nd ] );
    }
  }

  return Infinity;
}

function decideGhost( game, g ) {
  const grid = game.grid;

  const options = Object.keys( DIRS ).filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost' )
  );
  // Sin salida (callejon): permitir el giro de 180.
  const choices = options.length ? options : [ '' + OPPOSITE[ g.dir ] ];

  // En modo asustado, movimiento aleatorio (sin invertir salvo callejón).
  if ( isFrightened( game, g ) ) {
    g.dir = choices[ Math.floor( Math.random() * choices.length ) ];
    return;
  }

  const target = ghostTarget( game, g );
  let best = choices[ 0 ];
  let bestDist = Infinity;
  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    let nx = Math.round( g.x ) + d.x;
    const ny = Math.round( g.y ) + d.y;
    if ( ny === TUNNEL_ROW ) {
      if ( nx < 0 ) nx += grid[ 0 ].length;
      else if ( nx >= grid[ 0 ].length ) nx -= grid[ 0 ].length;
    }
    let dist;
    // Mientras sale de la pen usa BFS para no quedarse atrapado; fuera, solo blinky usa BFS.
    if ( g.exiting || g.kind === 'blinky' ) {
      dist = bfsDistance( grid, { x: nx, y: ny }, target, 'ghost' );
      if ( dist === Infinity ) dist = manhattan( nx, ny, target.x, target.y );
    } else {
      dist = manhattan( nx, ny, target.x, target.y );
    }
    if ( dist < bestDist ) {
      bestDist = dist;
      best = dir;
    }
  }
  g.dir = best;
}

function moveGhost( game, g ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( g.releaseIn > 0 ) {
    g.releaseIn--;
    return;
  }

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );
    if ( g.exiting && g.x === GHOST_EXIT.x && g.y === GHOST_EXIT.y ) {
      g.exiting = false;
    }
    decideGhost( game, g );
    if ( !canMove( grid, g.x, g.y, g.dir, 'ghost' ) ) return;
  }

  const speed = isFrightened( game, g ) ? FRIGHTENED_SPEED : g.speed;
  const d = DIRS[ g.dir ];
  g.x += d.x * speed;
  g.y += d.y * speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.powerTimer = 0;
  game.ghosts.forEach( ( g, i ) => {
    const start = GHOST_STARTS[ i ];
    g.x = start.x;
    g.y = start.y;
    g.dir = 'up';
    g.exiting = true;
    g.releaseIn = i * GHOST_RELEASE_DELAY;
  } );
}

function isFrightened( game, g ) {
  return game.powerTimer > 0 && !g.exiting && g.releaseIn === 0;
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function update( game ) {
  movePacman( game );
  game.ghosts.forEach( ( g ) => moveGhost( game, g ) );

  for ( let i = 0; i < game.ghosts.length; i++ ) {
    const g = game.ghosts[ i ];
    if ( !collides( game.pacman, g ) ) continue;

    if ( isFrightened( game, g ) ) {
      // Comer fantasma asustado: puntos + respawn en la pen (sale inmediato).
      game.score += GHOST_EAT_SCORE;
      const start = GHOST_STARTS[ i ];
      g.x = start.x;
      g.y = start.y;
      g.dir = 'up';
      g.exiting = true;
      g.releaseIn = 0;
      continue;
    }

    // Fantasma no vulnerable: pierde vida y resetea posiciones.
    game.lives--;
    if ( game.lives <= 0 ) {
      game.state = 'lost';
      return;
    }
    resetPositions( game );
    break;
  }

  if ( game.powerTimer > 0 ) game.powerTimer--;

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
