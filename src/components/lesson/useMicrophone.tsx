"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Microphone access with device selection and a live input level (0–1).
 * The mic is only opened after an explicit user action (enable()).
 */
export function useMicrophone() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string>("");
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  const stopMeter = () => {
    cancelAnimationFrame(rafRef.current);
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
  };

  const enable = useCallback(async (id?: string) => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser does not support microphone recording.");
      return null;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: id ? { exact: id } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      setStream((old) => {
        old?.getTracks().forEach((t) => t.stop());
        return s;
      });
      const list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput");
      setDevices(list);
      setDeviceId(s.getAudioTracks()[0]?.getSettings().deviceId ?? id ?? "");

      stopMeter();
      const ac = new AudioContext();
      ctxRef.current = ac;
      const analyser = ac.createAnalyser();
      analyser.fftSize = 1024;
      ac.createMediaStreamSource(s).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
      return s;
    } catch (e) {
      const name = (e as DOMException).name;
      setError(name === "NotAllowedError" ? "Microphone permission was denied. Allow microphone access in your browser settings to record." : name === "NotFoundError" ? "No microphone was found." : "Could not start the microphone.");
      return null;
    }
  }, []);

  const disable = useCallback(() => {
    stopMeter();
    setStream((old) => {
      old?.getTracks().forEach((t) => t.stop());
      return null;
    });
    setLevel(0);
  }, []);

  useEffect(() => () => {
    stopMeter();
  }, []);
  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);

  return { stream, devices, deviceId, level, error, enable, disable, selectDevice: (id: string) => enable(id) };
}

export function LevelMeter({ level }: { level: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-ink/10 dark:bg-white/10" role="meter" aria-label="Input level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
      <div className={`h-2 rounded-full transition-[width] duration-75 ${level > 0.85 ? "bg-red-500" : "bg-emerald-500"}`} style={{ width: `${Math.round(level * 100)}%` }} />
    </div>
  );
}
