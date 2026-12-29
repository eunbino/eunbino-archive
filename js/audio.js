/* ══════════════════════════════════════════════════════════════════
   eunbino.archive — audio.js
   Pure Web Audio API. No audio files — every sound is synthesized:
     · CD 01 player   → 3 chill ambient loops (pad + glass arpeggio + bass)
     · UI chimes      → tiny Aqua clicks when the menu-bar sound is ON
   ══════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  /* ── Track definitions ───────────────────────────────────────
     Chords are MIDI note numbers. `bass` is the root note. */
  const TRACK_DEFS = {
    "silver-tide": {
      bpm: 72, barsPerChord: 2,
      chords: [
        { bass: 41, notes: [57, 60, 64, 67, 72] },   // Fmaj9
        { bass: 40, notes: [55, 59, 62, 66, 71] },   // Em9
        { bass: 38, notes: [53, 57, 60, 64, 69] },   // Dm9
        { bass: 36, notes: [52, 55, 59, 62, 67] }    // Cmaj7
      ],
      pad:  { wave: "sawtooth", cutoff: 1050, gain: 0.050, detune: 7, attack: 1.5, release: 1.8 },
      arp:  { wave: "triangle", pattern: [0, 2, 4, 3, 1, 4, 2, 3], gain: 0.085, decay: 0.95, octave: 12, swell: 0.35 },
      bass: { gain: 0.150, len: 2 },
      sparkle: 0.45, crackle: 0.0,
      delay: { time: 0.4167, mix: 0.26, feedback: 0.32 },
      reverb: 0.42
    },
    "midnight-aqua": {
      bpm: 66, barsPerChord: 2,
      chords: [
        { bass: 33, notes: [57, 60, 64, 67, 71] },   // Am9
        { bass: 29, notes: [53, 57, 60, 64, 67] },   // Fmaj9
        { bass: 36, notes: [55, 59, 62, 66, 72] },   // Cmaj9 / Em
        { bass: 28, notes: [52, 55, 59, 64, 67] }    // Em7(add11)
      ],
      pad:  { wave: "triangle", cutoff: 820, gain: 0.070, detune: 5, attack: 1.9, release: 2.2 },
      arp:  { wave: "sine", pattern: [0, 4, 2, 4, 1, 3, 4, 2], gain: 0.105, decay: 1.25, octave: 24, swell: 0 },
      bass: { gain: 0.140, len: 2 },
      sparkle: 0.75, crackle: 0.0,
      delay: { time: 0.545, mix: 0.34, feedback: 0.36 },
      reverb: 0.55
    },
    "chrome-sunset": {
      bpm: 80, barsPerChord: 2,
      chords: [
        { bass: 38, notes: [54, 57, 61, 64, 69] },   // Dmaj9
        { bass: 35, notes: [54, 57, 61, 64, 66] },   // Bm9
        { bass: 31, notes: [54, 59, 62, 66, 71] },   // Gmaj7
        { bass: 33, notes: [52, 57, 59, 62, 64] }    // A7sus4
      ],
      pad:  { wave: "sawtooth", cutoff: 760, gain: 0.045, detune: 9, attack: 1.1, release: 1.4 },
      arp:  { wave: "triangle", pattern: [0, 2, 1, 3, 2, 4, 3, 1], gain: 0.085, decay: 0.55, octave: 12, swell: 0.2 },
      bass: { gain: 0.140, len: 1 },
      sparkle: 0.30, crackle: 1.0,
      delay: { time: 0.375, mix: 0.24, feedback: 0.28 },
      reverb: 0.36
    }
  };

  const ORDER = ["silver-tide", "midnight-aqua", "chrome-sunset"];

  /* ── State ─────────────────────────────────────────────────── */
  let ctx = null, master = null, analyser = null, musicSum = null;
  let convolver = null, revGain = null, delayNode = null, delayWet = null, delayFb = null;
  let trackGain = null, crackleSrc = null, crackleGain = null;
  let freqData = null;

  let currentIndex = 0;
  let playing = false;
  let volume = 0.7;
  let steppedStarted = false;         // context + graph built
  let timer = null;
  let step = 0, nextTime = 0, startTime = 0, stepsTotal = 0, stepDur = 0, loopDur = 0;
  let current = null, currentId = ORDER[0];

  let uiCtx = null, uiGain = null, uiSound = false;

  const api = {
    onChange: null,                   /* called with ({playing, index, id}) */
    onUiSound: null
  };

  function notify() {
    if (typeof api.onChange === "function") {
      api.onChange({ playing: playing, index: currentIndex, id: currentId });
    }
  }

  function midiToHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* ── Build the audio graph once ────────────────────────────── */
  function ensureGraph() {
    if (steppedStarted) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = volume * 0.9;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 4;
    comp.attack.value = 0.008; comp.release.value = 0.22;

    analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.80;

    master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);

    musicSum = ctx.createGain();
    musicSum.gain.value = 1;
    musicSum.connect(master);

    /* convolution reverb from a generated impulse */
    convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(2.6, 2.4);
    revGain = ctx.createGain(); revGain.gain.value = 0.4;
    musicSum.connect(convolver); convolver.connect(revGain); revGain.connect(master);

    /* stereo-ish delay with feedback */
    delayNode = ctx.createDelay(1.5);
    delayWet = ctx.createGain(); delayWet.gain.value = 0.26;
    delayFb = ctx.createGain(); delayFb.gain.value = 0.32;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = "lowpass"; delayFilter.frequency.value = 2400;
    musicSum.connect(delayNode);
    delayNode.connect(delayFilter); delayFilter.connect(delayFb); delayFb.connect(delayNode);
    delayNode.connect(delayWet); delayWet.connect(master);

    steppedStarted = true;
  }

  function makeImpulse(seconds, decay) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (i < rate * 0.02 ? i / (rate * 0.02) : 1);
      }
    }
    return buf;
  }

  function makeCrackleBuffer() {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * 3.2);
    const buf = ctx.createBuffer(1, len, rate);
    const d = buf.getChannelData(0);
    /* faint hiss */
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.045;
    /* sparse vinyl pops */
    for (let p = 0; p < 46; p++) {
      const at = Math.floor(Math.random() * (len - 400));
      const amp = 0.25 + Math.random() * 0.55;
      const w = 4 + Math.floor(Math.random() * 18);
      for (let k = 0; k < w; k++) d[at + k] += (Math.random() * 2 - 1) * amp * (1 - k / w);
    }
    return buf;
  }

  /* ── Voice helpers (all routed into `dest`) ────────────────── */
  function playPad(chord, t, dur, def, dest) {
    const p = def.pad;
    const count = chord.notes.length;
    chord.notes.forEach(function (m) {
      [-p.detune, p.detune].forEach(function (dt) {
        const o = ctx.createOscillator();
        o.type = p.wave;
        o.frequency.value = midiToHz(m);
        o.detune.value = dt + (Math.random() * 4 - 2);
        const f = ctx.createBiquadFilter();
        f.type = "lowpass"; f.frequency.value = p.cutoff; f.Q.value = 0.5;
        const g = ctx.createGain();
        const peak = p.gain / (count * 1.5);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + p.attack);
        g.gain.setValueAtTime(peak, t + Math.max(p.attack + 0.1, dur - 0.3));
        g.gain.linearRampToValueAtTime(0.0001, t + dur + p.release);
        o.connect(f); f.connect(g); g.connect(dest);
        o.start(t); o.stop(t + dur + p.release + 0.1);
      });
    });
  }

  function playBass(midi, t, dur, gain, dest) {
    const o = ctx.createOscillator();
    o.type = "sine"; o.frequency.value = midiToHz(midi);
    const o2 = ctx.createOscillator();
    o2.type = "triangle"; o2.frequency.value = midiToHz(midi); o2.detune.value = 4;
    const g = ctx.createGain(); const g2 = ctx.createGain(); g2.gain.value = 0.28;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.09);
    g.gain.setValueAtTime(gain, t + dur - 0.25);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.35);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.4);
    o2.start(t); o2.stop(t + dur + 0.4);
  }

  function playPluck(midi, t, def, dest, pan) {
    const a = def.arp;
    const o = ctx.createOscillator();
    o.type = a.wave; o.frequency.value = midiToHz(midi);
    const o2 = ctx.createOscillator();
    o2.type = "sine"; o2.frequency.value = midiToHz(midi) * 2.002;
    const g2 = ctx.createGain(); g2.gain.value = 0.16;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 3200; f.Q.value = 0.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(a.gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a.decay);
    let out = g;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner(); p.pan.value = pan;
      g.connect(p); out = p;
    }
    o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g);
    out.connect(dest);
    o.start(t); o2.start(t); o.stop(t + a.decay + 0.05); o2.stop(t + a.decay + 0.05);
  }

  function playSparkle(midi, t, dest) {
    const o = ctx.createOscillator();
    o.type = "sine"; o.frequency.value = midiToHz(midi);
    const o2 = ctx.createOscillator();
    o2.type = "sine"; o2.frequency.value = midiToHz(midi) * 2.0;
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.036, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
    o.connect(g); o2.connect(g2); g2.connect(g);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.4 - 0.7;
      g.connect(p); p.connect(dest);
    } else { g.connect(dest); }
    o.start(t); o2.start(t); o.stop(t + 2.2); o2.stop(t + 2.2);
  }

  function startCrackle(def, dest) {
    if (!def.crackle) return;
    crackleSrc = ctx.createBufferSource();
    crackleSrc.buffer = makeCrackleBuffer();
    crackleSrc.loop = true;
    crackleGain = ctx.createGain();
    crackleGain.gain.value = 0.5 * def.crackle * 0.32;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 900;
    crackleSrc.connect(hp); hp.connect(crackleGain); crackleGain.connect(dest);
    crackleSrc.start();
  }

  /* ── Sequencer ─────────────────────────────────────────────── */
  function scheduleStep(s, t) {
    const def = current;
    const stepsPerChord = def.barsPerChord * 8;       /* eighth-note steps */
    const chordIdx = Math.floor(s / stepsPerChord) % def.chords.length;
    const chord = def.chords[chordIdx];
    const local = s % stepsPerChord;
    const chordDur = stepsPerChord * stepDur;

    if (local === 0) {
      playPad(chord, t, chordDur, def, trackGain);
      const bLen = def.bass.len * 4 * (60 / def.bpm);  /* beats → seconds */
      playBass(chord.bass, t, bLen, def.bass.gain, trackGain);
    } else if (def.bass.len === 1 && local % 8 === 4) {
      playBass(chord.bass, t, 4 * (60 / def.bpm), def.bass.gain * 0.7, trackGain);
    }

    /* glass arpeggio on every eighth note */
    const pat = def.arp.pattern;
    const note = chord.notes[pat[s % pat.length] % chord.notes.length] + def.arp.octave;
    const pan = (s % 2 === 0 ? -1 : 1) * 0.32 + (def.arp.swell || 0) * Math.sin(s * 0.55) * 0.2;
    playPluck(note, t + (Math.random() * 0.012 - 0.006), def, trackGain, Math.max(-1, Math.min(1, pan)));

    /* occasional high sparkle */
    if (local % 8 === 4 && Math.random() < def.sparkle) {
      const hi = chord.notes[1 + Math.floor(Math.random() * (chord.notes.length - 1))] + 24;
      playSparkle(hi, t + 0.03, trackGain);
    }
  }

  function schedulerLoop() {
    while (nextTime < ctx.currentTime + 0.32) {
      scheduleStep(step, nextTime);
      step = (step + 1) % stepsTotal;
      nextTime += stepDur;
    }
  }

  function beginTrack(index) {
    ensureGraph();
    if (!ctx) return;
    currentIndex = (index + ORDER.length) % ORDER.length;
    currentId = ORDER[currentIndex];
    current = TRACK_DEFS[currentId];

    /* fade out + detach the previous track bus */
    if (trackGain) {
      const old = trackGain, oldCrackle = crackleSrc;
      const now = ctx.currentTime;
      try { old.gain.cancelScheduledValues(now); old.gain.setValueAtTime(old.gain.value, now); old.gain.linearRampToValueAtTime(0.0001, now + 0.15); } catch (e) {}
      setTimeout(function () { try { old.disconnect(); } catch (e) {} }, 220);
      if (oldCrackle) { try { oldCrackle.stop(now + 0.18); } catch (e) {} }
      crackleSrc = null;
    }

    /* per-track trim so all three loops sit at a similar level */
    trackGain = ctx.createGain();
    const trim = currentId === "midnight-aqua" ? 0.92 : 1.0;
    trackGain.gain.value = trim;
    trackGain.connect(musicSum);

    /* reverb / delay sends */
    revGain.gain.setTargetAtTime(current.reverb, ctx.currentTime, 0.1);
    delayNode.delayTime.setTargetAtTime(current.delay.time, ctx.currentTime, 0.1);
    delayWet.gain.setTargetAtTime(current.delay.mix, ctx.currentTime, 0.1);
    delayFb.gain.setTargetAtTime(current.delay.feedback, ctx.currentTime, 0.1);

    /* timing */
    stepsTotal = current.chords.length * current.barsPerChord * 8;
    stepDur = (60 / current.bpm) / 2;               /* eighth note */
    loopDur = stepsTotal * stepDur;
    step = 0;
    startTime = ctx.currentTime + 0.12;
    nextTime = startTime;

    if (current.crackle) startCrackle(current, trackGain);

    if (timer) clearInterval(timer);
    schedulerLoop();
    timer = setInterval(schedulerLoop, 55);
  }

  /* ── Public transport controls ─────────────────────────────── */
  function play(index) {
    ensureGraph();
    if (!ctx) return;
    if (typeof index === "number" && index !== currentIndex) {
      beginTrack(index);
    } else if (!trackGain || !playing) {
      if (!trackGain) beginTrack(currentIndex);
      /* resume from where we paused (AudioContext clock was frozen) */
      if (ctx.state === "suspended") ctx.resume();
      if (!timer) { schedulerLoop(); timer = setInterval(schedulerLoop, 55); }
    }
    playing = true;
    notify();
  }

  function pause() {
    if (!ctx) { playing = false; return; }
    playing = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (ctx.state === "running") ctx.suspend();
    notify();
  }

  function toggle() { playing ? pause() : play(); }

  function selectTrack(i) {
    const idx = (i + ORDER.length) % ORDER.length;
    if (playing) {
      beginTrack(idx);
      notify();
    } else {
      currentIndex = idx; currentId = ORDER[idx]; current = TRACK_DEFS[currentId];
      /* reset so play() starts this track fresh */
      if (trackGain) { try { trackGain.disconnect(); } catch (e) {} trackGain = null; }
      if (ctx) { startTime = ctx.currentTime; }
      notify();
    }
  }

  function next() { selectTrack(currentIndex + 1); }
  function prev() { selectTrack(currentIndex - 1); }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (master && ctx) master.gain.setTargetAtTime(volume * 0.9, ctx.currentTime, 0.03);
  }

  function getProgress() {
    const def = TRACK_DEFS[ORDER[currentIndex]];
    const total = def.chords.length * def.barsPerChord * 8 * ((60 / def.bpm) / 2);
    if (!ctx || !playing) {
      return { elapsed: lastElapsed(), duration: total, playing: playing };
    }
    let e = ctx.currentTime - startTime;
    if (e < 0) e = 0;
    lastE = e % total;
    return { elapsed: lastE, duration: total, playing: playing };
  }
  let lastE = 0;
  function lastElapsed() { return playing ? lastE : 0; }

  function getBars(n) {
    if (!analyser) return null;
    if (!freqData) freqData = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(freqData);
    const bins = freqData.length;
    const out = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const f0 = Math.pow(i / n, 1.5) * bins * 0.80;
      const f1 = Math.max(f0 + 1, Math.pow((i + 1) / n, 1.5) * bins * 0.80);
      let sum = 0, cnt = 0;
      for (let k = Math.floor(f0); k < Math.min(bins, Math.ceil(f1)); k++) { sum += freqData[k]; cnt++; }
      out[i] = cnt ? Math.min(1, (sum / cnt) / 215) : 0;
    }
    return out;
  }

  function getTrackDef(id) { return TRACK_DEFS[id]; }
  function trackDuration(id) {
    const d = TRACK_DEFS[id];
    return d.chords.length * d.barsPerChord * 8 * ((60 / d.bpm) / 2);
  }

  /* ── UI chimes (separate tiny context so pause never mutes them) ── */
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
  api.play = play;
  api.pause = pause;
  api.toggle = toggle;
  api.next = next;
  api.prev = prev;
  api.selectTrack = selectTrack;
  api.setVolume = setVolume;
  api.getProgress = getProgress;
  api.getBars = getBars;
  api.getTrackDef = getTrackDef;
  api.trackDuration = trackDuration;
  api.chime = chime;
  api.setUiSound = setUiSound;
  api.order = ORDER;
  api.state = function () { return { playing: playing, index: currentIndex, id: ORDER[currentIndex], uiSound: uiSound }; };

  window.ArchiveAudio = api;
})();
