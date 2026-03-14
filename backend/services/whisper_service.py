from faster_whisper import WhisperModel
import tempfile
import os
import subprocess
from pathlib import Path

_model = None

SUPPORTED_AUDIO = {".mp3", ".wav", ".ogg", ".m4a", ".flac", ".webm"}
SUPPORTED_VIDEO = {".mp4", ".mkv", ".avi", ".mov", ".webm"}


def get_model(model_name: str = "base"):
    global _model
    if _model is None:
        print(f"Loading Whisper model: {model_name}")
        _model = WhisperModel(model_name, device="cpu", compute_type="int8")
        print("Whisper model loaded.")
    return _model


def extract_audio_from_video(video_path: str) -> str:
    """Extract audio from a video file using ffmpeg, return path to temp wav."""
    tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    tmp.close()
    cmd = [
        "ffmpeg", "-y", "-i", video_path,
        "-vn", "-acodec", "pcm_s16le",
        "-ar", "16000", "-ac", "1",
        tmp.name
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"ffmpeg failed: {result.stderr}")
    return tmp.name


def transcribe_file(file_path: str, model_name: str = "base") -> dict:
    """
    Transcribe an audio or video file.
    Returns dict with 'text' and 'segments' (word-level timestamps).
    """
    path = Path(file_path)
    suffix = path.suffix.lower()

    temp_audio = None
    audio_to_transcribe = file_path

    try:
        if suffix in SUPPORTED_VIDEO:
            temp_audio = extract_audio_from_video(file_path)
            audio_to_transcribe = temp_audio

        model = get_model(model_name)
        segments_gen, info = model.transcribe(
            audio_to_transcribe,
            word_timestamps=True,
        )

        segments = []
        full_text_parts = []
        for seg in segments_gen:
            full_text_parts.append(seg.text.strip())
            segment_data = {
                "id": seg.id,
                "start": seg.start,
                "end": seg.end,
                "text": seg.text.strip(),
            }
            if seg.words:
                segment_data["words"] = [
                    {"word": w.word, "start": w.start, "end": w.end}
                    for w in seg.words
                ]
            segments.append(segment_data)

        return {
            "text": " ".join(full_text_parts),
            "language": info.language,
            "segments": segments,
        }

    finally:
        if temp_audio and os.path.exists(temp_audio):
            os.unlink(temp_audio)
