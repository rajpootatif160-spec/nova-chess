export const NAME = 'Nova';
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const L = {
  hello: ["Hi, I'm Nova. Let's play some chess! ♟️", "Ready when you are. Good luck!", "New game, fresh board. Show me what you've got."],
  playerCapture: ["Hey, that was my piece!", "Ouch. You took that one cleanly.", "Fair trade? We'll see.", "Noted. I'll collect that debt later."],
  playerCheck: ["Check! Careful, you're getting spicy.", "You've got my king's attention.", "Hm, I have to deal with that."],
  aiCapture: ["Thanks for the piece!", "Mine now. 😉", "Captured. Nothing personal.", "Free material is the best kind."],
  aiCheck: ["Check!", "Your king looks a bit nervous.", "Check. Mind that king."],
  castle: ["Tucking my king away safely.", "Castled. Cozy."],
  promo: ["A new queen is born! 👑", "Promoted. That pawn made it!"],
  blunder: ["Are you sure about that one? 👀", "Interesting... I think that was a mistake.", "I'll gladly take that gift."],
  great: ["Wow, strong move. I did not see that.", "Nicely played!", "Okay, now I'm worried."],
  idle: ["Hmm, let me think...", "Your move.", "Solid position.", "I like where this is going.", "Quiet moves are the deadliest.", "Let's see how you handle this."],
  undo: ["Taking it back? I won't tell anyone.", "Rewinding the tape..."],
  win: ["Checkmate! Good game, want a rematch?", "That's mate. GG!"],
  lose: ["Checkmate... you got me. Well played! 🏆", "I lost! Brilliant game."],
  draw: ["A draw. Fair result.", "Honours even. Rematch?"],
  resign: ["Resigning? Good game anyway.", "You resigned. Want to go again?"],
  oppResign: ["I resign. You win this one!"],
};
export const say = (k) => pick(L[k] || L.idle);
export const chance = (p) => Math.random() < p;
