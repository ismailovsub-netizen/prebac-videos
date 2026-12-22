"""Run after changing any video, list.json or app file: python3 build.py (needs ffprobe)."""
import hashlib, json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).parent
SUBJECTS = ['physics', 'chemistry', 'maths', 'biology', 'english']
videos, errors = [], []
for s in SUBJECTS:
    folder = ROOT / 'videos' / s
    if not folder.is_dir():
        print('no videos yet:', s)
        continue
    listed = json.loads((folder / 'list.json').read_text('utf-8'))
    for name in {p.name for p in folder.glob('*.mp4')} - {v['file'] for v in listed}:
        errors.append(f'{s}/{name} is not in list.json')
    for v in listed:
        mp4 = folder / v['file']
        if not mp4.is_file():
            errors.append(f'{s}/{v["file"]} is missing')
            continue
        probe = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries',
            'format=duration:stream=codec_name,codec_type', '-of', 'json', str(mp4)]))
        codecs = {x['codec_name'] for x in probe['streams'] if x['codec_type'] in ('video', 'audio')}
        if not codecs <= {'h264', 'aac'} or 'h264' not in codecs:
            errors.append(f'{s}/{v["file"]} has {codecs}, and iPhones need h264 with aac')
        size = mp4.stat().st_size
        if size > 100e6:
            errors.append(f'{s}/{v["file"]} is over GitHub\'s 100 MB file limit')
        vtt = mp4.with_suffix('.vtt')
        videos.append(dict(s=s, file=v['file'], title=v['title'], section=v['section'], sec=round(float(probe['format']['duration'])),
            bytes=size, v=hashlib.sha256(mp4.read_bytes()).hexdigest()[:8], vtt=vtt.read_text('utf-8') if vtt.is_file() else ''))
total = sum(v['bytes'] for v in videos)
if total > 950e6:
    errors.append(f'{total / 1e6:.0f} MB in all, and GitHub Pages allows 1 GB')
if errors:
    sys.exit('\n'.join(errors))

(ROOT / 'videos.js').write_text('const VIDEOS = ' + json.dumps(videos, ensure_ascii=False, indent=0) + ';\n', 'utf-8')
sw = (ROOT / 'sw.js').read_text('utf-8')
files = re.findall(r"'([^']+\.(?:html|js|png|webmanifest))'", re.search(r'const FILES = .*', sw)[0])
version = hashlib.sha256(b''.join((ROOT / f).read_bytes() for f in files)).hexdigest()[:10]
(ROOT / 'sw.js').write_text(re.sub(r"(const CACHE = 'prebac-videos-)[^']*", r'\g<1>' + version, sw), 'utf-8')
print(f'{len(videos)} videos, {total / 1e6:.0f} MB, version {version}')
