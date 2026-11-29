# 19차: 안드로이드 앱 아이콘·시작 화면을 디자이너 강아지 그림(assets/art/dog/adult_happy0.png)으로 만든다.
# 코드로 새 그림을 그리지 않고, 디자이너 그림을 정수 배로 키워(도트 그대로) 밤 보라 바탕에 놓기만 한다.
# 디자이너가 앱 아이콘을 따로 그려 주면 그 그림으로 바꾼다 (docs/ANDROID_APP.md).
# 사용: python3 art_source/app_icons_out.py   (invest-rpg 폴더에서)
from PIL import Image, ImageDraw

BG = (12, 8, 24, 255)  # 게임 바탕색 #0c0818
SRC = 'assets/art/dog/adult_happy0.png'
RES = 'android/app/src/main/res'

dog = Image.open(SRC).convert('RGBA')
dog = dog.crop(dog.getbbox())


def place(canvas, box_w, box_h, frac):
    """canvas 가운데에 강아지를 (가로·세로의 frac 안에 들어가는) 가장 큰 정수 배로 놓는다"""
    k = max(1, int(min(box_w * frac / dog.width, box_h * frac / dog.height)))
    d = dog.resize((dog.width * k, dog.height * k), Image.NEAREST)
    canvas.alpha_composite(d, ((box_w - d.width) // 2, (box_h - d.height) // 2))
    return canvas


DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for name, s in DENS.items():
    n = round(48 * s)
    sq = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    ImageDraw.Draw(sq).rounded_rectangle((0, 0, n - 1, n - 1), radius=round(n * 0.18), fill=BG)
    place(sq, n, n, 0.78).save(f'{RES}/mipmap-{name}/ic_launcher.png')
    rd = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    ImageDraw.Draw(rd).ellipse((0, 0, n - 1, n - 1), fill=BG)
    place(rd, n, n, 0.66).save(f'{RES}/mipmap-{name}/ic_launcher_round.png')
    f = round(108 * s)  # 적응형 아이콘 앞면: 가운데 72/108 안전 영역 안에
    place(Image.new('RGBA', (f, f), (0, 0, 0, 0)), f, f, 0.6).save(f'{RES}/mipmap-{name}/ic_launcher_foreground.png')

import glob
for p in glob.glob(f'{RES}/drawable*/splash.png'):
    w, h = Image.open(p).size
    place(Image.new('RGBA', (w, h), BG), w, h, 0.3).convert('RGB').save(p)
print('ok')
