"""
VieNeu-TTS worker: loads the model once, then reads one JSON request per line on stdin
({"text", "voice", "out"}) and answers one JSON line on stdout ({"ok": true} or {"error"}).
Started and stopped by the "vieneu" engine in engines.ts.
"""

import json
import sys
from pathlib import Path

import vieneu
from vieneu import Vieneu

# Only VieNeu-TTS v3 Turbo and its preset voices (assets/voices_v3_turbo.json): the publisher's
# FAQ allows them commercially. The same package also ships the older voices (assets/voices.json:
# Binh, Doan, Ly, Ngoc, Tuyen, Vinh) under CC BY-NC 4.0, non-commercial: a monetised channel must
# never use them, so the mode is pinned and any other voice is refused (audit 10/12/2026).
MODE = "v3turbo"
_presets = json.loads((Path(vieneu.__file__).parent / "assets" / "voices_v3_turbo.json").read_text(encoding="utf-8"))["presets"]
ALLOWED = set(_presets) | {a for v in _presets.values() for a in (v.get("aliases") or [])}

tts = Vieneu(mode=MODE)
print(json.dumps({"ready": True}), flush=True)
for line in sys.stdin:
    if not line.strip():
        continue
    try:
        req = json.loads(line)
        if req["voice"] not in ALLOWED:
            raise ValueError(f"voice {req['voice']!r} is not a VieNeu v3 Turbo preset (licence: only those are cleared for commercial use)")
        tts.save(tts.infer(req["text"], voice=req["voice"]), req["out"])
        print(json.dumps({"ok": True}), flush=True)
    except Exception as e:  # keep serving: one bad sentence must not stop the build
        print(json.dumps({"error": f"{type(e).__name__}: {e}"}), flush=True)
