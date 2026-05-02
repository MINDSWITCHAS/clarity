import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface AudioWaveformProps {
  stream: MediaStream | null;
  className?: string;
  barCount?: number;
  barColor?: string;
  inactiveColor?: string;
}

export function AudioWaveform({
  stream,
  className,
  barCount = 28,
  barColor = "#dc2626",
  inactiveColor = "rgba(220, 38, 38, 0.18)",
}: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !stream) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let audioCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let rafId = 0;
    let cancelled = false;

    const cleanup = () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      try { source?.disconnect(); } catch {}
      try { analyser?.disconnect(); } catch {}
      if (audioCtx && audioCtx.state !== "closed") {
        audioCtx.close().catch(() => {});
      }
    };

    try {
      audioCtx = new AudioCtx();
      audioCtx.resume().catch(() => {});
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.7;
      source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
    } catch {
      cleanup();
      return cleanup;
    }

    const data = new Uint8Array(analyser.frequencyBinCount);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      cleanup();
      return cleanup;
    }

    const draw = () => {
      if (cancelled || !analyser) return;
      analyser.getByteFrequencyData(data);

      const dpr = window.devicePixelRatio || 1;
      const cssWidth = canvas.clientWidth;
      const cssHeight = canvas.clientHeight;
      if (canvas.width !== cssWidth * dpr || canvas.height !== cssHeight * dpr) {
        canvas.width = cssWidth * dpr;
        canvas.height = cssHeight * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssWidth, cssHeight);

      const gap = 3;
      const barWidth = (cssWidth - gap * (barCount - 1)) / barCount;
      const cy = cssHeight / 2;
      const minH = 2;

      const step = Math.max(1, Math.floor(data.length / barCount));
      for (let i = 0; i < barCount; i++) {
        let sum = 0;
        let count = 0;
        for (let j = 0; j < step; j++) {
          const idx = i * step + j;
          if (idx < data.length) {
            sum += data[idx];
            count++;
          }
        }
        const avg = count > 0 ? sum / count : 0;
        const norm = Math.min(1, (avg / 255) * 1.6);
        const h = Math.max(minH, norm * cssHeight);
        const x = i * (barWidth + gap);
        const y = cy - h / 2;

        ctx.fillStyle = norm > 0.05 ? barColor : inactiveColor;
        const r = Math.min(barWidth / 2, 2);
        if ("roundRect" in ctx) {
          ctx.beginPath();
          (ctx as CanvasRenderingContext2D & { roundRect: (x: number, y: number, w: number, h: number, r: number) => void }).roundRect(x, y, barWidth, h, r);
          ctx.fill();
        } else {
          (ctx as CanvasRenderingContext2D).fillRect(x, y, barWidth, h);
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return cleanup;
  }, [stream, barCount, barColor, inactiveColor]);

  return (
    <canvas
      ref={canvasRef}
      className={cn("w-full h-8 block", className)}
      aria-hidden="true"
    />
  );
}
