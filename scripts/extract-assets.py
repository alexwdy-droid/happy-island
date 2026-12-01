#!/usr/bin/env python3
"""从原单文件 HTML 无损提取汉字笔顺 JSON 与音标 M4A 音频到 public/ 目录。"""
from __future__ import annotations

import base64
import json
import math
import os
import re
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE_HTML = ROOT.parent / "26个字母练习v3.0.html"
DATA_DIR = ROOT / "public" / "data"
AUDIO_DIR = ROOT / "public" / "audio" / "phonics"
ICONS_DIR = ROOT / "public" / "icons"


def extract_json_const(text: str, name: str) -> dict:
    m = re.search(rf"const\s+{re.escape(name)}\s*=\s*(\{{.*?\}});", text)
    if not m:
        raise RuntimeError(f"未能在原 HTML 中找到 const {name}")
    return json.loads(m.group(1))


def write_png(path: Path, width: int, height: int, rgba: bytes) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw_rows = bytearray()
    stride = width * 4
    for y in range(height):
        raw_rows.append(0)  # filter type 0
        raw_rows.extend(rgba[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw_rows), 9))
        + chunk(b"IEND", b"")
    )
    path.write_bytes(png)


def point_in_poly(x: float, y: float, poly: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y):
            x_int = (x2 - x1) * (y - y1) / (y2 - y1) + x1
            if x < x_int:
                inside = not inside
    return inside


def generate_pwa_icon(path: Path, size: int) -> None:
    """生成带圆角渐变与五角星的 PWA PNG 图标（零外部依赖）。"""
    cx = cy = size / 2.0
    r_outer = size * 0.31
    r_inner = size * 0.14
    star_pts: list[tuple[float, float]] = []
    for k in range(10):
        angle = -math.pi / 2 + k * math.pi / 5
        r = r_outer if k % 2 == 0 else r_inner
        star_pts.append((cx + r * math.cos(angle), cy + r * math.sin(angle)))

    corner = size * 0.22
    buf = bytearray(size * size * 4)
    for y in range(size):
        for x in range(size):
            # 圆角矩形边界判断
            dx = max(corner - x, 0.0, x - (size - 1 - corner))
            dy = max(corner - y, 0.0, y - (size - 1 - corner))
            dist = math.hypot(dx, dy)
            idx = (y * size + x) * 4
            if dist > corner + 0.5:
                buf[idx : idx + 4] = b"\x00\x00\x00\x00"
                continue
            alpha = 255 if dist <= corner - 0.5 else int(max(0.0, min(1.0, corner + 0.5 - dist)) * 255)
            t = (x + y) / (2.0 * size)
            if point_in_poly(x + 0.5, y + 0.5, star_pts):
                ty = (y - (cy - r_outer)) / (2.0 * r_outer)
                ty = max(0.0, min(1.0, ty))
                r_c = int(255 * (1 - ty) + 255 * ty)
                g_c = int(228 * (1 - ty) + 169 * ty)
                b_c = int(107 * (1 - ty) + 40 * ty)
            else:
                r_c = int(255 * (1 - t) + 255 * t)
                g_c = int(233 * (1 - t) + 179 * t)
                b_c = int(203 * (1 - t) + 206 * t)
            buf[idx] = r_c
            buf[idx + 1] = g_c
            buf[idx + 2] = b_c
            buf[idx + 3] = alpha
    write_png(path, size, size, bytes(buf))


def main() -> None:
    if not SOURCE_HTML.exists():
        raise FileNotFoundError(f"找不到源文件: {SOURCE_HTML}")
    text = SOURCE_HTML.read_text(encoding="utf-8")

    # 1. 提取汉字笔顺 JSON
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    hz_stroke = extract_json_const(text, "HZ_STROKE")
    hz_out = DATA_DIR / "hz-stroke.json"
    hz_out.write_text(json.dumps(hz_stroke, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[OK] 提取汉字笔顺: {len(hz_stroke)} 个汉字 -> {hz_out} ({hz_out.stat().st_size:,} bytes)")

    # 2. 提取音标 M4A 音频
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    ph_audio = extract_json_const(text, "PH_AUDIO")
    total_audio_bytes = 0
    keys = sorted(ph_audio.keys())
    for key in keys:
        raw = base64.b64decode(ph_audio[key])
        out = AUDIO_DIR / f"{key}.m4a"
        out.write_bytes(raw)
        total_audio_bytes += len(raw)
    manifest_out = AUDIO_DIR / "manifest.json"
    manifest_out.write_text(json.dumps(keys, ensure_ascii=False), encoding="utf-8")
    print(f"[OK] 提取音标音频: {len(keys)} 个 M4A 文件 -> {AUDIO_DIR} (总计 {total_audio_bytes:,} bytes)")

    # 3. 生成 PWA PNG 图标
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    for sz in (192, 512):
        icon_path = ICONS_DIR / f"icon-{sz}.png"
        generate_pwa_icon(icon_path, sz)
        print(f"[OK] 生成 PWA 图标: {icon_path} ({icon_path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
