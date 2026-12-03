// Board colors are picked so both white and black pieces stay readable
// (dark squares are never near-black; light squares stay warm and clear).
export const BOARDS = {
  green: { name: 'Classic green', l: '#eeeed2', d: '#769656' },
  classic: { name: 'Classic brown', l: '#f0d9b5', d: '#b58863' },
  wood: { name: 'Wood', l: '#ecd9b8', d: '#b08a5b' },
  walnut: { name: 'Walnut', l: '#e8c9a0', d: '#8d5b3c' },
  tournament: { name: 'Tournament', l: '#e9edcf', d: '#5d8f62' },
  slate: { name: 'Slate', l: '#d7e0ea', d: '#73859c' },
  marble: { name: 'Marble', l: '#f2f0ea', d: '#8d8e96' },
  ice: { name: 'Ice blue', l: '#e8f3fc', d: '#6c9bcb' },
  neon: { name: 'Purple', l: '#ddd0fa', d: '#7a5cc8' },
  night: { name: 'Night', l: '#8b93a3', d: '#4a5160' },
};
export const SETS = {
  merida: { name: 'Merida', credit: 'Merida (Armando Hernandez Marroquin), GPLv2+' },
  cburnett: { name: 'Classic', credit: 'cburnett (Colin M.L. Burnett), GPLv2+' },
  chessnut: { name: 'Chessnut', credit: 'Chessnut (Alexis Luengas), Apache 2.0' },
};
let board = localStorage.getItem('board'), set = localStorage.getItem('pieceset');
if (!BOARDS[board]) board = 'green';
if (!SETS[set]) set = 'merida';
export const cur = () => ({ board, set });
export function applyBoard(b) {
  if (b) { board = b; localStorage.setItem('board', b); }
  document.body.style.setProperty('--light', BOARDS[board].l);
  document.body.style.setProperty('--dark', BOARDS[board].d);
  document.body.dataset.board = board;
}
export function setPieces(s) { set = s; localStorage.setItem('pieceset', s); document.body.dataset.pieces = s; }
export const pieceUrl = (c, t) => `./pieces/${set}/${c}${t.toUpperCase()}.svg`;
document.body.dataset.pieces = set;
applyBoard();
