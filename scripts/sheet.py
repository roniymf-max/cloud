import sys, glob, os
from PIL import Image, ImageDraw
d = sys.argv[1]; out = sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4
fs = sys.argv[4].split(',') if len(sys.argv) > 4 else None
files = [os.path.join(d, f's{float(x):.2f}.png') for x in fs] if fs else sorted(glob.glob(d + '/s*.png'), key=lambda p: float(os.path.basename(p)[1:-4]))
w, h = 360, 640
rows = (len(files) + cols - 1) // cols
sh = Image.new('RGB', (cols * w, rows * h), 'black')
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB').resize((w, h))
    ImageDraw.Draw(im).text((8, 8), os.path.basename(f)[1:-4], fill='yellow')
    sh.paste(im, ((i % cols) * w, (i // cols) * h))
sh.save(out)
