// The one place for every score and penalty number of the game. Change a number here and the game follows:
// results.js (a game against a rival), room-game.js (a room with friends) and bonus.js read it, and hold no scoring numbers of their own.
// Penalties are negative numbers. Loaded before bonus.js, results.js and room-game.js.
(() => {
  const config = {
    // points of a correct answer by rarity: [unused, common, regular, rare]
    tiers: [0, 10, 15, 20],
    // a word that is not in the list but the judge approved counts as this rarity (2 = regular, 15 points)
    approvedTier: 2,
    // both sides wrote the same word
    same: 5,
    // a spelling mistake (the word was understood, but written wrong): points off the listed word's points, never below typoFloor.
    // Used for a letter that sounds alike (automatic) and for a slip the player confirmed ("התכוונת ל...?").
    typo: -5,
    typoFloor: 5,
    // a hint: points off for every letter it opened; when it did not help, the row costs this much
    hint: { perLetter: 3, fail: -10 },
    // the speed bonus of the player: the first matching row wins, 'upTo' is the second of the round
    speed: [{ upTo: 20, points: 3 }, { upTo: 40, points: 2 }, { upTo: 60, points: 1 }],
    // a word that does not exist, when the judge said so in so many words
    gibberish: -10,
    // a bonus question that was taken and failed: no answer, or the game's own rule was broken (letter, count)
    bonusMiss: -10,
    // a bonus answer the judge rejected, or could not judge: no penalty
    bonusRejected: 0,
    bonusExtraWord: 1, // a bonus of a category kind takes many words: each valid word after the best one is worth this
    bonusExtraCap: 5, // ... and at most this many extra words count
    // the two bonuses with a word list ("מתחילה ונגמרת באות" and "דאבל"): every right word is worth the same, whatever its rarity;
    // a right word with a spelling mistake is worth less (the results say "נכון")
    bonusWord: 15,
    bonusSpelling: 10,
    // a bonus of the other kinds (feeling, brand) that is right is worth its rarity, see tiers
    // the player who stops the round first (presses "סיימתי" before the rival did and before the clock ran out) gets this
    // for every valid field; no bonus when the time ends by itself. Not for the bonus question, and not for a rival.
    stopBonus: 1,

    // empty field and wrong category (also a real word of the right category that starts with another letter) cost the same.
    // By rival: the card id (rivals.js). A rival with no line here uses 'default'.
    penalties: {
      liam: { empty: -2, wrong: -2 },
      uzi: { empty: -3, wrong: -3 },
      default: { empty: -5, wrong: -5 },
    },

    // a room with friends: the full penalties, no softening
    room: {
      empty: -5, wrong: -5, gibberish: -10,
      alone: 5, // the only valid answer in a row
      fastest: 3, // the fastest valid answer in a row
      stopClean: 10, // the first "סטופ!" with every row valid
      stopWrong: -5, // the first "סטופ!" with a wrong or empty row
    },
  };
  // the points of a word that was written with a spelling mistake: the listed word's points less 5, never less than 5
  config.spell = (points) => Math.max(config.typoFloor, points + config.typo);
  if (typeof window !== 'undefined') window.SCORING_CONFIG = config;
  if (typeof module !== 'undefined') module.exports = config;
})();
