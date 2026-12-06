#!/usr/bin/env python3
"""Build dist/index.html: page.html with the fonts and data.json embedded.

Fonts are downloaded from their exact Google Fonts URLs and checked against
known checksums, so every build embeds byte-identical fonts.
"""
import base64, hashlib, os, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'assets', 'fonts')
FONTS = [
    ('Inter', '100 900', 'swap', 'inter.woff2',
     'https://fonts.gstatic.com/s/inter/v20/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2',
     '3100e775e8616cd2611beecfa23a4263d7037586789b43f035236a2e6fbd4c62'),
    ('Manrope', '200 800', 'swap', 'manrope.woff2',
     'https://fonts.gstatic.com/s/manrope/v23/xn7gYHE41ni1AdIRggexSg.woff2',
     '8c2def024c1bf31aacf3624ae3c4d701269b4ec3dc765c04830839f0d36b2d9e'),
    ('Material Symbols Outlined', '400', 'block', 'icons.woff2',
     'https://fonts.gstatic.com/l/font?kit=kJF4BvYX7BgnkSrUwT8OhrdQw4oELdPIeeII9v6oDMzBwG-RpA6RzaxHMPdY40KH8nGzv3fzfVJU22ZZLsYEpzC_1ver5Y0Rzu4--fZoyVYAN67NK7cVw1BeqqFt6cOF5sT7Q0RPd0yz0UeiXHE5gnVavOxGzsMGvddIvW0S1gXWHFS8NGTv0MGFtX7i&skey=b8dc2088854b122f&v=v389',
     '457921eb68cbedd04e9e7a4616aa9f91e9b0d36d0ca8e379e83dab3a54123b27'),
]


def font(fname, url, sha):
    path = os.path.join(CACHE, fname)
    if os.path.exists(path):
        b = open(path, 'rb').read()
        if hashlib.sha256(b).hexdigest() == sha:
            return b
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    b = urllib.request.urlopen(req, timeout=60).read()
    if hashlib.sha256(b).hexdigest() != sha:
        sys.exit(f'Font {fname} changed at the source (checksum mismatch). Not building.')
    os.makedirs(CACHE, exist_ok=True)
    open(path, 'wb').write(b)
    return b


def main(out):
    faces = []
    for fam, wt, disp, fname, url, sha in FONTS:
        b = base64.b64encode(font(fname, url, sha)).decode()
        faces.append("@font-face{font-family:'%s';font-style:normal;font-weight:%s;font-display:%s;src:url(data:font/woff2;base64,%s) format('woff2')}" % (fam, wt, disp, b))
    t = open(os.path.join(ROOT, 'page.html'), encoding='utf-8').read()
    assert '/*FONTS*/' in t and '<!--DATA-->' in t, 'page.html is missing its /*FONTS*/ or <!--DATA--> slot'
    import json
    data = json.dumps(json.load(open(os.path.join(ROOT, 'data.json'), encoding='utf-8')), ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    html = t.replace('/*FONTS*/', '\n'.join(faces)).replace('<!--DATA-->', data)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf-8').write(html)
    print(out, len(html.encode()), 'bytes')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'dist', 'index.html'))
