"""Turns the showcase film into the animated WebP that plays inside the README.

Usage: python scripts/demo/preview.py [film.mp4] [out.webp] [width] [fps] [quality]
"""
import sys

import cv2
from PIL import Image

film, out, width, fps, quality = (sys.argv[1:] + [None] * 5)[:5]
film = film or 'docs/media/cubelab-showcase.mp4'
out = out or 'docs/media/cubelab-showcase.webp'
width, fps, quality = int(width or 960), float(fps or 20), int(quality or 84)

video = cv2.VideoCapture(film)
rate = video.get(cv2.CAP_PROP_FPS)
height = round(width * video.get(cv2.CAP_PROP_FRAME_HEIGHT) / video.get(cv2.CAP_PROP_FRAME_WIDTH))
frames, index, due = [], 0, 0.0
while True:
    ok, frame = video.read()
    if not ok:
        break
    if index >= due:
        due += rate / fps
        small = cv2.resize(frame, (width, height), interpolation=cv2.INTER_AREA)
        frames.append(Image.fromarray(cv2.cvtColor(small, cv2.COLOR_BGR2RGB)))
    index += 1
frames[0].save(out, save_all=True, append_images=frames[1:], duration=round(1000 / fps), loop=0, quality=quality, method=4)
print(f'{out}: {len(frames)} frames, {width}x{height}')
