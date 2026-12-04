// Emberlight Survey — audio.js
// All sound is synthesized with the Web Audio API — no audio files, no
// network. A low engine hum while thrusting, a rising ping while scanning,
// a two-note chime when a discovery lands, a soft thud on docking and a
// warning pulse when fuel runs low. Silent until the player first presses
// a key or clicks, as browsers require.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;
  let alarmTimer = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // The engine hum is a sawtooth through a low-pass filter, kept alive
      // for the whole session and faded in and out by thrust.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 52;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setThrust(on) {
      if (!ctx || muted) return;
      const target = on ? 0.16 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      if (engineOsc) engineOsc.frequency.setTargetAtTime(on ? 74 : 52, ctx.currentTime, 0.1);
    },
    scanPing() { tone(880, 0.5, 'sine', 0.22, 0, 1560); },
    discovery() {
      tone(523.25, 0.35, 'triangle', 0.28);
      tone(783.99, 0.55, 'triangle', 0.26, 0.12);
      tone(1046.5, 0.7, 'sine', 0.16, 0.24);
    },
    dock() { tone(98, 0.3, 'sine', 0.3); tone(65, 0.4, 'sine', 0.22, 0.08); },
    waypoint() { tone(660, 0.15, 'sine', 0.14); },
    alarm(dt) {
      if (!ctx || muted) return;
      alarmTimer -= dt;
      if (alarmTimer <= 0) {
        alarmTimer = 0.9;
        tone(440, 0.18, 'square', 0.07);
        tone(415, 0.18, 'square', 0.07, 0.2);
      }
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      if (engineGain && muted) engineGain.gain.value = 0;
      return muted;
    },
    get muted() { return muted; },
  };
}
