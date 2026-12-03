const RAW = `A00|Hungarian / Sokolov Opening|g4
A00|Polish (Sokolsky) Opening|b4
A01|Nimzowitsch-Larsen Attack|b3
A04|Reti Opening|Nf3
A10|English Opening|c4
A20|English: Reversed Sicilian|c4 e5
A40|Queen's Pawn Game|d4
A45|Indian Defence|d4 Nf6
A46|Torre / Queen's Pawn Game|d4 Nf6 Nf3
A80|Dutch Defence|d4 f5
B00|King's Pawn Game|e4
B01|Scandinavian Defence|e4 d5
B02|Alekhine's Defence|e4 Nf6
B06|Modern Defence|e4 g6
B07|Pirc Defence|e4 d6 d4 Nf6
B10|Caro-Kann Defence|e4 c6
B12|Caro-Kann: Advance Variation|e4 c6 d4 d5 e5
B20|Sicilian Defence|e4 c5
B21|Sicilian: Grand Prix / Smith-Morra|e4 c5 d4
B27|Sicilian: Open|e4 c5 Nf3
B30|Sicilian: Old Sicilian|e4 c5 Nf3 Nc6
B40|Sicilian: Kan / Taimanov|e4 c5 Nf3 e6
B50|Sicilian: Modern Lines|e4 c5 Nf3 d6
B90|Sicilian: Najdorf|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6
C00|French Defence|e4 e6
C02|French: Advance Variation|e4 e6 d4 d5 e5
C10|French: Paulsen / Classical|e4 e6 d4 d5 Nc3
C20|King's Pawn Game|e4 e5
C23|Bishop's Opening|e4 e5 Bc4
C25|Vienna Game|e4 e5 Nc3
C30|King's Gambit|e4 e5 f4
C40|King's Knight Opening|e4 e5 Nf3
C41|Philidor Defence|e4 e5 Nf3 d6
C42|Petrov's Defence|e4 e5 Nf3 Nf6
C44|Scotch Game|e4 e5 Nf3 Nc6 d4
C45|Scotch Game: Main Line|e4 e5 Nf3 Nc6 d4 exd4 Nxd4
C46|Three Knights Game|e4 e5 Nf3 Nc6 Nc3
C50|Italian Game|e4 e5 Nf3 Nc6 Bc4
C51|Evans Gambit|e4 e5 Nf3 Nc6 Bc4 Bc5 b4
C53|Giuoco Piano|e4 e5 Nf3 Nc6 Bc4 Bc5 c3
C55|Two Knights Defence|e4 e5 Nf3 Nc6 Bc4 Nf6
C60|Ruy Lopez|e4 e5 Nf3 Nc6 Bb5
C65|Ruy Lopez: Berlin Defence|e4 e5 Nf3 Nc6 Bb5 Nf6
C68|Ruy Lopez: Exchange Variation|e4 e5 Nf3 Nc6 Bb5 a6 Bxc6
C78|Ruy Lopez: Morphy Defence|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O
D00|Queen's Pawn Game|d4 d5
D02|London System|d4 d5 Nf3 Nf6 Bf4
D06|Queen's Gambit|d4 d5 c4
D07|Chigorin Defence|d4 d5 c4 Nc6
D10|Slav Defence|d4 d5 c4 c6
D20|Queen's Gambit Accepted|d4 d5 c4 dxc4
D30|Queen's Gambit Declined|d4 d5 c4 e6
D35|QGD: Exchange Variation|d4 d5 c4 e6 Nc3 Nf6 cxd5
D70|Neo-Grunfeld Defence|d4 Nf6 c4 g6 f3 d5
D80|Grunfeld Defence|d4 Nf6 c4 g6 Nc3 d5
E00|Catalan Opening|d4 Nf6 c4 e6 g3
E10|Queen's Pawn: Indian Systems|d4 Nf6 c4 e6
E12|Queen's Indian Defence|d4 Nf6 c4 e6 Nf3 b6
E20|Nimzo-Indian Defence|d4 Nf6 c4 e6 Nc3 Bb4
E60|King's Indian Defence|d4 Nf6 c4 g6
E70|King's Indian: Classical|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6`;
const LIST = RAW.split('\n').map((l) => { const [eco, name, mv] = l.split('|'); return { eco, name, moves: mv.split(' ') }; }).sort((a, b) => b.moves.length - a.moves.length);
export function findOpening(sans) {
  const clean = sans.map((s) => s.replace(/[+#]/g, ''));
  for (const o of LIST) if (o.moves.length <= clean.length && o.moves.every((m, i) => m === clean[i])) return o;
  return null;
}
