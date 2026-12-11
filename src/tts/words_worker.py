"""
When each word of a known line is said (the "nâng cấp liên tục" Shorts, src/studio/buildshort.ts):
faster-whisper (MIT), Whisper large-v3-turbo (MIT), int8 on the CPU, word timestamps, matched
back to the script's own words. Reads a JSON list [{"id", "wav", "text"}] on stdin and the
language as the first argument; writes one JSON object per line as each is done:
{"id", "words": [{"w", "t": [start, end]}], "matched": n, "heard": "…"}.
Words Whisper missed get the time between their neighbours.
"""
import difflib
import json
import os
import re
import sys
import unicodedata

from faster_whisper import WhisperModel


def norm(w: str) -> str:
    return unicodedata.normalize("NFC", re.sub(r"[^\w]", "", w.lower()))


def main() -> None:
    lang = sys.argv[1] if len(sys.argv) > 1 else "vi"
    model = WhisperModel(os.environ.get("WATA_ASR_MODEL", "large-v3-turbo"), device="cpu", compute_type="int8",
                         cpu_threads=int(os.environ.get("WATA_ASR_THREADS", "4")), download_root=os.environ.get("WATA_ASR_HOME"))
    for item in json.load(sys.stdin):
        line = item["text"]
        segs, _ = model.transcribe(item["wav"], language=lang, word_timestamps=True, initial_prompt=line, beam_size=5, vad_filter=False)
        heard = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]
        # Whisper may glue syllables: each heard word split into syllables sharing its time evenly.
        syl = []
        for w, a, b in heard:
            parts = [p for p in w.split() if norm(p)] or [w]
            for k, p in enumerate(parts):
                syl.append((p, a + (b - a) * k / len(parts), a + (b - a) * (k + 1) / len(parts)))
        script = line.split()
        sm = difflib.SequenceMatcher(a=[norm(w) for w in script], b=[norm(w) for w, _, _ in syl], autojunk=False)
        times = [None] * len(script)
        for blk in sm.get_matching_blocks():
            for k in range(blk.size):
                _, a, b = syl[blk.b + k]
                times[blk.a + k] = [round(a, 3), round(b, 3)]
        k = 0
        while k < len(times):
            if times[k] is None:
                j = k
                while j < len(times) and times[j] is None:
                    j += 1
                lo = times[k - 1][1] if k else (syl[0][1] if syl else 0)
                hi = times[j][0] if j < len(times) else (syl[-1][2] if syl else lo + 0.3 * (j - k))
                for m in range(k, j):
                    times[m] = [round(lo + (hi - lo) * (m - k) / (j - k), 3), round(lo + (hi - lo) * (m - k + 1) / (j - k), 3)]
                k = j
            k += 1
        matched = sum(b.size for b in sm.get_matching_blocks())
        print(json.dumps({"id": item["id"], "words": [{"w": w, "t": t} for w, t in zip(script, times)], "matched": matched,
                          "heard": " ".join(w for w, _, _ in syl)}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
