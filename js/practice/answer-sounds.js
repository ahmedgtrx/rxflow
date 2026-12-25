// Answer sounds: the Duolingo chimes from Study Go, played once per answer.
//
// Two short clips, one for a right answer and one for a wrong one. They are
// loaded when the practice screen loads, so the first answer does not wait on
// the network. A new answer cuts the previous clip, so two questions answered
// quickly never overlap. The volume is lower in night mode: a right answer
// should not be loud in a dark room. Nothing plays on a restored answer, and a
// device on silent or a browser that blocks the play simply gets no sound.

(function () {
  const SOURCES = {
    correct: "assets/audio/mcq-correct.mp3",
    wrong: "assets/audio/mcq-wrong.mp3"
  };
  const VOLUME = { day: 0.55, night: 0.3 };
  const players = {};
  let playing = null;

  function isNight() {
    return document.documentElement.dataset.theme === "night";
  }

  function player(kind) {
    if (players[kind]) return players[kind];
    const audio = new Audio(SOURCES[kind]);
    audio.preload = "auto";
    audio.playsInline = true;
    // Start fetching and decoding now rather than on the first answer.
    if (typeof audio.load === "function") audio.load();
    players[kind] = audio;
    return audio;
  }

  function play(kind) {
    const audio = player(kind);
    try {
      if (playing && playing !== audio) {
        playing.pause();
        playing.currentTime = 0;
      }
      audio.pause();
      audio.currentTime = 0;
      audio.volume = isNight() ? VOLUME.night : VOLUME.day;
      playing = audio;
      const started = audio.play();
      // A refused play (silent switch, autoplay policy) is not an error worth
      // surfacing: the question still works without sound.
      if (started && typeof started.catch === "function") started.catch(() => {});
    } catch {
      /* Sound is optional. */
    }
  }

  // Preload both clips as soon as the practice screen is up.
  window.addEventListener("load", () => {
    player("correct");
    player("wrong");
  });

  window.rxflowAnswerSound = function (isCorrect) {
    play(isCorrect ? "correct" : "wrong");
  };
})();
