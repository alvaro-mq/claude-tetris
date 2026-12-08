'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

// Cada skin define su paleta (índice = tipo de pieza) y cómo pintar un bloque.
// boardBg y gridColor son opcionales: sin ellos mandan las variables CSS del tema.
const SKINS = {
  retro: {
    colors: [
      null,
      '#4dd0e1', // I - cyan
      '#ffd54f', // O - yellow
      '#ba68c8', // T - purple
      '#81c784', // S - green
      '#e57373', // Z - red
      '#7986cb', // J - indigo
      '#ffb74d', // L - orange
    ],
    drawBlock(context, px, py, size, color, alpha) {
      context.globalAlpha = alpha;
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, size - 2, size - 2);
      // highlight
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.fillRect(px + 1, py + 1, size - 2, 4);
      context.globalAlpha = 1;
    },
  },
  neon: {
    colors: [null, '#00f0ff', '#fff000', '#d000ff', '#00ff66', '#ff1744', '#2979ff', '#ff9100'],
    boardBg: '#000000',
    gridColor: '#12121c',
    drawBlock(context, px, py, size, color, alpha) {
      const sprite = neonSprite(size, color);
      const pad = (sprite.width - size) / 2;
      context.globalAlpha = alpha;
      context.drawImage(sprite, px - pad, py - pad);
      context.globalAlpha = 1;
    },
  },
  pastel: {
    colors: [null, '#a8e0eb', '#fbe7a1', '#d7b9ea', '#b9e4b4', '#f5b3b3', '#b3c1f0', '#fbcfa3'],
    drawBlock(context, px, py, size, color, alpha) {
      // la pieza fantasma necesita más opacidad para distinguirse con colores suaves
      context.globalAlpha = alpha < 1 ? alpha * 1.75 : 1;
      context.fillStyle = color;
      roundedRectPath(context, px + 1.5, py + 1.5, size - 3, size - 3, size * 0.28);
      context.fill();
      context.strokeStyle = 'rgba(70,50,100,0.28)';
      context.lineWidth = 1;
      context.stroke();
      context.fillStyle = 'rgba(255,255,255,0.45)';
      roundedRectPath(context, px + 5, py + 4, size - 10, size * 0.22, size * 0.11);
      context.fill();
      context.globalAlpha = 1;
    },
  },
  pixel: {
    colors: [null, '#29b6d8', '#e8b818', '#9c4dcc', '#4caf50', '#d84343', '#4a5fc1', '#ef7d1a'],
    drawBlock(context, px, py, size, color, alpha) {
      const u = Math.floor(size / 7); // lado de un "píxel"
      const x = px + 1, y = py + 1, side = size - 2;
      context.globalAlpha = alpha;
      context.fillStyle = color;
      context.fillRect(x, y, side, side);
      // bordes de luz (arriba, izquierda) y sombra (abajo, derecha)
      context.fillStyle = 'rgba(255,255,255,0.45)';
      context.fillRect(x, y, side, u);
      context.fillRect(x, y + u, u, side - u);
      context.fillStyle = 'rgba(0,0,0,0.35)';
      context.fillRect(x + u, y + side - u, side - u, u);
      context.fillRect(x + side - u, y + u, u, side - 2 * u);
      // textura interior
      const dot = (col, row) => context.fillRect(x + u + col * u, y + u + row * u, u, u);
      context.fillStyle = 'rgba(255,255,255,0.35)';
      dot(0, 0); dot(1, 0); dot(0, 1); dot(3, 2);
      context.fillStyle = 'rgba(0,0,0,0.2)';
      dot(2, 1); dot(1, 3); dot(3, 4); dot(4, 3); dot(4, 4);
      context.globalAlpha = 1;
    },
  },
};

const SKIN_KEY = 'tetris-skin';
let skin = SKINS.retro;
let COLORS = skin.colors;

// shadowBlur es caro para repetirlo en cada bloque y frame: se pinta una vez por color
const neonCache = new Map();

function neonSprite(size, color) {
  const key = `${size}:${color}`;
  let sprite = neonCache.get(key);
  if (sprite) return sprite;
  const pad = 12;
  sprite = document.createElement('canvas');
  sprite.width = sprite.height = size + pad * 2;
  const g = sprite.getContext('2d');
  g.shadowColor = color;
  g.shadowBlur = 10;
  g.fillStyle = color;
  g.fillRect(pad + 2, pad + 2, size - 4, size - 4);
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(pad + 5, pad + 5, size - 10, size - 10);
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.lineWidth = 1;
  g.strokeRect(pad + 2.5, pad + 2.5, size - 5, size - 5);
  neonCache.set(key, sprite);
  return sprite;
}

// trazado manual: roundRect() no existe en navegadores antiguos
function roundedRectPath(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeBtn = document.getElementById('theme-toggle');
const skinSelect = document.getElementById('skin-select');

let gridColor = '#22222e';

function applyTheme(theme) {
  const light = theme === 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  themeBtn.setAttribute('aria-pressed', String(light));
  themeBtn.setAttribute('aria-label', light ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
  themeBtn.textContent = light ? '☾ Oscuro' : '☀ Claro';
  refreshCanvas();
}

function refreshCanvas() {
  gridColor = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() || gridColor;
  if (current && next) { draw(); drawNext(); }
}

function applySkin(name) {
  const id = Object.prototype.hasOwnProperty.call(SKINS, name) ? name : 'retro';
  skin = SKINS[id];
  COLORS = skin.colors;
  const root = document.documentElement;
  root.dataset.skin = id;
  skinSelect.value = id;
  // estilos en línea: pisan al tema claro/oscuro solo si la skin los define
  const overrides = { '--board-bg': skin.boardBg, '--grid': skin.gridColor };
  for (const [prop, value] of Object.entries(overrides)) {
    if (value) root.style.setProperty(prop, value);
    else root.style.removeProperty(prop);
  }
  refreshCanvas();
}

function loadSkin() {
  try {
    return localStorage.getItem(SKIN_KEY);
  } catch {
    return null;
  }
}

function saveSkin(name) {
  try {
    localStorage.setItem(SKIN_KEY, name);
  } catch {
    // sin almacenamiento la skin solo dura esta sesión
  }
}

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  skin.drawBlock(context, x * size, y * size, size, COLORS[colorIndex], alpha ?? 1);
}

function drawGrid() {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // en game over la pieza nueva no cabe: se pintaría encima de las fijadas
  if (gameOver) return;

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  draw();
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  // endGame() no puede cancelar el frame en curso: no programar otro
  if (gameOver) return;
  draw();
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyX', 'KeyP']);

document.addEventListener('keydown', e => {
  if (e.target === skinSelect) {
    // sin partida activa el selector se usa con teclado (salvo P, que sigue siendo pausa)
    if ((paused || gameOver) && e.code !== 'KeyP') return;
    // en juego las teclas son del juego: que no cambien la skin ni abran la lista
    if (GAME_KEYS.has(e.code)) {
      e.preventDefault();
      skinSelect.blur();
    }
  }
  if (e.target === themeBtn && e.code === 'Space') return;
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

themeBtn.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  themeBtn.blur();
});

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value);
  saveSkin(skinSelect.value);
  // en pausa o game over se mantiene el foco para recorrer las skins con teclado
  if (!paused && !gameOver) skinSelect.blur();
});

applyTheme('dark');
applySkin(loadSkin());

init();
