"""Import the approved Framer media into a self-contained static portfolio.

Requires Pillow and beautifulsoup4. Cached source snapshots are kept outside
the deployment in the ignored .reference/framer directory.
"""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
import base64
import json
import re
import random
from bs4 import BeautifulSoup
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
REFERENCE = ROOT / '.reference/framer'
SOURCE = 'https://zabsuarez.framer.website/'
PAGES = ['home', 'layout-designs', 'event-photography', 'video-documentation']


def fetch(url):
    with urlopen(Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=45) as response:
        return response.read()


def cached(url):
    folder = REFERENCE / 'downloads'
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / (sha256(url.encode()).hexdigest() + Path(urlsplit(url).path).suffix)
    if not path.exists(): path.write_bytes(fetch(url))
    return path.read_bytes()


def image_id(url): return Path(urlsplit(url).path).stem


def collect():
    REFERENCE.mkdir(parents=True, exist_ok=True)
    for name in PAGES:
        path = '' if name == 'home' else 'projects/' + name
        (REFERENCE / (name + '.html')).write_bytes(fetch(SOURCE + path))
    source = (REFERENCE / 'home.html').read_text(encoding='utf-8')
    # The custom component contains additional preloader-only images not in SSR.
    module = next(url for url in re.findall(r'https://framerusercontent.com/sites/[^\s"<>]+\.mjs', source) if '/skY' in url)
    code = fetch(module).decode()
    (REFERENCE / 'home-components.mjs').write_text(code, encoding='utf-8')
    collections = {}
    for role, start, end in [('ring', 'baseRotationSpeed:18,cornerRadius:0', 'tilt:-9'),
                             ('loader', 'backgroundColor:`rgb(232, 229, 220)`,canvasPreview:!1', 'imageWidth:244')]:
        begin = code.index(start); chunk = code[begin:code.index(end, begin)]
        urls = list(dict.fromkeys(re.findall(r'src:`(https://framerusercontent.com/images/[^`?]+)', chunk)))
        collections[role] = [image_id(url) for url in urls]
    photos = {}
    for name in PAGES:
        page = BeautifulSoup((REFERENCE/(name+'.html')).read_text(encoding='utf-8'), 'html.parser')
        for image in page.select('#main img'):
            url = image['src'].split('?')[0]
            photos[image_id(url)] = url
        if name != 'home':
            role = {'layout-designs':'layouts','event-photography':'events','video-documentation':'production'}[name]
            collections[role] = [image_id(x['src']) for x in page.select('[data-framer-name="Gallery"] img')]
    for role in ('loader', 'ring'):
        for ident in collections[role]: photos[ident] = f'https://framerusercontent.com/images/{ident}.jpg'
    if len(photos) != 23: raise RuntimeError(f'Source changed: expected 23 active images, found {len(photos)}; review inventory')
    return photos, collections


def import_image(item, graphics):
    ident, url = item
    data = cached(url)
    image = ImageOps.exif_transpose(Image.open(BytesIO(data))).convert('RGB')
    folder = PUBLIC / 'assets/images'
    folder.mkdir(parents=True, exist_ok=True)
    dest = folder / (ident+'.webp')
    quality = 92 if ident in graphics else 85
    image.save(dest, 'WEBP', quality=quality, method=6)
    variants = []
    for width in (480, 960, 1600):
        if image.width <= width: continue
        resized = image.resize((width, round(image.height*width/image.width)), Image.Resampling.LANCZOS)
        path = folder / f'{ident}-{width}.webp'
        resized.save(path, 'WEBP', quality=quality, method=6)
        variants.append({'path': path.relative_to(PUBLIC).as_posix(), 'width':width, 'height':resized.height, 'bytes':path.stat().st_size})
    return {'id':ident,'kind':'image','source':url,'path':dest.relative_to(PUBLIC).as_posix(),
            'width':image.width,'height':image.height,'source_bytes':len(data),'bytes':dest.stat().st_size,'variants':variants}


def main():
    photos, collections = collect()
    with ThreadPoolExecutor(max_workers=5) as pool:
        assets = list(pool.map(lambda item: import_image(item, collections['layouts']), photos.items()))
    home = BeautifulSoup((REFERENCE/'home.html').read_text(encoding='utf-8'),'html.parser')
    for link in home.select('link[rel="icon"]'):
        url=link['href']; ident='favicon-dark' if 'dark' in link.get('media','') else 'favicon-light'
        path=PUBLIC/'assets/images'/f'{ident}.png'; data=cached(url);path.write_bytes(data)
        assets.append({'id':ident,'kind':'favicon','source':url,'path':path.relative_to(PUBLIC).as_posix(),'bytes':len(data)})
    social=home.select_one('meta[property="og:image"]')['content'];data=cached(social)
    image=Image.open(BytesIO(data)).convert('RGB');path=PUBLIC/'assets/images/social.webp';image.save(path,'WEBP',quality=85,method=6)
    assets.append({'id':'social','kind':'social','source':social,'path':path.relative_to(PUBLIC).as_posix(),'width':image.width,'height':image.height,'bytes':path.stat().st_size})
    for index, ident in enumerate(('3kwvMUZMAoU83KYKOeGBIW6MSQ','nxjS8jW2nDT47Xmt299J2nEgSXg'),1):
        url=f'https://framerusercontent.com/assets/{ident}.mp4';data=cached(url)
        path=PUBLIC/f'assets/videos/project-{index}.mp4';path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
        assets.append({'id':ident,'kind':'video','source':url,'path':path.relative_to(PUBLIC).as_posix(),'bytes':len(data)})
    css=home.select_one('style[data-framer-font-css]').text
    families=('Homemade Apple','Gambarino','Switzer','Zalando Sans')
    faces=[];fontfolder=PUBLIC/'assets/fonts';fontfolder.mkdir(parents=True,exist_ok=True)
    for block in re.findall(r'@font-face\s*\{[^}]+}',css):
        family=re.search(r'font-family:\s*"([^"]+)"',block)[1]
        if family not in families and not family.endswith('Placeholder'):continue
        for url in re.findall(r'url\("([^"]+)"\)',block):
            data=cached(url);ident=sha256(data).hexdigest()[:16];path=fontfolder/(ident+'.woff2');path.write_bytes(data)
            block=block.replace(url,path.relative_to(PUBLIC).as_posix())
            if not any(a['id']==ident for a in assets):assets.append({'id':ident,'kind':'font','source':url,'family':family,'path':path.relative_to(PUBLIC).as_posix(),'bytes':len(data)})
        faces.append(block)
    (PUBLIC/'fonts.css').write_text('\n\n'.join(faces)+'\n',encoding='utf-8')
    # Source grain is generated randomly at 192px, monochrome, 12fps. Package
    # equivalent lossless WebP frames rather than regenerate PNGs every frame.
    rng=random.Random(20261202)
    for frame in range(12):
        image=Image.frombytes('L',(192,192),bytes(rng.randrange(256) for _ in range(192*192)))
        path=PUBLIC/f'assets/images/grain-{frame}.webp';image.save(path,'WEBP',lossless=True,method=6)
        assets.append({'id':f'grain-{frame}','kind':'texture','path':path.relative_to(PUBLIC).as_posix(),'width':192,'height':192,'bytes':path.stat().st_size})
    manifest={'source':SOURCE,'captured':'2026-12-02','collections':collections,'assets':assets}
    (ROOT/'tools/asset-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
    print(f'Imported {len(assets)} assets, including {len(photos)} unique portfolio images.')


if __name__=='__main__':main()
