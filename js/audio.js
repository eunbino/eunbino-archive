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
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      uiCtx = new AC();
      uiGain = uiCtx.createGain();
      uiGain.gain.value = 0.55;
      uiGain.connect(uiCtx.destination);
    } catch (e) { uiCtx = null; }
  }

  function blip(freqA, freqB, dur, gain, type, delay) {
    if (!uiSound) return;
    /* iOS Safari can throw from a locked / interrupted AudioContext — a sound
       must never abort the tap handler that called it */
    try {
      ensureUi();
      if (!uiCtx) return;
      if (uiCtx.state === "suspended") { const pr = uiCtx.resume(); if (pr && pr.catch) pr.catch(function () {}); }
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
    } catch (e) {}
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
    try {
      if (uiSound) { ensureUi(); if (uiCtx && uiCtx.state === "suspended") { const pr = uiCtx.resume(); if (pr && pr.catch) pr.catch(function () {}); } chime("tick"); }
    } catch (e) {}
    if (typeof api.onUiSound === "function") api.onUiSound(uiSound);
  }

  /* ── BSOD_TETRIS.EXE — short 8-bit square blips (same sound toggle) ── */
  function game(kind) {
    if (!uiSound) return;
    switch (kind) {
      case "move":   blip(440, 440, 0.03, 0.045, "square", 0); break;
      case "rotate": blip(660, 660, 0.04, 0.05, "square", 0); break;
      case "drop":   blip(220, 110, 0.07, 0.06, "square", 0); break;
      case "lock":   blip(150, 120, 0.05, 0.05, "square", 0); break;
      case "clear":  blip(880, 1320, 0.09, 0.06, "square", 0); blip(1320, 1760, 0.11, 0.055, "square", 0.08); break;
      case "tetris": blip(880, 1760, 0.12, 0.07, "square", 0); blip(1320, 2640, 0.16, 0.06, "square", 0.1); break;
      case "over":   blip(440, 110, 0.5, 0.08, "sawtooth", 0); blip(220, 55, 0.7, 0.06, "square", 0.25); break;
      case "start":  blip(523, 1046, 0.08, 0.05, "square", 0); blip(784, 1046, 0.1, 0.05, "square", 0.09); break;
      /* GYEOLHAP.EXE · CIPHER.EXE — same 8-bit square voice */
      case "key":    blip(880, 880, 0.025, 0.038, "square", 0); break;
      case "err":    blip(196, 130, 0.09, 0.06, "square", 0); blip(130, 98, 0.1, 0.05, "square", 0.075); break;
      case "hap":    blip(523, 523, 0.05, 0.05, "square", 0); blip(784, 784, 0.05, 0.05, "square", 0.05); blip(1046, 1046, 0.08, 0.055, "square", 0.1); blip(1318, 1568, 0.12, 0.05, "square", 0.17); break;
      case "gyeol":  blip(523, 523, 0.06, 0.055, "square", 0); blip(659, 659, 0.06, 0.055, "square", 0.07); blip(784, 784, 0.06, 0.055, "square", 0.14); blip(1046, 1046, 0.09, 0.06, "square", 0.21); blip(1318, 1318, 0.18, 0.055, "square", 0.3); break;
      case "hint":   blip(1175, 880, 0.07, 0.045, "triangle", 0); blip(880, 1175, 0.08, 0.04, "triangle", 0.08); break;
      case "ok":     blip(660, 880, 0.05, 0.045, "square", 0); break;
      case "miss":   blip(294, 220, 0.1, 0.05, "square", 0); break;
      case "grant":  blip(660, 660, 0.07, 0.05, "square", 0); blip(880, 880, 0.07, 0.05, "square", 0.08); blip(1320, 1320, 0.14, 0.055, "square", 0.16); blip(1760, 1760, 0.16, 0.05, "square", 0.26); break;
      case "deny":   blip(330, 220, 0.12, 0.06, "sawtooth", 0); blip(220, 110, 0.22, 0.06, "sawtooth", 0.12); break;
      default: break;
    }
  }

  /* ── Export ────────────────────────────────────────────────── */
  api.chime = chime;
  api.game = game;
  api.setUiSound = setUiSound;
  api.state = function () { return { playing: false, uiSound: uiSound }; };

  window.ArchiveAudio = api;
})();
