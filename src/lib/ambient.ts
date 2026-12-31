type AmbientHandle = {
  stop: () => void;
};

export function startAmbient(): AmbientHandle {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.0001;
  master.connect(context.destination);
  master.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 1.2);

  const bufferSize = 2 * context.sampleRate;
  const noiseBuffer = context.createBuffer(1, bufferSize, context.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = context.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  const noiseFilter = context.createBiquadFilter();
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 480;
  const noiseGain = context.createGain();
  noiseGain.gain.value = 0.35;
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(master);
  noise.start();

  const drone = context.createOscillator();
  drone.type = "sine";
  drone.frequency.value = 92;
  const droneGain = context.createGain();
  droneGain.gain.value = 0.08;
  drone.connect(droneGain);
  droneGain.connect(master);
  drone.start();

  const fifth = context.createOscillator();
  fifth.type = "triangle";
  fifth.frequency.value = 138;
  const fifthGain = context.createGain();
  fifthGain.gain.value = 0.03;
  fifth.connect(fifthGain);
  fifthGain.connect(master);
  fifth.start();

  return {
    stop() {
      master.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.4);
      window.setTimeout(() => {
        noise.stop();
        drone.stop();
        fifth.stop();
        void context.close();
      }, 450);
    },
  };
}
