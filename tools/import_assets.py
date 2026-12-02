"""Import client-authorized Carrd media. Requires Pillow; never rewrites site code."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import json
import re
from urllib.request import Request, urlopen
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
SOURCE = 'https://zabsuarez.carrd.co/'
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'


def fetch(url):
    with urlopen(Request(url, headers={'User-Agent': UA}), timeout=45) as response:
        return response.read()


def import_media(path):
    data = fetch(SOURCE + path)
    destination = PUBLIC / path
    destination.parent.mkdir(parents=True, exist_ok=True)
    result = {'source': SOURCE + path, 'source_bytes': len(data)}
    if path.endswith('.jpg'):
        image = ImageOps.exif_transpose(Image.open(BytesIO(data))).convert('RGB')
        destination = destination.with_suffix('.webp')
        # Lossless JPEG conversion inflated these publication graphics 4–5x.
        # Keep lettering crisp at 92; photos use 85 for a smaller payload.
        image.save(destination, 'WEBP', quality=92 if 'gallery03/' in path else 85, method=6)
        result.update(width=image.width, height=image.height)
    else:
        destination.write_bytes(data)
    result.update(path=destination.relative_to(PUBLIC).as_posix(), bytes=destination.stat().st_size)
    return result


def import_fonts():
    url = ('https://fonts.googleapis.com/css2?display=swap&family=Inter:wght@300;400;700;900'
           '&family=Lato:wght@400&family=Beth+Ellen:wght@400')
    css = fetch(url).decode()
    blocks = re.findall(r'/\* latin \*/\s*(@font-face\s*\{[^}]+})', css)
    if not blocks:
        raise RuntimeError('Google Fonts returned no Latin WOFF2 faces')
    local = []
    folder = PUBLIC / 'assets/fonts'
    folder.mkdir(parents=True, exist_ok=True)
    for block in blocks:
        remote = re.search(r'url\(([^)]+)\)', block)[1]
        data = fetch(remote)
        if data[:4] != b'wOF2':
            raise RuntimeError('Expected WOFF2 font')
        name = sha256(data).hexdigest()[:16] + '.woff2'
        (folder / name).write_bytes(data)
        local.append(block.replace(remote, 'assets/fonts/' + name))
    (PUBLIC / 'fonts.css').write_text('\n\n'.join(local) + '\n', encoding='utf-8')
    for family in ('inter', 'lato', 'bethellen'):
        license_text = fetch(f'https://raw.githubusercontent.com/google/fonts/main/ofl/{family}/OFL.txt')
        (folder / f'{family}-OFL.txt').write_bytes(license_text)


def main():
    source = fetch(SOURCE).decode()
    paths = set(re.findall(r'assets/[A-Za-z0-9_./-]+', source.replace('\\/', '/')))
    with ThreadPoolExecutor(max_workers=6) as pool:
        manifest = list(pool.map(import_media, sorted(paths)))
    import_fonts()
    (ROOT / 'tools/asset-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    print(f'Imported {len(manifest)} media files; {sum(x["bytes"] for x in manifest):,} bytes total.')


if __name__ == '__main__':
    main()
