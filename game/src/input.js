// Mouse and keyboard input, translated from page pixels into the game's 1280x720 space.
import { BOARD, VIEW } from './config.js';

export function attachInput(canvas, handlers) {
  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      px: (event.clientX - rect.left) * (VIEW.w / rect.width),
      py: (event.clientY - rect.top) * (VIEW.h / rect.height),
    };
  };
  canvas.addEventListener('mousemove', (event) => handlers.onMove(toGame(event)));
  canvas.addEventListener('click', (event) => handlers.onClick(toGame(event)));
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    handlers.onKey(event.code);
  });
}

export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD.ox) / BOARD.tile);
  const y = Math.floor((py - BOARD.oy) / BOARD.tile);
  if (x < 0 || y < 0 || x >= BOARD.cols || y >= BOARD.rows) return null;
  return { x, y };
}
