import { useState, useRef, useCallback } from "react";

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

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const transcriptRef = useRef<string>("");
  const stoppedByUserRef = useRef(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const autoStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAutoStopTimer = useCallback(() => {
    if (autoStopTimerRef.current) {
      clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
  }, []);

  const hasSpeechAPI =
    typeof window !== "undefined" &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition);

  const isSupported =
    typeof window !== "undefined" &&
    (hasSpeechAPI || !!navigator.mediaDevices?.getUserMedia);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const startWebSpeech = useCallback(() => {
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
    setIsListening(true);
    setStartedAt(Date.now());

    clearAutoStopTimer();
    if (maxDurationSeconds && maxDurationSeconds > 0) {
      autoStopTimerRef.current = setTimeout(() => {
        stoppedByUserRef.current = true;
        try { recognition.stop(); } catch {}
      }, maxDurationSeconds * 1000);
    }
  }, [onTranscript, onError, lang, maxDurationSeconds, clearAutoStopTimer]);

  const startMediaRecorder = useCallback(async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      onError("permission-denied");
      return;
    }

    streamRef.current = stream;
    chunksRef.current = [];

    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : MediaRecorder.isTypeSupported("audio/webm")
      ? "audio/webm"
      : "audio/ogg";

    const recorder = new MediaRecorder(stream, { mimeType });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = async () => {
      clearAutoStopTimer();
      stopStream();
      setIsListening(false);
      setStartedAt(null);

      const blob = new Blob(chunksRef.current, { type: mimeType });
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

        if (!res.ok) throw new Error("Server error");

        const { text } = (await res.json()) as { text: string };
        if (text?.trim()) onTranscript(text.trim());
        else onError("empty-recording");
      } catch {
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

  const start = useCallback(() => {
    if (hasSpeechAPI) startWebSpeech();
    else startMediaRecorder();
  }, [hasSpeechAPI, startWebSpeech, startMediaRecorder]);

  const stop = useCallback(() => {
    clearAutoStopTimer();
    if (recognitionRef.current) {
      stoppedByUserRef.current = true;
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  }, [clearAutoStopTimer]);

  useEffect(() => {
    return () => {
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

  return { isListening, isTranscribing, isSupported, toggle, startedAt };
}
