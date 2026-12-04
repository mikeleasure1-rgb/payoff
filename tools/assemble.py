#!/usr/bin/env python3
"""Assemble index.html from a source folder. Same method as the V4.0/V4.0.1 stage-v3-2.sh.
usage: assemble.py <srcdir> <outdir>
Writes <outdir>/index.html plus the static files (sw.js, manifest, icons)."""
import base64, re, sys, shutil, os
src, out = sys.argv[1], sys.argv[2]
rd = lambda p: open(os.path.join(src, p), encoding='utf-8').read()   # text mode, like the original
head = rd('head.html')
head = head.replace('/*FONT*/', base64.b64encode(open(os.path.join(src, 'assets/inter-sub.woff2'), 'rb').read()).decode())
head = head.replace('/*ICON192*/', rd('assets/icon192.b64').strip())
head = head.replace('/*BUILD*/', re.search(r"VERSION='([^']+)'", rd('static/sw.js')).group(1))
order = [l.split(None, 1) for l in rd('BUILD-ORDER.txt').splitlines() if l.strip() and not l.startswith('#')]
css = [f for k, f in order if k == 'css']
js = [f for k, f in order if k == 'js']
head = head.replace('/*V32CSS*/', '\n'.join(rd(f) for f in css))
html = head + '<script>\n"use strict";\n' + '\n'.join(rd(f) for f in js) + '\n</script>\n</body>\n</html>\n'
os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
for f in sorted(os.listdir(os.path.join(src, 'static'))):
    if f != 'README.txt':
        shutil.copyfile(os.path.join(src, 'static', f), os.path.join(out, f))
