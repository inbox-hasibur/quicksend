#!/usr/bin/env python3
"""Generate crisp QuickSend app icons for Android, Desktop (Win/Mac/Linux), iOS, and Web."""

import math
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def arc_to_points(x0, y0, rx, ry, x_rot, large_arc, sweep, x1, y1, steps=24):
    """Convert SVG elliptical arc to polyline points (handles circular arcs cleanly)."""
    if (x0 == x1 and y0 == y1) or rx == 0 or ry == 0:
        return [(x1, y1)]
    rx, ry = abs(rx), abs(ry)
    phi = math.radians(x_rot)
    cos_p, sin_p = math.cos(phi), math.sin(phi)
    dx2, dy2 = (x0 - x1) / 2.0, (y0 - y1) / 2.0
    x1p = cos_p * dx2 + sin_p * dy2
    y1p = -sin_p * dx2 + cos_p * dy2

    lam = (x1p ** 2) / (rx ** 2) + (y1p ** 2) / (ry ** 2)
    if lam > 1.0:
        s = math.sqrt(lam)
        rx *= s
        ry *= s

    num = max(0.0, rx**2 * ry**2 - rx**2 * y1p**2 - ry**2 * x1p**2)
    den = rx**2 * y1p**2 + ry**2 * x1p**2
    coef = math.sqrt(num / den) if den != 0 else 0.0
    if large_arc == sweep:
        coef = -coef

    cxp = coef * (rx * y1p / ry)
    cyp = coef * (-ry * x1p / rx)
    cx = cos_p * cxp - sin_p * cyp + (x0 + x1) / 2.0
    cy = sin_p * cxp + cos_p * cyp + (y0 + y1) / 2.0

    def angle(ux, uy, vx, vy):
        dot = ux * vx + uy * vy
        n = math.sqrt((ux**2 + uy**2) * (vx**2 + vy**2))
        a = math.acos(max(-1.0, min(1.0, dot / n)))
        return -a if (ux * vy - uy * vx) < 0 else a

    ux, uy = (x1p - cxp) / rx, (y1p - cyp) / ry
    vx, vy = (-x1p - cxp) / rx, (-y1p - cyp) / ry
    theta1 = angle(1.0, 0.0, ux, uy)
    dtheta = angle(ux, uy, vx, vy)
    if not sweep and dtheta > 0:
        dtheta -= 2 * math.pi
    elif sweep and dtheta < 0:
        dtheta += 2 * math.pi

    pts = []
    for i in range(1, steps + 1):
        t = theta1 + dtheta * (i / steps)
        xp = rx * math.cos(t)
        yp = ry * math.sin(t)
        x = cos_p * xp - sin_p * yp + cx
        y = sin_p * xp + cos_p * yp + cy
        pts.append((x, y))
    return pts


def quicksend_bolt_polygon():
    """Exact bolt path from public/icon.svg in 32x32 viewBox space (translated +4, +4)."""
    tx, ty = 4.0, 4.0
    pts = []
    cx, cy = 15.914, 4.0
    pts.append((cx, cy))

    def arc(rx, ry, large_arc, sweep, dx, dy, rel=True):
        nonlocal cx, cy
        nx, ny = (cx + dx, cy + dy) if rel else (dx, dy)
        pts.extend(arc_to_points(cx, cy, rx, ry, 0, large_arc, sweep, nx, ny))
        cx, cy = nx, ny

    def line(dx, dy, rel=True):
        nonlocal cx, cy
        nx, ny = (cx + dx, cy + dy) if rel else (dx, dy)
        pts.append((nx, ny))
        cx, cy = nx, ny

    # Exact path from public/icon.svg:
    # M15.914 4 a1.5 1.5 0 0 0-2.474-1.561 l-9 9 A1.5 1.5 0 0 0 5.5 14
    # h4.002 a.5.5 0 0 1 .471.666 L8.086 20 a1.5 1.5 0 0 0 2.475 1.56
    # l9-9 A1.5 1.5 0 0 0 18.5 10 h-3.997 a.5.5 0 0 1-.472-.667 z
    arc(1.5, 1.5, 0, 0, -2.474, -1.561, rel=True)
    line(-9.0, 9.0, rel=True)
    arc(1.5, 1.5, 0, 0, 5.5, 14.0, rel=False)
    line(4.002, 0.0, rel=True)
    arc(0.5, 0.5, 0, 1, 0.471, 0.666, rel=True)
    line(8.086, 20.0, rel=False)
    arc(1.5, 1.5, 0, 0, 2.475, 1.56, rel=True)
    line(9.0, -9.0, rel=True)
    arc(1.5, 1.5, 0, 0, 18.5, 10.0, rel=False)
    line(-3.997, 0.0, rel=True)
    arc(0.5, 0.5, 0, 1, -0.472, -0.667, rel=True)

    return [(x + tx, y + ty) for x, y in pts]


