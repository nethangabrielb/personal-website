// A rising D add9 arpeggio. Each placement moves the signal across the sky.
const melody = [293.66, 440, 659.25, 739.99, 880];

export function starScore(turn: number, x: number) {
  const hz = melody[turn];
  if (!hz) return [];
  const pan = (x / 120 - 1) * .55;
  const voices = [
    { hz, pan, delay: 0, attack: .018, duration: 1.45, volume: .047, glide: .96 },
    { hz: hz * 2.003, pan, delay: .024, attack: .035, duration: .85, volume: .009, glide: 1.03 },
    { hz: hz / 2, pan: 0, delay: .04, attack: .12, duration: 2, volume: .021, glide: 1 },
    { hz: hz * 1.002, pan: -pan, delay: .23, attack: .08, duration: 1.8, volume: .012, glide: 1 },
  ];
  if (turn === melody.length - 1) {
    // A wide, slow bloom under the last note, rather than a louder click.
    for (const [i, pitch] of [146.83, 220, 369.99, 659.25].entries()) {
      voices.push({ hz: pitch, pan: (i - 1.5) * .3, delay: .08 + i * .07,
        attack: .32, duration: 3.3, volume: .023 - i * .003, glide: .995 });
    }
  }
  return voices;
}

type Voice = ReturnType<typeof starScore>[number];

export function journeyScore(stars: { x: number }[], notes: number[], arrivals: number[]) {
  const voices: Voice[] = arrivals.map((time, i) => ({
    hz: [146.83, 220, 293.66, 329.63][i % 4], pan: i % 2 ? .32 : -.32,
    delay: time / 1000, attack: .18, duration: 1.3, volume: .016, glide: .89,
  }));
  stars.forEach((star, i) => {
    for (const tone of starScore(i, star.x)) {
      voices.push({ ...tone, volume: tone.volume * .78, delay: notes[i] / 1000 + tone.delay });
    }
  });
  return voices;
}

export function starSound(toggle: HTMLButtonElement, signal: AbortSignal) {
  const preference = "constellation-sound";
  let enabled = true;
  let context: AudioContext | undefined;
  let output: GainNode | undefined;
  let cleanup: number;

  function silence() {
    window.clearTimeout(cleanup);
    const active = context;
    if (!active || !output) return;
    output.gain.setTargetAtTime(0, active.currentTime, .008);
    context = undefined;
    output = undefined;
    window.setTimeout(() => void active.close().catch(() => {}), 50);
  }

  try { enabled = localStorage.getItem(preference) !== "off"; } catch { /* Use the page preference only. */ }
  toggle.hidden = !window.AudioContext;
  toggle.setAttribute("aria-pressed", String(enabled));
  toggle.addEventListener("click", () => {
    enabled = !enabled;
    toggle.setAttribute("aria-pressed", String(enabled));
    if (!enabled) silence();
    try { localStorage.setItem(preference, enabled ? "on" : "off"); } catch { /* Storage is optional. */ }
  }, { signal });
  signal.addEventListener("abort", silence, { once: true });
  window.addEventListener("pagehide", silence, { signal });

  function play(voices: Voice[]) {
    if (!enabled || toggle.hidden) return;
    try {
      // Create and resume only inside a real placement gesture, never on load.
      if (!context) {
        context = new AudioContext();
        output = context.createGain();
        output.connect(context.destination);
      }
      const audio = context;
      if (audio.state !== "running") void audio.resume().catch(() => {});
      const now = audio.currentTime;
      for (const voice of voices) {
        const start = now + voice.delay;
        const end = start + voice.duration;
        const tone = audio.createOscillator();
        const envelope = audio.createGain();
        const position = audio.createStereoPanner();
        position.pan.value = voice.pan;
        tone.frequency.setValueAtTime(voice.hz * voice.glide, start);
        tone.frequency.exponentialRampToValueAtTime(voice.hz, start + .1);
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(voice.volume, start + voice.attack);
        envelope.gain.exponentialRampToValueAtTime(.00001, end);
        tone.connect(envelope).connect(position).connect(output!);
        tone.start(start);
        tone.stop(end);
      }
      window.clearTimeout(cleanup);
      const tail = Math.max(...voices.map(voice => voice.delay + voice.duration));
      cleanup = window.setTimeout(silence, (tail + .5) * 1000);
    } catch {
      // Audio is decorative. Unavailable playback must not block a contribution.
      silence();
      toggle.hidden = true;
    }
  }

  return { play, silence };
}
