#!/usr/bin/env python3
"""Merge verified fill files (fills/*.json) into data.json.

Each fill names one item by id and gives only the fields it fills, plus a
source for every field. Logos are given as an official https URL: this
script downloads the file itself and stores it as a data: URI, so nobody
ever copies logo data by hand.

Exit code 1 (and nothing written) if any fill is invalid.
"""
import base64, glob, json, os, re, shutil, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data.json')
FILLS = os.path.join(ROOT, 'fills')
DONE = os.path.join(FILLS, 'done')
LOGOS = os.path.join(ROOT, 'assets', 'logos')

CONNECTOR_FIELDS = {'desc', 'source', 'logo_url'}
SKILL_FIELDS = {'desc', 'trigger', 'freq', 'source', 'commands'}
MAX_TEXT = 500
MAX_LOGO = 100_000
MIME = {'image/svg+xml': 'svg', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp'}
SVG_BAD = re.compile(r'<script|\son\w+\s*=|<foreignObject|<iframe|<embed|<object|(?:xlink:)?href\s*=\s*["\'](?!#)', re.I)


def write_data(d):
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    out = '{"generated":' + j(d['generated'])
    for k in ('connectors', 'skills', 'links'):
        out += ',\n"' + k + '":[\n' + ',\n'.join(j(x) for x in d[k]) + '\n]'
    out += '\n}\n'
    assert json.loads(out) == d
    open(DATA, 'w', encoding='utf-8').write(out)


def text(v, name, errs, short=False):
    if not isinstance(v, str) or not v.strip():
        errs.append(f'{name} must be a non-empty string'); return
    if len(v) > (120 if short else MAX_TEXT):
        errs.append(f'{name} is too long ({len(v)} chars)')


def https(u, name, errs):
    if not isinstance(u, str) or not u.startswith('https://') or ' ' in u:
        errs.append(f'{name} must be an https:// URL')


def fetch_logo(url, errs):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 sparks-tools-bot'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            mime = r.headers.get_content_type()
            body = r.read(MAX_LOGO + 1)
    except Exception as e:
        errs.append(f'logo_url could not be downloaded: {e}'); return None
    if len(body) > MAX_LOGO:
        errs.append('logo is larger than 100 KB'); return None
    if mime not in MIME:
        if body.lstrip().startswith(b'<svg') or b'<svg' in body[:300]:
            mime = 'image/svg+xml'
        elif body.startswith(b'\x89PNG'):
            mime = 'image/png'
        else:
            errs.append(f'logo is not an image (got {mime})'); return None
    if mime == 'image/svg+xml' and SVG_BAD.search(body.decode('utf-8', 'replace')):
        errs.append('SVG logo contains scripts or outside links; refused'); return None
    return mime, body


def main():
    d = json.load(open(DATA, encoding='utf-8'))
    C = {c['id']: c for c in d['connectors']}
    S = {s['id']: s for s in d['skills']}
    files = sorted(glob.glob(os.path.join(FILLS, '*.json')))
    if not files:
        print('No fills to merge.'); return 0
    problems, changes, logos = [], [], []
    for path in files:
        name = os.path.basename(path)
        errs = []
        try:
            f = json.load(open(path, encoding='utf-8'))
        except Exception as e:
            problems.append(f'{name}: not valid JSON ({e})'); continue
        iid, fields, srcs = f.get('id'), f.get('fields') or {}, f.get('sources') or {}
        item = C.get(iid) or S.get(iid)
        if not item:
            problems.append(f'{name}: unknown id {iid!r}'); continue
        allowed = CONNECTOR_FIELDS if iid in C else SKILL_FIELDS
        extra = set(fields) - allowed
        if extra:
            errs.append(f'fields not allowed for this item: {sorted(extra)}')
        new = {}
        for k, v in fields.items():
            if k in extra or v is None:
                continue
            if not srcs.get(k):
                errs.append(f'{k} has no entry in "sources"'); continue
            if k in ('desc',):
                text(v, k, errs)
            elif k in ('trigger', 'freq'):
                text(v, k, errs, short=True)
            elif k == 'source':
                if not isinstance(v, dict):
                    errs.append('source must be {"label": ..., "url": ...}'); continue
                text(v.get('label'), 'source.label', errs, short=True); https(v.get('url'), 'source.url', errs)
                v = {'label': v.get('label'), 'url': v.get('url')}
            elif k == 'commands':
                if not isinstance(v, list) or not v:
                    errs.append('commands must be a non-empty list'); continue
                cl = []
                for i, c in enumerate(v):
                    if not isinstance(c, dict):
                        errs.append(f'commands[{i}] must be an object'); continue
                    text(c.get('cmd'), f'commands[{i}].cmd', errs, short=True)
                    text(c.get('does'), f'commands[{i}].does', errs)
                    ex = c.get('example')
                    if ex is not None:
                        text(ex, f'commands[{i}].example', errs)
                    cl.append({'cmd': c.get('cmd'), 'does': c.get('does'), 'example': ex})
                v = cl
            elif k == 'logo_url':
                https(v, k, errs)
                if errs:
                    continue
                got = fetch_logo(v, errs)
                if not got:
                    continue
                mime, body = got
                logos.append((iid, MIME[mime], body))
                new['logo'] = 'data:' + mime + ';base64,' + base64.b64encode(body).decode()
                continue
            new[k] = v
        if errs:
            problems += [f'{name}: {e}' for e in errs]; continue
        item.update(new)
        changes.append((path, iid, sorted(new)))
    if problems:
        print('FILLS REFUSED, nothing was merged:')
        for p in problems:
            print('  - ' + p)
        return 1
    write_data(d)
    os.makedirs(DONE, exist_ok=True); os.makedirs(LOGOS, exist_ok=True)
    for iid, ext, body in logos:
        open(os.path.join(LOGOS, f'{iid}.{ext}'), 'wb').write(body)
    for path, iid, ks in changes:
        shutil.move(path, os.path.join(DONE, os.path.basename(path)))
        print(f'merged {iid}: {", ".join(ks)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
