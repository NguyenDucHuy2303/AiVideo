# Word times for each voice line: faster-whisper (word_timestamps) → matched to the script's words.
# python align.py <dir with lines.txt and voice/lN.wav>  → <dir>/words.json
import json, os, re, sys, difflib, unicodedata
from faster_whisper import WhisperModel
D = sys.argv[1]
lines = [l.replace("*", "") for l in open(f"{D}/lines.txt", encoding="utf8").read().strip().split("\n")]
os.environ.setdefault("HF_HUB_OFFLINE", "1")
model = WhisperModel("mobiuslabsgmbh/faster-whisper-large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=4,
                     download_root=os.environ["WATA_ASR_HOME"])
norm = lambda w: unicodedata.normalize("NFC", re.sub(r"[^\w]", "", w.lower()))
out = []
for i, line in enumerate(lines):
    segs, _ = model.transcribe(f"{D}/voice/l{i}.wav", language="vi", word_timestamps=True, initial_prompt=line, beam_size=5, vad_filter=False)
    heard = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]
    # whisper may glue syllables: split each heard word into syllables, sharing its time evenly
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
            _, a, b = syl[blk.b + k]; times[blk.a + k] = [round(a, 3), round(b, 3)]
    # words whisper missed: spread between the neighbours
    k = 0
    while k < len(times):
        if times[k] is None:
            j = k
            while j < len(times) and times[j] is None: j += 1
            lo = times[k - 1][1] if k else (syl[0][1] if syl else 0)
            hi = times[j][0] if j < len(times) else (syl[-1][2] if syl else lo + 0.3 * (j - k))
            for m in range(k, j):
                times[m] = [round(lo + (hi - lo) * (m - k) / (j - k), 3), round(lo + (hi - lo) * (m - k + 1) / (j - k), 3)]
            k = j
        k += 1
    matched = sum(b.size for b in sm.get_matching_blocks())
    print(f"l{i}: {matched}/{len(script)} matched | heard: {' '.join(w for w, _, _ in syl)}", flush=True)
    out.append([{"w": w, "t": t} for w, t in zip(script, times)])
json.dump(out, open(f"{D}/words.json", "w", encoding="utf8"), ensure_ascii=False, indent=0)
