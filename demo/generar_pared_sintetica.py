#!/usr/bin/env python3
"""Clip sintético de práctica contra la pared (640×360, 30 fps, ~3 s). Sin personas."""
import subprocess
import sys

import numpy as np

W, H, FPS = 640, 360, 30
# Tres idas. La pelota sale grande y baja, llega pequeña y alta, y vuelve.
# (frame inicial inclusive, frame final exclusive, x0, y0, r0, x1, y1, r1)
TRAMOS = [
    (0, 6, 470, 312, 18, 492, 296, 18),
    (6, 16, 492, 296, 18, 220, 100, 5),
    (16, 26, 220, 100, 5, 188, 308, 18),
    (26, 36, 188, 308, 18, 430, 118, 5),
    (36, 47, 430, 118, 5, 468, 304, 17),
    (47, 56, 468, 304, 17, 300, 78, 5),
    (56, 72, 300, 78, 5, 450, 300, 16),
    (72, 90, 450, 300, 16, 470, 292, 16),
]
N = 90
AMARILLO = np.array([223, 255, 48], dtype=np.float32)
GRAFITI = (108, 46, 7)


def pelota(i):
    for a, b, x0, y0, r0, x1, y1, r1 in TRAMOS:
        if a <= i < b:
            u = 0 if b == a else (i - a) / (b - a)
            return (x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, r0 + (r1 - r0) * u)
    return (470, 292, 16)


def disco(img, cx, cy, r, color):
    r = max(1.0, r)
    x0, x1 = max(0, int(cx - r - 1)), min(W, int(cx + r + 2))
    y0, y1 = max(0, int(cy - r - 1)), min(H, int(cy + r + 2))
    if x0 >= x1 or y0 >= y1:
        return
    ys, xs = np.ogrid[y0:y1, x0:x1]
    m = (xs - cx) ** 2 + (ys - cy) ** 2 <= r * r
    img[y0:y1, x0:x1][m] = color


def cuadro(i):
    img = np.zeros((H, W, 3), dtype=np.uint8)
    img[:] = (12, 40, 24)
    img[30:220, 80:560] = (51, 65, 85)
    img[30:33, 80:560] = (226, 232, 240)
    img[217:220, 80:560] = (226, 232, 240)
    img[30:220, 80:83] = (226, 232, 240)
    img[30:220, 557:560] = (226, 232, 240)
    img[300:302, 40:600] = (226, 232, 240)
    disco(img, *GRAFITI, (250, 220, 40))
    x, y, r = pelota(i)
    disco(img, x + 6, y + 8, r, (0, 0, 0))
    disco(img, x, y, r, AMARILLO)
    return img


def main():
    destino = sys.argv[1] if len(sys.argv) > 1 else "demo/pared_sintetica.mp4"
    cmd = [
        "ffmpeg", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
        "-r", str(FPS), "-i", "-", "-an", "-c:v", "libx264", "-profile:v", "baseline",
        "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", destino,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    for i in range(N):
        proc.stdin.write(cuadro(i).tobytes())
    proc.stdin.close()
    if proc.wait() != 0:
        raise SystemExit("ffmpeg falló")
    print(destino, N, "cuadros")


if __name__ == "__main__":
    main()
