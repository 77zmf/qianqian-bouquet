import { useEffect, useRef, useState } from "react";

// A short, original music-box phrase. Audio is created only on request.
const bars = [
  [50, 69, 73, 76, 78, 0, 76, 73], [47, 66, 69, 73, 76, 0, 74, 69],
  [43, 66, 69, 71, 74, 0, 73, 69], [45, 64, 69, 73, 71, 0, 69, 0],
];

function musicBox() {
  const audio = new AudioContext();
  const gain = audio.createGain();
  gain.gain.value = .32;
  gain.connect(audio.destination);
  let beat = 0;
  let next = audio.currentTime + .05;
  function schedule() {
    if (audio.state === "closed") return;
    while (next < audio.currentTime + .35) {
      const note = bars[Math.floor(beat / 8) % bars.length][beat % 8];
      if (note && next >= audio.currentTime - .05) {
        for (const overtone of [1, 2]) {
          const voice = audio.createOscillator();
          const envelope = audio.createGain();
          voice.frequency.value = 440 * 2 ** ((note - 69) / 12) * overtone;
          envelope.gain.setValueAtTime(0, next);
          envelope.gain.linearRampToValueAtTime(overtone === 1 ? .28 : .055, next + .025);
          envelope.gain.exponentialRampToValueAtTime(.0001, next + 3.7 / overtone);
          voice.connect(envelope).connect(gain);
          voice.start(next);
          voice.stop(next + 3.8);
        }
      }
      beat++;
      next += .45;
    }
  }
  schedule();
  const timer = window.setInterval(schedule, 160);
  return {
    start: () => audio.resume(),
    stop() {
      clearInterval(timer);
      gain.gain.setTargetAtTime(0, audio.currentTime, .05);
      window.setTimeout(() => void audio.close(), 260);
    },
  };
}

export function Music() {
  const box = useRef<ReturnType<typeof musicBox> | null>(null);
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => () => { box.current?.stop(); }, []);
  async function toggle() {
    if (box.current) {
      box.current.stop();
      box.current = null;
      setPlaying(false);
      return;
    }
    try {
      const player = musicBox();
      box.current = player;
      await player.start();
      if (box.current === player) setPlaying(true);
    } catch {
      box.current?.stop();
      box.current = null;
      setUnavailable(true);
    }
  }
  if (unavailable) return <span role="status">音乐暂不可用</span>;
  return (
    <button type="button" className="music" aria-pressed={playing} onClick={toggle}>
      <span className="equalizer" aria-hidden="true"><i /><i /><i /><i /><i /></span>
      {playing ? "关闭音乐" : "开启音乐"}
    </button>
  );
}
