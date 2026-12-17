"""Bundle Retro Player into one Spicetify extension file."""
import base64, json, os
import os
HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
tex = {f[:-5]: 'data:image/webp;base64,' + b64('tex/' + f) for f in sorted(os.listdir('tex')) if f.endswith('.webp')}
fonts = {f'jost{w}': 'data:font/woff2;base64,' + b64(f'tex/jost-latin-{w}-normal.woff2') for w in (400, 500, 600, 700)}
for w in (500, 600):
    fonts[f'ar{w}'] = 'data:font/woff2;base64,' + b64(f'tex/ibm-plex-sans-arabic-arabic-{w}-normal.woff2')
head = ('// Retro Player for Spotify (Spicetify extension). Fonts: Jost and IBM Plex Sans Arabic, both under the SIL Open Font License 1.1.\n'
        'window.__RETRO_ASSETS=' + json.dumps({'tex': tex, 'fonts': fonts}) + ';\n')
out = head + open('engine.js').read() + '\n' + open('runtime.js').read()
os.makedirs('../dist', exist_ok=True)
open('../dist/retroplayer.js', 'w').write(out)
print(len(out), 'bytes')
