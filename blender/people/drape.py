"""drape.py who [subdivision] : sews and settles the clothes, for person.py and heads.py to pick up"""
import sys, os, pickle, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mh, view, wardrobe
who = sys.argv[1]; sub = int(sys.argv[2]) if len(sys.argv) > 2 else 2; t = time.time(); view.reset(); _, G = wardrobe.dress(who, sub)
for n in ('cloth', 'cloth2'): pickle.dump(G, open(f'{mh.WORK}/{who}_{n}.pkl', 'wb'))
print(who, {k: len(g['v']) for k, g in G.items()}, f'{time.time() - t:.0f}s')
