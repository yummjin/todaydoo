#!/usr/bin/env python3
"""
macOS 스타일 앱 아이콘 생성
- squircle 배경 (macOS 표준 22.5% radius)
- 로고를 85% 크기로 중앙 배치
- 흰 배경에 검정 로고 → 검정 배경에 흰 로고로 반전
"""

import sys
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

SIZE = 1024
LOGO_SCALE = 0.85  # 로고가 차지하는 비율
RADIUS_RATIO = 0.2237  # macOS squircle 근사값 (~22.37%)

# 배경색: 다크 차콜 (#1C1C1E - macOS system black과 유사)
BG_COLOR = (28, 28, 30)  # #1C1C1E

def make_squircle_mask(size: int, radius: int) -> Image.Image:
    """Anti-aliased squircle 마스크 생성 (2x 오버샘플링)"""
    scale = 4
    big = size * scale
    r = radius * scale

    mask = Image.new("L", (big, big), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle([0, 0, big - 1, big - 1], radius=r, fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    return mask


def invert_logo(logo: Image.Image) -> Image.Image:
    """흰 배경 + 검정 로고 → 투명 배경 + 흰 로고"""
    logo = logo.convert("RGBA")
    r, g, b, a = logo.split()

    # 픽셀이 밝을수록(흰색) 투명, 어두울수록(검정) 불투명한 흰 픽셀
    new_pixels = []
    for pr, pg, pb, pa in zip(r.getdata(), g.getdata(), b.getdata(), a.getdata()):
        brightness = (pr + pg + pb) / 3
        # 원본 알파가 없는 흰 배경 PNG: 밝으면 배경, 어두우면 로고
        alpha = int((255 - brightness) * (pa / 255))
        new_pixels.append((255, 255, 255, alpha))

    result = Image.new("RGBA", logo.size)
    result.putdata(new_pixels)
    return result


def main():
    script_dir = Path(__file__).parent
    repo_root = script_dir.parent
    source = repo_root / "client/public/icons/icon-512.png"
    out_mac = repo_root / "tauri/src-tauri/icons/mac-source.png"

    logo_raw = Image.open(source).convert("RGBA")

    # 1. 로고 반전 (검정 → 흰색)
    logo_white = invert_logo(logo_raw)

    # 2. 로고를 85% 크기로 리사이즈
    logo_size = int(SIZE * LOGO_SCALE)
    logo_resized = logo_white.resize((logo_size, logo_size), Image.LANCZOS)

    # 3. squircle 마스크 적용한 배경
    radius = int(SIZE * RADIUS_RATIO)
    mask = make_squircle_mask(SIZE, radius)

    bg = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    color_layer = Image.new("RGBA", (SIZE, SIZE), (*BG_COLOR, 255))
    bg.paste(color_layer, mask=mask)

    # 4. 로고를 중앙에 합성
    offset = (SIZE - logo_size) // 2
    bg.paste(logo_resized, (offset, offset), logo_resized)

    # 5. PNG로 저장
    out_mac.parent.mkdir(parents=True, exist_ok=True)
    bg.save(out_mac, "PNG")
    print(f"저장: {out_mac}")

    # 미리보기용 512x512도 저장
    preview = bg.resize((512, 512), Image.LANCZOS)
    preview_path = repo_root / "client/public/icons/icon-mac-preview.png"
    preview.save(preview_path, "PNG")
    print(f"미리보기: {preview_path}")


if __name__ == "__main__":
    main()
