// Every sound is synthesised, so there are no audio files to load.
// Change a number below and listen, or add a sound of your own.
//
//   wave   'square' | 'triangle' | 'sine' | 'sawtooth' | 'noise'
//   from   start pitch in hertz      to    end pitch
//   time   length in seconds         gain  loudness, 0 to 1
//   notes  play these pitches one after another instead of a slide

export const SOUNDS = {
  click: { wave: 'square', from: 420, to: 420, time: 0.04, gain: 0.12 },
  move: { wave: 'triangle', from: 240, to: 300, time: 0.07, gain: 0.25 },
  jump: { wave: 'square', from: 260, to: 620, time: 0.16, gain: 0.12 },
  coin: { wave: 'square', notes: [880, 1320], time: 0.16, gain: 0.1 },
  bounce: { wave: 'triangle', from: 340, to: 300, time: 0.06, gain: 0.3 },
  shoot: { wave: 'square', from: 900, to: 240, time: 0.1, gain: 0.06 },
  hit: { wave: 'sawtooth', from: 320, to: 70, time: 0.22, gain: 0.16 },
  boom: { wave: 'noise', from: 1800, to: 120, time: 0.32, gain: 0.3 },
  power: { wave: 'square', notes: [440, 554, 659, 880], time: 0.32, gain: 0.1 },
  win: { wave: 'square', notes: [523, 659, 784, 1047], time: 0.6, gain: 0.12 },
  lose: { wave: 'triangle', notes: [392, 330, 262, 196], time: 0.7, gain: 0.3 },
};

export class Sound {
  constructor(store) {
    this.store = store;
    this.muted = store.get('muted', false);
    this.audio = null;
  }

  /** Browsers only allow sound after the player has pressed something. */
  unlock() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.audio ??= new AudioContext();
    if (this.audio.state === 'suspended') this.audio.resume();
  }

  toggle() {
    this.muted = !this.muted;
    this.store.set('muted', this.muted);
    return this.muted;
  }

  /** pitch 1 is normal; 1.5 is higher, 0.5 is lower. */
  play(name, { pitch = 1 } = {}) {
    const sound = SOUNDS[name];
    if (!sound) throw new Error(`No sound called "${name}". Add it in engine/sound.js.`);
    if (this.muted || !this.audio) return;

    const { audio } = this;
    const start = audio.currentTime;
    const end = start + sound.time;
    const volume = audio.createGain();
    volume.gain.setValueAtTime(sound.gain, start);
    volume.gain.exponentialRampToValueAtTime(0.0001, end);
    volume.connect(audio.destination);

    const source = sound.wave === 'noise'
      ? this.noise(sound, start, end, volume)
      : this.tone(sound, pitch, start, end, volume);
    source.start(start);
    source.stop(end);
  }

  tone(sound, pitch, start, end, output) {
    const tone = this.audio.createOscillator();
    tone.type = sound.wave;
    if (sound.notes) {
      const gap = sound.time / sound.notes.length;
      sound.notes.forEach((note, i) => tone.frequency.setValueAtTime(note * pitch, start + i * gap));
    } else {
      tone.frequency.setValueAtTime(sound.from * pitch, start);
      tone.frequency.exponentialRampToValueAtTime(sound.to * pitch, end);
    }
    tone.connect(output);
    return tone;
  }

  noise(sound, start, end, output) {
    const { audio } = this;
    const samples = audio.createBuffer(1, Math.ceil(audio.sampleRate * sound.time), audio.sampleRate);
    const data = samples.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    source.buffer = samples;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(sound.from, start);
    filter.frequency.exponentialRampToValueAtTime(sound.to, end);
    source.connect(filter).connect(output);
    return source;
  }
}
