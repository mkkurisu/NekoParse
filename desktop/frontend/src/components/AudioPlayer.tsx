import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Translations } from "../i18n";
import { formatDuration } from "../utils/format";

const SPEEDS = [1, 1.5, 2] as const;

interface AudioPlayerProps {
  src: string;
  t: Translations;
  autoPlay?: boolean;
  onError?: () => void;
}

export function AudioPlayer({ src, t, autoPlay = false, onError }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const [speedIdx, setSpeedIdx] = useState(0);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) {
      return;
    }
    el.playbackRate = SPEEDS[speedIdx] ?? 1;
  }, [speedIdx]);

  useEffect(() => {
    setPlaying(false);
    setCurrent(0);
    setDuration(null);
    const el = audioRef.current;
    if (autoPlay && el) {
      el.playbackRate = SPEEDS[speedIdx] ?? 1;
      void el.play().catch(() => {});
    }
  }, [autoPlay, src, speedIdx]);

  useEffect(() => {
    return () => {
      const el = audioRef.current;
      if (el) {
        el.pause();
      }
    };
  }, []);

  const syncDuration = (el: HTMLAudioElement) => {
    const dur = el.duration;
    if (Number.isFinite(dur) && dur > 0) {
      setDuration(dur);
    }
  };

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

  const maxRange = duration ?? 1;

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
        onLoadedMetadata={(e) => syncDuration(e.currentTarget)}
        onDurationChange={(e) => syncDuration(e.currentTarget)}
        onError={onError}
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
        max={maxRange}
        step={0.1}
        disabled={duration === null}
        value={Math.min(current, maxRange)}
        onChange={(e) => {
          const val = Number(e.target.value);
          setCurrent(val);
          if (audioRef.current) {
            audioRef.current.currentTime = val;
          }
        }}
      />
      <span className="audio-time">
        {duration === null
          ? "--:--"
          : `${formatDuration(current)}/${formatDuration(duration)}`}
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
