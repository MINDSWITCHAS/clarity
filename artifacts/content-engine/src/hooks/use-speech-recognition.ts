import { useState, useRef, useCallback, useEffect } from "react";

interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: { readonly transcript: string; readonly confidence: number };
}

interface SpeechRecognitionResultList {
  readonly length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent {
  readonly error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

declare global {
  interface Window {
    SpeechRecognition: SpeechRecognitionConstructor;
    webkitSpeechRecognition: SpeechRecognitionConstructor;
  }
}

export type SpeechError =
  | "permission-denied"
  | "not-supported"
  | "empty-recording"
  | "transcription-failed"
  | null;

interface Options {
  onTranscript: (text: string) => void | Promise<void>;
  onError: (err: SpeechError) => void;
  lang?: string;
  maxDurationSeconds?: number;
}

export function useSpeechRecognition({ onTranscript, onError, lang, maxDurationSeconds }: Options) {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [audioStream, setAudioStream] = useState<MediaStream | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const transcriptRef = useRef<string>("");
  const stoppedByUserRef = useRef(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const autoStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionIdRef = useRef(0);
  const startingRef = useRef(false);
  const mountedRef = useRef(true);

  const clearAutoStopTimer = useCallback(() => {
    if (autoStopTimerRef.current) {
      clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
  }, []);

  const hasSpeechAPI =
    typeof window !== "undefined" &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition);

  const hasMediaRecorder =
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia;

  // Android Chrome exposes webkitSpeechRecognition but its implementation is
  // unreliable: with `continuous = true` it frequently fires `onend` without
  // ever emitting `onresult`, producing an empty transcript that gets surfaced
  // to the user as "no audio detected". Prefer MediaRecorder + /api/transcribe
  // (Whisper) on Android instead. Desktop and iOS Safari keep the Web Speech
  // path because it works well there and avoids the network round-trip.
  const isAndroid =
    typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
  const preferWebSpeech = hasSpeechAPI && !(isAndroid && hasMediaRecorder);

  // DEV-only diagnostics. No transcript text or audio bytes are ever logged.
  const debug = (...args: unknown[]) => {
    if (import.meta.env.DEV) console.log("[voice]", ...args);
  };

  const isSupported =
    typeof window !== "undefined" && (hasSpeechAPI || hasMediaRecorder);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setAudioStream(null);
  }, []);

  const startWebSpeech = useCallback(async () => {
    const sessionId = ++sessionIdRef.current;

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const visStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!mountedRef.current || sessionId !== sessionIdRef.current) {
          visStream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = visStream;
        setAudioStream(visStream);
      } catch {
        // Visualization stream failed — continue with recognition without waveform.
        // Web Speech will request its own mic permission.
      }
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SR();
    if (lang) recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = false;

    transcriptRef.current = "";
    stoppedByUserRef.current = false;

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          const segment = event.results[i][0].transcript.trim();
          if (segment) {
            transcriptRef.current = transcriptRef.current
              ? transcriptRef.current + " " + segment
              : segment;
          }
        }
      }
    };

    recognition.onend = () => {
      clearAutoStopTimer();
      stopStream();
      setIsListening(false);
      setStartedAt(null);
      if (stoppedByUserRef.current) {
        const text = transcriptRef.current;
        if (text) onTranscript(text);
        else onError("empty-recording");
      }
    };

    recognition.onerror = (event) => {
      clearAutoStopTimer();
      stopStream();
      setIsListening(false);
      setStartedAt(null);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        onError("permission-denied");
      } else if (event.error === "no-speech") {
        onError("empty-recording");
      } else {
        onError("transcription-failed");
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
    debug("strategy=webSpeech", { android: isAndroid, lang });
    setIsListening(true);
    setStartedAt(Date.now());

    clearAutoStopTimer();
    if (maxDurationSeconds && maxDurationSeconds > 0) {
      autoStopTimerRef.current = setTimeout(() => {
        stoppedByUserRef.current = true;
        try { recognition.stop(); } catch {}
      }, maxDurationSeconds * 1000);
    }
  }, [onTranscript, onError, lang, maxDurationSeconds, clearAutoStopTimer, stopStream]);

  const startMediaRecorder = useCallback(async () => {
    const sessionId = ++sessionIdRef.current;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      onError("permission-denied");
      return;
    }

    if (!mountedRef.current || sessionId !== sessionIdRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    streamRef.current = stream;
    setAudioStream(stream);
    chunksRef.current = [];

    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : MediaRecorder.isTypeSupported("audio/webm")
      ? "audio/webm"
      : MediaRecorder.isTypeSupported("audio/mp4")
      ? "audio/mp4"
      : MediaRecorder.isTypeSupported("audio/mp4;codecs=mp4a.40.2")
      ? "audio/mp4;codecs=mp4a.40.2"
      : "audio/ogg";

    const recorder = new MediaRecorder(stream, { mimeType });
    debug("strategy=mediaRecorder", { android: isAndroid, mimeType });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = async () => {
      clearAutoStopTimer();
      stopStream();
      setIsListening(false);
      setStartedAt(null);

      const blob = new Blob(chunksRef.current, { type: mimeType });
      debug("blob", { size: blob.size, type: blob.type });
      if (blob.size < 1000) {
        onError("empty-recording");
        return;
      }

      setIsTranscribing(true);
      try {
        const formData = new FormData();
        formData.append("audio", blob, "recording.webm");

        const res = await fetch("/api/transcribe", {
          method: "POST",
          credentials: "include",
          body: formData,
        });
        debug("transcribe response", { status: res.status, ok: res.ok });

        if (!res.ok) throw new Error("Server error");

        const { text } = (await res.json()) as { text: string };
        const trimmed = text?.trim() ?? "";
        debug("transcript", { length: trimmed.length });
        if (trimmed) onTranscript(trimmed);
        else onError("empty-recording");
      } catch (err) {
        debug("transcribe failed", { name: (err as Error)?.name });
        onError("transcription-failed");
      } finally {
        setIsTranscribing(false);
      }
    };

    mediaRecorderRef.current = recorder;
    recorder.start();
    setIsListening(true);
    setStartedAt(Date.now());

    clearAutoStopTimer();
    if (maxDurationSeconds && maxDurationSeconds > 0) {
      autoStopTimerRef.current = setTimeout(() => {
        if (recorder.state !== "inactive") {
          try { recorder.stop(); } catch {}
        }
      }, maxDurationSeconds * 1000);
    }
  }, [onTranscript, onError, stopStream, maxDurationSeconds, clearAutoStopTimer]);

  const start = useCallback(async () => {
    if (startingRef.current || isListening) return;
    startingRef.current = true;
    try {
      if (preferWebSpeech) await startWebSpeech();
      else await startMediaRecorder();
    } finally {
      startingRef.current = false;
    }
  }, [preferWebSpeech, startWebSpeech, startMediaRecorder, isListening]);

  const stop = useCallback(() => {
    sessionIdRef.current++;
    clearAutoStopTimer();
    if (recognitionRef.current) {
      stoppedByUserRef.current = true;
      try { recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try { mediaRecorderRef.current.stop(); } catch {}
    }
    stopStream();
  }, [clearAutoStopTimer, stopStream]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionIdRef.current++;
      clearAutoStopTimer();
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
        recognitionRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try { mediaRecorderRef.current.stop(); } catch {}
      }
      stopStream();
    };
  }, [clearAutoStopTimer, stopStream]);

  const toggle = useCallback(() => {
    if (isListening) stop();
    else start();
  }, [isListening, start, stop]);

  return { isListening, isTranscribing, isSupported, toggle, startedAt, audioStream };
}