def render_icon(size: int, rounded: bool = True, padding_ratio: float = 0.0) -> Image.Image:
    """Render supersampled QuickSend icon."""
    ss = 4
    canvas_size = size * ss
    mode = "RGBA" if rounded else "RGB"
    bg_color = (0, 0, 0, 0) if rounded else (17, 24, 39)
    img = Image.new(mode, (canvas_size, canvas_size), bg_color)
    draw = ImageDraw.Draw(img)

    # Dark tactile rounded square background matching QuickSend #111827 / #171717
    fill_bg = (23, 23, 23, 255) if rounded else (23, 23, 23)
    if rounded:
        radius = canvas_size * 0.25  # 8/32 from icon.svg
        draw.rounded_rectangle([0, 0, canvas_size - 1, canvas_size - 1], radius=radius, fill=fill_bg)
    else:
        draw.rectangle([0, 0, canvas_size, canvas_size], fill=fill_bg)

    # Draw bolt scaled into inner box
    inner = canvas_size * (1.0 - 2.0 * padding_ratio)
    offset = canvas_size * padding_ratio
    scale = inner / 32.0
    bolt_pts = [(offset + x * scale, offset + y * scale) for x, y in quicksend_bolt_polygon()]
    fill_bolt = (255, 255, 255, 255) if rounded else (255, 255, 255)
    draw.polygon(bolt_pts, fill=fill_bolt)

    return img.resize((size, size), Image.Resampling.LANCZOS)


def save_icon(path: str, img: Image.Image):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, format="PNG")
    print(f"Generated {os.path.relpath(path, ROOT)} ({img.size[0]}x{img.size[1]})")


def main():
    # Android launcher mipmaps
    for density, size in [
        ("mdpi", 48),
        ("hdpi", 72),
        ("xhdpi", 96),
        ("xxhdpi", 144),
        ("xxxhdpi", 192),
    ]:
        save_icon(
            os.path.join(ROOT, f"android/res/mipmap-{density}/ic_launcher.png"),
            render_icon(size, rounded=True),
        )

    # Desktop icons (512 PNG + multi-res ICO)
    desktop_512 = render_icon(512, rounded=True)
    save_icon(os.path.join(ROOT, "desktop/build/icon.png"), desktop_512)
    ico_path = os.path.join(ROOT, "desktop/build/icon.ico")
    desktop_512.save(
        ico_path,
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"Generated {os.path.relpath(ico_path, ROOT)} (multi-size ICO)")

    # iOS AppIcon (Apple forbids alpha channel in 1024x1024 marketing icon)
    save_icon(
        os.path.join(ROOT, "ios/QuickSend/Assets.xcassets/AppIcon.appiconset/icon-1024.png"),
        render_icon(1024, rounded=False, padding_ratio=0.06),
    )

    # Public PWA icons
    save_icon(os.path.join(ROOT, "public/icon-192.png"), render_icon(192, rounded=True))
    save_icon(os.path.join(ROOT, "public/icon-512.png"), render_icon(512, rounded=True))


if __name__ == "__main__":
    main()
