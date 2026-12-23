"""Bundle Retro Player into one Spicetify extension file (and assets.js for the test pages)."""
import base64, json, os
HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
tex = {f[:-5]: 'data:image/webp;base64,' + b64('tex/' + f) for f in sorted(os.listdir('tex')) if f.endswith('.webp')}

# every typeface: family, the weights this one file answers for (so no weight is ever faked), style, file
FACES = [
    ('Jost', '100 449', 'normal', 'jost-latin-400-normal'), ('Jost', '450 549', 'normal', 'jost-latin-500-normal'),
    ('Jost', '550 649', 'normal', 'jost-latin-600-normal'), ('Jost', '650 1000', 'normal', 'jost-latin-700-normal'),
    ('IBM Plex Sans Arabic', '100 549', 'normal', 'ibm-plex-sans-arabic-arabic-500-normal'), ('IBM Plex Sans Arabic', '550 1000', 'normal', 'ibm-plex-sans-arabic-arabic-600-normal'),
    ('Archivo', '100 549', 'normal', 'archivo-latin-500-normal'), ('Archivo', '550 649', 'normal', 'archivo-latin-600-normal'), ('Archivo', '650 1000', 'normal', 'archivo-latin-700-normal'),
    ('Barlow Condensed', '100 549', 'normal', 'barlow-condensed-latin-500-normal'), ('Barlow Condensed', '550 649', 'normal', 'barlow-condensed-latin-600-normal'),
    ('Barlow Condensed', '650 1000', 'normal', 'barlow-condensed-latin-700-normal'), ('Barlow Condensed', '100 1000', 'italic', 'barlow-condensed-latin-700-italic'),
    ('Barlow Semi Condensed', '100 1000', 'normal', 'barlow-semi-condensed-latin-600-normal'),
    ('Hanken Grotesk', '100 449', 'normal', 'hanken-grotesk-latin-400-normal'), ('Hanken Grotesk', '450 549', 'normal', 'hanken-grotesk-latin-500-normal'),
    ('Hanken Grotesk', '550 1000', 'normal', 'hanken-grotesk-latin-600-normal'),
    ('Krona One', '100 1000', 'normal', 'krona-one-latin-400-normal'),
    ('Courier Prime', '100 1000', 'normal', 'courier-prime-latin-400-normal'), ('Caveat', '100 1000', 'normal', 'caveat-latin-600-normal'),
]
fonts = {f: 'data:font/woff2;base64,' + b64(f'tex/{f}.woff2') for *_, f in FACES}
faces = [list(f) for f in FACES]
fontcss = ''.join(f"@font-face{{font-family:'{fam}';font-weight:{w};font-style:{st};src:url({fonts[f]}) format('woff2')}}" for fam, w, st, f in FACES)

head = ('// Retro Player for Spotify (Spicetify extension). Fonts: Jost, IBM Plex Sans Arabic, Archivo, Barlow Condensed, Barlow Semi Condensed, '
        'Hanken Grotesk, Krona One, Courier Prime and Caveat, all under the SIL Open Font License 1.1.\n'
        'window.__RETRO_ASSETS=' + json.dumps({'tex': tex, 'fonts': fonts, 'faces': faces}) + ';\n')
out = head + '\n'.join(open(f).read() for f in ('engine.js', 'studio.js', 'runtime.js'))
os.makedirs('../dist', exist_ok=True)
open('../dist/retroplayer.js', 'w').write(out)
open('assets.js', 'w').write('window.RP_TEX=' + json.dumps(tex) + ';\nwindow.RP_FONTCSS=' + json.dumps(fontcss) + ';\n')
print(len(out), 'bytes')
