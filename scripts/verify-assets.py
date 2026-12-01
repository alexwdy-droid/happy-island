#!/usr/bin/env python3
"""校验 public/data/hz-stroke.json 与 public/audio/phonics/*.m4a 与原单文件 HTML 100% 一致。"""
from __future__ import annotations

import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE_HTML = ROOT.parent / "26个字母练习v3.0.html"


def extract_json_const(text: str, name: str) -> dict:
    m = re.search(rf"const\s+{re.escape(name)}\s*=\s*(\{{.*?\}});", text)
    if not m:
        raise RuntimeError(f"Missing const {name}")
    return json.loads(m.group(1))


def main() -> int:
    text = SOURCE_HTML.read_text(encoding="utf-8")
    src_hz = extract_json_const(text, "HZ_STROKE")
    dst_hz = json.loads((ROOT / "public" / "data" / "hz-stroke.json").read_text(encoding="utf-8"))
    if src_hz != dst_hz:
        print(f"[FAIL] hz-stroke.json 不一致: src={len(src_hz)}, dst={len(dst_hz)}")
        return 1
    print(f"[PASS] hz-stroke.json 校验通过 ({len(dst_hz)} 个汉字 100% 一致)")

    src_ph = extract_json_const(text, "PH_AUDIO")
    audio_dir = ROOT / "public" / "audio" / "phonics"
    for key, b64 in src_ph.items():
        expected = base64.b64decode(b64)
        fpath = audio_dir / f"{key}.m4a"
        if not fpath.exists():
            print(f"[FAIL] 缺少音频文件: {fpath}")
            return 1
        actual = fpath.read_bytes()
        if actual != expected:
            print(f"[FAIL] 音频字节不一致: {fpath}")
            return 1
        if b"ftyp" not in actual[:16]:
            print(f"[FAIL] 非合法 M4A 头: {fpath}")
            return 1
    print(f"[PASS] phonics/*.m4a 校验通过 ({len(src_ph)} 个音标音频 100% 一致)")

    for sz in (192, 512):
        p = ROOT / "public" / "icons" / f"icon-{sz}.png"
        if not p.exists() or p.read_bytes()[:8] != b"\x89PNG\r\n\x1a\n":
            print(f"[FAIL] PWA 图标缺失或格式异常: {p}")
            return 1
    print("[PASS] PWA 图标校验通过 (192px & 512px)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
