export const LEVELS = {
  Easy: { skill: 0, go: 'go depth 1' },
  Medium: { skill: 6, go: 'go depth 5' },
  Hard: { skill: 14, go: 'go depth 10' },
  Master: { skill: 20, go: 'go movetime 1200' },
};
export class Engine {
  constructor() {
    this.w = new Worker('./engine/stockfish-19-lite-single.js');
    this.skip = 0; this.pending = null; this.cp = 0; this.mate = null;
    this.w.onmessage = (e) => this.line(String(e.data));
    this.send('uci'); this.send('isready');
  }
  send(s) { this.w.postMessage(s); }
  line(l) {
    if (l.startsWith('info') && l.includes(' score ')) {
      const m = l.match(/score (cp|mate) (-?\d+)/);
      if (m) { this.cp = m[1] === 'cp' ? +m[2] : (+m[2] > 0 ? 3000 : -3000); this.mate = m[1] === 'mate' ? +m[2] : null; }
    } else if (l.startsWith('bestmove')) {
      if (this.skip > 0) { this.skip--; return; }
      const mv = l.split(' ')[1]; const p = this.pending; this.pending = null;
      if (p) p({ move: mv, cp: this.cp, mate: this.mate });
    }
  }
  abort() { if (this.pending) { this.pending = null; this.skip++; this.send('stop'); } }
  best(fen, level) {
    this.abort(); const L = level === 'Analysis' ? { skill: 20, go: 'go depth 10' } : (LEVELS[level] || LEVELS.Medium); this.cp = 0; this.mate = null;
    return new Promise((res) => {
      this.pending = res;
      this.send(`setoption name Skill Level value ${L.skill}`);
      this.send(`position fen ${fen}`); this.send(L.go);
    });
  }
  analyse(fen) { return this.best(fen, 'Analysis'); }
  newGame() { this.abort(); this.send('ucinewgame'); }
}
