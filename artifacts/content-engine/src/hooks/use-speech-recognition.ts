import { useState, useRef, useCallback } from "react";

export type SpeechError =
  | "permission-denied"
  | "not-supported"
  | "empty-recording"
  | "transcription-failed"
  | null;

interface Options {
  onTranscript: (text: string) => void | Promise<void>;
  onError: (err: SpeechError) => void;
}

export function useSpeechRecognition({ onTranscript, onError }: Options) {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const isSupported =
    typeof window !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia;

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const startRecording = useCallback(async () => {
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
  }, [onTranscript, onError, stopStream]);

  const stop = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  }, []);

  const toggle = useCallback(() => {
    if (isListening) stop();
    else startRecording();
  }, [isListening, stop, startRecording]);

  return { isListening, isTranscribing, isSupported, toggle, startedAt };
}
