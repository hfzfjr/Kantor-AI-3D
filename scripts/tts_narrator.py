#!/usr/bin/env python3
"""
Indonesian TTS Narrator + Word-Boundary Timing + Procedural SFX Mixer.
Generates narration.mp3 and timeline.json (EpisodeTimeline schema) for Remotion 3D episode rendering.
"""
import argparse
import asyncio
import json
import shutil
import subprocess
from pathlib import Path


async def synthesize_scene(text: str, voice: str, rate: str, out_mp3: Path, highlights: set[str], offset_ms: float):
    import edge_tts

    communicate = edge_tts.Communicate(text, voice, rate=rate)
    words = []
    audio_chunks = bytearray()

    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_chunks.extend(chunk["data"])
        elif chunk["type"] == "WordBoundary":
            raw_word = str(chunk["text"]).strip()
            start_ms = offset_ms + (chunk["offset"] / 10_000.0)
            dur_ms = max(140.0, chunk["duration"] / 10_000.0)
            end_ms = start_ms + dur_ms
            clean = "".join(ch for ch in raw_word.upper() if ch.isalnum())
            words.append({
                "word": raw_word,
                "startMs": int(round(start_ms)),
                "endMs": int(round(end_ms)),
                "highlight": clean in highlights,
            })

    out_mp3.write_bytes(bytes(audio_chunks))
    return words


def probe_duration_sec(media_path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(media_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return float(res.stdout.strip() or "1.0")


def trim_silence(src: Path, dst: Path):
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(src),
        "-af",
        "silenceremove=start_periods=1:start_silence=0.05:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.08:start_threshold=-45dB,areverse",
        str(dst),
    ]
    subprocess.run(cmd, capture_output=True, check=True)


def generate_sfx_mix(sfx_events: list[tuple[float, str]], narration_mp3: Path, final_mp3: Path):
    if not sfx_events:
        shutil.copyfile(narration_mp3, final_mp3)
        return

    inputs = ["-i", str(narration_mp3)]
    filter_parts = ["[0:a]volume=1.0[voice]"]
    mix_labels = ["[voice]"]

    idx = 1
    for t_sec, cue in sfx_events[:8]:
        delay_ms = max(0, int(round(t_sec * 1000)))
        if cue == "boom":
            inputs.extend(["-f", "lavfi", "-t", "0.45", "-i", "sine=frequency=62:sample_rate=44100"])
            filter_parts.append(f"[{idx}:a]afade=t=out:st=0.08:d=0.35,volume=0.35,adelay={delay_ms}|{delay_ms}[s{idx}]")
        elif cue == "chime":
            inputs.extend(["-f", "lavfi", "-t", "0.4", "-i", "sine=frequency=880:sample_rate=44100"])
            filter_parts.append(f"[{idx}:a]afade=t=out:st=0.05:d=0.35,volume=0.18,adelay={delay_ms}|{delay_ms}[s{idx}]")
        else:
            inputs.extend(["-f", "lavfi", "-t", "0.22", "-i", "anoisesrc=color=pink:sample_rate=44100"])
            filter_parts.append(f"[{idx}:a]bandpass=f=900:width_type=h:w=600,afade=t=in:st=0:d=0.06,afade=t=out:st=0.08:d=0.14,volume=0.15,adelay={delay_ms}|{delay_ms}[s{idx}]")
        mix_labels.append(f"[s{idx}]")
        idx += 1

    filter_parts.append(f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:dropout_transition=0[outa]")
    cmd = ["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filter_parts), "-map", "[outa]", "-c:a", "libmp3lame", "-b:a", "192k", str(final_mp3)]
    try:
        subprocess.run(cmd, capture_output=True, check=True)
    except Exception:
        shutil.copyfile(narration_mp3, final_mp3)


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--script", required=True)
    parser.add_argument("--out-dir", required=True)
    parser.add_argument("--voice", default="id-ID-ArdiNeural")
    parser.add_argument("--rate", default="+12%")
    parser.add_argument("--fps", type=int, default=30)
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    tmp_dir = out_dir / "_tts_tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)

    script = json.loads(Path(args.script).read_text(encoding="utf-8"))
    scenes = script.get("scenes", [])
    if not scenes:
        raise RuntimeError("story_script.json has no scenes")

    fps = args.fps
    offset_sec = 0.35
    scene_timings = []
    concat_files = []
    sfx_events = []

    lead_wav = tmp_dir / "00_lead.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", f"{offset_sec:.3f}", "-c:a", "libmp3lame", str(lead_wav)],
        capture_output=True,
        check=True,
    )
    concat_files.append(lead_wav)

    for i, sc in enumerate(scenes):
        raw_mp3 = tmp_dir / f"scene_{i}_raw.mp3"
        trimmed_mp3 = tmp_dir / f"scene_{i}.mp3"
        highlights = {str(w).strip().upper() for w in sc.get("highlightWords", [])}

        scene_words = await synthesize_scene(
            sc["narration"],
            args.voice,
            args.rate,
            raw_mp3,
            highlights,
            offset_sec * 1000.0,
        )
        trim_silence(raw_mp3, trimmed_mp3)
        dur = probe_duration_sec(trimmed_mp3)

        if not scene_words:
            tokens = sc["narration"].split()
            per_word_ms = (dur * 1000.0) / max(1, len(tokens))
            for wi, tok in enumerate(tokens):
                ws = offset_sec * 1000.0 + wi * per_word_ms
                we = ws + per_word_ms
                clean = "".join(ch for ch in tok.upper() if ch.isalnum())
                scene_words.append({
                    "word": tok,
                    "startMs": int(round(ws)),
                    "endMs": int(round(we)),
                    "highlight": clean in highlights,
                })

        start_frame = int(round(offset_sec * fps))
        end_frame = int(round((offset_sec + dur) * fps))
        scene_timings.append({
            "sceneId": sc.get("sceneId", f"s{i+1}"),
            "startFrame": start_frame,
            "endFrame": end_frame,
            "words": scene_words,
        })

        cue = sc.get("sfxCue", "none")
        if cue and cue != "none":
            sfx_events.append((offset_sec, cue))

        concat_files.append(trimmed_mp3)
        offset_sec += dur

    concat_list = tmp_dir / "concat.txt"
    concat_list.write_text("\n".join(f"file '{p.resolve().as_posix()}'" for p in concat_files), encoding="utf-8")

    stitched_mp3 = tmp_dir / "stitched.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list), "-c:a", "libmp3lame", "-b:a", "192k", str(stitched_mp3)],
        capture_output=True,
        check=True,
    )

    final_mp3 = out_dir / "narration.mp3"
    generate_sfx_mix(sfx_events, stitched_mp3, final_mp3)

    total_frames = max(90, int(round((offset_sec + 0.5) * fps)))
    timeline = {
        "episodeId": script.get("episodeId", out_dir.name),
        "title": script.get("hookTitle", "DI KOTA INI..."),
        "eyebrow": script.get("topEyebrow", "CERITA ANEH"),
        "fps": fps,
        "width": 1080,
        "height": 1920,
        "totalDurationFrames": total_frames,
        "audioFile": "narration.mp3",
        "scenes": scene_timings,
    }
    (out_dir / "timeline.json").write_text(json.dumps(timeline, indent=2, ensure_ascii=False), encoding="utf-8")
    shutil.rmtree(tmp_dir, ignore_errors=True)
    print(json.dumps({"ok": True, "totalDurationFrames": total_frames, "scenes": len(scene_timings)}))


if __name__ == "__main__":
    asyncio.run(main())
