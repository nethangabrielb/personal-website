// An original, endless piece in B minor. Its notes are the same as D major's, so
// the reader constellation's melody in star-sound.ts still fits on top.
// Silence is part of it: nothing but the air plays all the time.
const B1 = 61.74, G1 = 49, E2 = 82.41, Fs2 = 92.5, B2 = 123.47, D3 = 146.83, Fs3 = 185;
const B3 = 246.94, Cs4 = 277.18, D4 = 293.66, E4 = 329.63, Fs4 = 369.99, G4 = 392, A4 = 440, B4 = 493.88;
const Cs5 = 554.37, D5 = 587.33, Fs5 = 739.99, G5 = 783.99, B5 = 987.77;

// Open fifths and bare octaves. A full chord would sound too comforting.
const depths = [[B1, Fs2, B2], [G1, D3, B2], [E2, B2, Fs3], [Fs2, Cs4 / 2, Fs3]];
// The lone voice: [pitch, seconds]. Each phrase leans on a semitone, then sinks.
const laments = [
  [[Fs4, 3.4], [G4, 1.5], [Fs4, 2.6], [D4, 4.6]],
  [[B3, 2.2], [D4, 1.6], [Cs4, 5.4]],
  [[B4, 3.8], [A4, 1.3], [Fs4, 2.4], [G4, 1.7], [Fs4, 5]],
  [[E4, 2.6], [D4, 1.4], [Cs4, 2.8], [B3, 5.6]],
];
const harp = [[B3, Fs4, Cs5, D5], [Fs5, D5, B4], [G4, D5, Fs5, B5], [Cs5, B4, Fs4]];

function noise(audio: BaseAudioContext, seconds: number, shape: (t: number) => number) {
  const buffer = audio.createBuffer(2, Math.ceil(seconds * audio.sampleRate), audio.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * shape(i / data.length);
  }
  return buffer;
}

// connect() is overloaded for nodes and parameters, so a union has to be split.
function join(from: AudioNode, to: AudioNode | AudioParam) {
  if (to instanceof AudioParam) from.connect(to); else from.connect(to);
}

// Builds the instruments, then returns a function that writes music up to a given time.
export function compose(audio: BaseAudioContext, output: AudioNode) {
  const start = audio.currentTime + .1;
  const gain = (value: number, ...to: (AudioNode | AudioParam)[]) => {
    const node = audio.createGain();
    node.gain.value = value;
    to.forEach((target) => join(node, target));
    return node;
  };
  const filter = (type: BiquadFilterType, frequency: number, q: number, to: AudioNode) => {
    const node = audio.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(to);
    return node;
  };
  const wave = (type: OscillatorType, frequency: number, to: AudioNode | AudioParam, at = start) => {
    const node = audio.createOscillator();
    node.type = type;
    node.frequency.value = frequency;
    join(node, to);
    node.start(at);
    return node;
  };
  // Rises from nothing, then falls back to nothing.
  const swell = (level: number, from: number, rise: number, fall: number, to: AudioNode) => {
    const node = gain(0, to);
    node.gain.setValueAtTime(0, from);
    node.gain.linearRampToValueAtTime(level, from + rise);
    node.gain.linearRampToValueAtTime(0, from + rise + fall);
    return node;
  };

  // The cavern: a short gap before the first echo, then nine dark seconds.
  const cavern = audio.createConvolver();
  cavern.buffer = noise(audio, 9, (t) => (t < .006 ? 0 : (1 - t) ** 4));
  cavern.connect(filter("lowpass", 1900, .3, gain(1.3, output)));

  // Cold air, far below the instruments.
  const air = audio.createBufferSource();
  air.buffer = noise(audio, 7, () => 1);
  air.loop = true;
  const draught = filter("bandpass", 260, .9, gain(.012, output));
  wave("sine", .043, gain(120, draught.frequency));
  air.connect(draught);
  air.start(start);

  // Low strings: several slightly mistuned players, heard through stone.
  const strings = filter("lowpass", 420, .5, gain(1, gain(.45, output), cavern));
  function deep(at: number, notes: number[]) {
    for (const [index, frequency] of notes.entries()) {
      const bow = swell(.034 - index * .006, at + index * 1.4, 6, 9, strings);
      for (const detune of [-9, 1, 8]) {
        const tone = wave("sawtooth", frequency, bow, at);
        tone.detune.value = detune;
        tone.stop(at + index * 1.4 + 15.1);
      }
    }
  }

  // High harmonics a semitone apart: the starlight, and the unease.
  function glint(at: number) {
    for (const [index, frequency] of [Fs5, G5].entries()) {
      const thread = swell(index ? .005 : .009, at + index * 3, 5, 6, cavern);
      wave("sine", frequency, thread, at).stop(at + index * 3 + 11.1);
      wave("sine", frequency * 1.003, thread, at).stop(at + index * 3 + 11.1);
    }
  }

  // One singer, a long way off. Notes slide into each other in a single breath.
  function lament(at: number, phrase: number[][]) {
    const length = phrase.reduce((sum, [, seconds]) => sum + seconds, 0);
    const breath = gain(0, gain(.16, output), cavern);
    breath.gain.setValueAtTime(0, at);
    const mouth = filter("lowpass", 900, .8, breath);
    const body = wave("triangle", phrase[0][0], gain(.8, mouth), at);
    const edge = wave("sawtooth", phrase[0][0], gain(.16, mouth), at);
    const depth = gain(0, body.detune, edge.detune);
    const waver = wave("sine", 4.8, depth, at);
    depth.gain.setValueAtTime(0, at);
    let time = at;
    for (const [frequency, seconds] of phrase) {
      for (const tone of [body, edge]) tone.frequency.setTargetAtTime(frequency, time, .09);
      // Each note opens, and only the long ones begin to tremble.
      breath.gain.setTargetAtTime(.075, time, .6);
      breath.gain.setTargetAtTime(.045, time + seconds * .65, .5);
      depth.gain.setTargetAtTime(0, time, .1);
      if (seconds > 2) depth.gain.setTargetAtTime(13, time + 1, .7);
      time += seconds;
    }
    breath.gain.setTargetAtTime(0, time - 1.2, .8);
    for (const tone of [body, edge, waver]) tone.stop(time + 5);
    return length;
  }

  function pluck(at: number, frequency: number, pan: number) {
    const place = audio.createStereoPanner();
    place.pan.value = pan;
    place.connect(cavern);
    place.connect(gain(.3, output));
    for (const [ratio, level, decay] of [[1, .055, 3.4], [2.001, .016, 1.6], [3.003, .006, .8]]) {
      const string = gain(0, place);
      string.gain.setValueAtTime(0, at);
      string.gain.linearRampToValueAtTime(level, at + .006);
      string.gain.exponentialRampToValueAtTime(.00001, at + decay);
      wave("sine", frequency * ratio, string, at).stop(at + decay + .1);
    }
  }

  // One scene: the deep, a few harp notes, the voice, then the cavern alone.
  let sceneAt = start;
  let turn = 0;
  return (until: number) => {
    for (; sceneAt < until; turn++) {
      const at = sceneAt;
      deep(at, depths[turn % depths.length]);
      let time = at + 6 + Math.random() * 2;
      for (const note of harp[turn % harp.length]) {
        pluck(time, note, Math.random() - .5);
        time += .9 + Math.random() * .7;
      }
      if (turn % 2) glint(at + 9);
      const sung = lament(time + 1.5, laments[turn % laments.length]);
      sceneAt = time + 1.5 + sung + 4 + Math.random() * 4;
    }
  };
}
