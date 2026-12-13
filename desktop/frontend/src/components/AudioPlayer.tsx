import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Translations } from "../i18n";
import { formatDuration } from "../utils/format";

const SPEEDS = [1, 1.5, 2] as const;

interface AudioPlayerProps {
  src: string;
  t: Translations;
}

export function AudioPlayer({ src, t }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(0);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) {
      return;
    }
    el.playbackRate = SPEEDS[speedIdx] ?? 1;
  }, [speedIdx]);

  useEffect(() => {
    return () => {
      const el = audioRef.current;
      if (el) {
        el.pause();
      }
    };
  }, []);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) {
      return;
    }
    if (el.paused) {
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const cycleSpeed = () => {
    setSpeedIdx((prev) => (prev + 1) % SPEEDS.length);
  };

  return (
    <div className="audio-player">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          setDuration(Number.isFinite(dur) ? dur : 0);
        }}
      />
      <button
        type="button"
        className="icon-btn audio-play-btn"
        onClick={togglePlay}
        title={playing ? t.audioPause : t.audioPlay}
        aria-label={playing ? t.audioPause : t.audioPlay}
      >
        {playing ? <Pause size={15} /> : <Play size={15} />}
      </button>
      <input
        type="range"
        className="audio-range"
        min={0}
        max={duration || 1}
        step={0.1}
        value={Math.min(current, duration || 1)}
        onChange={(e) => {
          const val = Number(e.target.value);
          setCurrent(val);
          if (audioRef.current) {
            audioRef.current.currentTime = val;
          }
        }}
      />
      <span className="audio-time">
        {formatDuration(current)}/{formatDuration(duration)}
      </span>
      <button
        type="button"
        className="audio-speed-btn"
        onClick={cycleSpeed}
        title={t.audioSpeed}
      >
        {SPEEDS[speedIdx]}x
      </button>
    </div>
  );
}
