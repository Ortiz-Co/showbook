"""Moves index.html between the live site and the design copy in Claude. They differ only in the lines below.
  python3 design/sync.py out DIR    write the design copy's files to DIR
  python3 design/sync.py in FILE    bring the design copy's index.html back as the live index.html
"""
import pathlib, shutil, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
SWAP = [('from"/merge.js"', 'from"./merge.js"'), ("import('/pdf.min.js')", "import('./pdf.min.js')"), ('href="/favicon.png"', 'href="favicon.png"'),
        ('url("/fonts/', 'url("fonts/'), ('<title>ShowBook</title>', '<title>ShowBook design</title>\n<meta name="claude:search" content="ShowBook design copy: a show planning app for a trade show contractor, with shows, tasks, teams, floor plans and a calendar. Uses made-up sample shows. For trying design changes before they go to the live site.">\n<script src="preview.js"></script>')]
FILES = ['merge.js', 'pdf.min.js', 'pdf.worker.min.js', 'favicon.png', 'ortiz-and-co-logo.svg', 'fonts/CrimsonPro-Variable.woff2', 'fonts/Inter-Variable.woff2']
def swap(s, pairs):
    for a, b in pairs:
        if a not in s: sys.exit(f'Not found, so nothing was written: {a[:60]}')
        s = s.replace(a, b)
    return s
if sys.argv[1] == 'out':
    d = pathlib.Path(sys.argv[2]); (d / 'fonts').mkdir(parents=True, exist_ok=True)
    (d / 'index.html').write_text(swap((ROOT / 'index.html').read_text(), SWAP))
    shutil.copy(ROOT / 'design/preview.js', d / 'preview.js')
    for f in FILES: shutil.copy(ROOT / f, d / f)
else:
    (ROOT / 'index.html').write_text(swap(pathlib.Path(sys.argv[2]).read_text(), [(b, a) for a, b in SWAP]))
print('done')
