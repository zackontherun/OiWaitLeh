import sys; from PIL import Image
o, h, *p = sys.argv[1:]; I = [Image.open(x).convert('RGB') for x in p]; I = [i.resize((int(i.width * int(h) / i.height), int(h))) for i in I]; W = Image.new('RGB', (sum(i.width for i in I), int(h))); x = 0
for i in I: W.paste(i, (x, 0)); x += i.width
W.save(o)
