/* ══════════════════════════════════════════════════════════════════
   eunbino.archive — audio.js
   UI chimes only. Every sound is synthesized with the Web Audio API
   (a few sine blips) — no audio files are loaded or distributed.

   The CD 01 player streams its songs from official YouTube embeds
   (with an Apple Music / Spotify player as fallback), so this file
   no longer carries any music engine.
   ══════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  let uiCtx = null, uiGain = null, uiSound = false;

  const api = {
    onUiSound: null
  };

  /* ── UI chimes (small, separate context) ───────────────────── */
  function ensureUi() {
    if (uiCtx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    uiCtx = new AC();
    uiGain = uiCtx.createGain();
    uiGain.gain.value = 0.55;
    uiGain.connect(uiCtx.destination);
  }

  function blip(freqA, freqB, dur, gain, type, delay) {
    if (!uiSound) return;
    ensureUi();
    if (!uiCtx) return;
    if (uiCtx.state === "suspended") uiCtx.resume();
    const t = uiCtx.currentTime + (delay || 0);
    const o = uiCtx.createOscillator();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freqA, t);
    if (freqB && freqB !== freqA) o.frequency.exponentialRampToValueAtTime(freqB, t + dur * 0.9);
    const g = uiCtx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(uiGain);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function chime(kind) {
    if (!uiSound) return;
    switch (kind) {
      case "open":    blip(1318.5, 1318.5, 0.16, 0.07, "sine", 0); blip(1975.5, 1975.5, 0.22, 0.055, "sine", 0.055); break;
      case "close":   blip(987.8, 987.8, 0.12, 0.06, "sine", 0); blip(659.3, 659.3, 0.18, 0.05, "sine", 0.05); break;
      case "min":     blip(880, 330, 0.16, 0.06, "sine", 0); break;
      case "restore": blip(440, 990, 0.14, 0.06, "sine", 0); break;
      case "tick":    blip(1650, 1100, 0.035, 0.035, "triangle", 0); break;
      case "bubble":  blip(520, 1180, 0.11, 0.08, "sine", 0); blip(1560, 1320, 0.07, 0.05, "sine", 0.085); break;
      case "pop":     blip(760, 300, 0.09, 0.06, "sine", 0); break;
      default: break;
    }
  }

  function setUiSound(on) {
    uiSound = !!on;
    if (uiSound) { ensureUi(); if (uiCtx && uiCtx.state === "suspended") uiCtx.resume(); chime("tick"); }
    if (typeof api.onUiSound === "function") api.onUiSound(uiSound);
  }

  /* ── Export ────────────────────────────────────────────────── */
  api.chime = chime;
  api.setUiSound = setUiSound;
  api.state = function () { return { playing: false, uiSound: uiSound }; };

  window.ArchiveAudio = api;
})();
