export const BOARDS = {
  wood: { name: 'Wood', l: '#ecd9b8', d: '#a67c52' },
  walnut: { name: 'Walnut', l: '#d9b98c', d: '#6b4630' },
  slate: { name: 'Slate', l: '#c9d3de', d: '#6b7f96' },
  marble: { name: 'Marble', l: '#ebe9e4', d: '#8f9097' },
  ice: { name: 'Ice blue', l: '#e1eefa', d: '#6f9fcf' },
  neon: { name: 'Purple neon', l: '#8a6fe0', d: '#3a2678' },
  coral: { name: 'Coral', l: '#ffe6d9', d: '#e9826a' },
  tournament: { name: 'Tournament green', l: '#ecefd9', d: '#3f7d58' },
  green: { name: 'Lawn', l: '#eeeed2', d: '#6f9a52' },
};
export const SETS = {
  cburnett: { name: 'Classic', credit: 'cburnett (Colin M.L. Burnett), GPLv2+' },
  merida: { name: 'Merida', credit: 'Merida (Armando Hernandez Marroquin), GPLv2+' },
  chessnut: { name: 'Chessnut', credit: 'Chessnut (Alexis Luengas), Apache 2.0' },
  rhosgfx: { name: 'Rhos', credit: 'RhosGFX, CC0 1.0' },
};
let board = localStorage.getItem('board'), set = localStorage.getItem('pieceset');
if (!BOARDS[board]) board = 'wood';
if (!SETS[set]) set = 'cburnett';
export const cur = () => ({ board, set });
export function applyBoard(b) {
  if (b) { board = b; localStorage.setItem('board', b); }
  document.body.style.setProperty('--light', BOARDS[board].l); document.body.style.setProperty('--dark', BOARDS[board].d);
  document.body.dataset.board = board;
}
export function setPieces(s) { set = s; localStorage.setItem('pieceset', s); document.body.dataset.pieces = s; }
export const pieceUrl = (c, t) => `./pieces/${set}/${c}${t.toUpperCase()}.svg`;
document.body.dataset.pieces = set;
applyBoard();
