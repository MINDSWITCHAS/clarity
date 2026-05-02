import { Router, type IRouter } from "express";
import multer from "multer";
import { openai } from "@workspace/integrations-openai-ai-server";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["audio/webm", "audio/ogg", "audio/mp4", "audio/wav", "audio/mpeg", "audio/x-m4a", "audio/mp3"];
    cb(null, allowed.includes(file.mimetype) || file.mimetype.startsWith("audio/"));
  },
});

router.post("/transcribe", requireAuth, upload.single("audio"), async (req, res) => {
  try {
    const file = req.file;
    if (!file || file.size === 0) {
      res.status(400).json({ error: "No audio provided" });
      return;
    }

    const ext = file.mimetype.includes("ogg") ? "ogg"
      : file.mimetype.includes("mp4") || file.mimetype.includes("m4a") ? "mp4"
      : file.mimetype.includes("wav") ? "wav"
      : "webm";

    const audioBytes = new Uint8Array(file.buffer);
    const audioFile = new File([audioBytes], `recording.${ext}`, { type: file.mimetype });

    const langParam = req.body?.language as string | undefined;

    const whisperOptions: {
      file: File;
      model: "whisper-1";
      stream?: false;
      language?: string;
    } = {
      file: audioFile,
      model: "whisper-1",
      stream: false,
    };
    if (langParam) {
      whisperOptions.language = langParam === "en" ? "en" : "da";
    }

    const result = await openai.audio.transcriptions.create(whisperOptions);

    res.json({ text: result.text });
  } catch (err) {
    console.error("Transcription error:", err);
    res.status(500).json({ error: "Transcription failed" });
  }
});

export default router;
