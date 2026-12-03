"""Prepare static pages from the approved source snapshots, without Framer runtime.

Run import_assets.py first. Committed public/ files require no build to serve.
"""
from copy import copy
from pathlib import Path
from urllib.parse import urlsplit
import json
import re
from bs4 import BeautifulSoup, Comment

ROOT=Path(__file__).resolve().parents[1]
PUBLIC=ROOT/'public'
REF=ROOT/'.reference/framer'
NAMES=('home','layout-designs','event-photography','video-documentation')
MANIFEST=json.loads((ROOT/'tools/asset-manifest.json').read_text())
ASSETS={a['id']:a for a in MANIFEST['assets']}
SOURCE='https://zabsuarez.framer.website'


def local_url(url, prefix, background=False):
    if 'framerusercontent.com/images/' in url or 'framerusercontent.com/assets/' in url:
        ident=Path(urlsplit(url).path).stem
        asset=ASSETS.get(ident)
        if not asset: raise ValueError(f'Unmapped source media: {url}')
        if background:
            choice=next((v for v in asset.get('variants',[]) if v['width']==960),asset)
            return prefix+choice['path']
        return prefix+asset['path']
    if url.startswith(('./','../',SOURCE)):
        path=url[len(SOURCE):] if url.startswith(SOURCE) else url[1:]
        path=path.lstrip('/')
        if path.split('/')[0] in NAMES[1:]: path='projects/'+path
        if path.startswith('projects/') and not path.endswith('/'): path+='/'
        return prefix+path
    return url


def build_gallery(page):
    gallery=page.select_one('[data-framer-name="Gallery"]')
    if not gallery:return
    section=gallery.select_one('section')
    tiles=list(section.select('.wmg-tile'))
    # Resolve the source Auto layout before first paint, using known dimensions.
    rows=[];i=0
    while i<len(tiles):
        tile=tiles[i];media=tile.select_one('img,video')
        ratio=(ASSETS[Path(urlsplit(media['src']).path).stem]['width']/ASSETS[Path(urlsplit(media['src']).path).stem]['height']) if media.name=='img' else 16/9
        pair=False
        if ratio<=1.1 and i+1<len(tiles):
            other=tiles[i+1].select_one('img,video')
            a=ASSETS.get(Path(urlsplit(other['src']).path).stem)
            second=a['width']/a['height'] if other.name=='img' else 16/9
            pair=second<=1.1
        row=page.new_tag('div',attrs={'class':'wmg-auto-row','style':f'display:flex;align-items:flex-start;gap:16px;width:{"calc(50% - 8px)" if ratio<=1.1 and not pair else "100%"}'})
        for item in tiles[i:i+(2 if pair else 1)]:
            media=item.select_one('img,video');asset=ASSETS[Path(urlsplit(media['src']).path).stem]
            aspect=asset['width']/asset['height'] if media.name=='img' else 16/9
            item['style']=re.sub(r'aspect-ratio:[^;]+',f'aspect-ratio:{aspect} / 1',item['style'])
            item['style']=re.sub(r'flex:[^;]+',f'flex:{aspect*100} 1 0%',item['style'])
            row.append(item.extract())
        rows.append(row);i+=2 if pair else 1
    stack=section.find('div',recursive=False)
    stack.clear()
    for row in rows:stack.append(row)


def header(prefix):
    return f'''<header class="site-header"><a class="site-logo" href="{prefix}">Zab Suarez</a>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-menu"><span class="roll"><span>Menu</span><span aria-hidden="true">Menu</span></span></button>
      <nav class="fallback-nav" aria-label="Navigation"><a href="{prefix}">home</a><a href="{prefix}#mywork">my work</a><a href="{prefix}#about-me">about me</a></nav></header>
      <div id="site-menu" class="menu-panel" role="dialog" aria-modal="true" aria-label="Navigation menu" aria-hidden="true" inert>
      <nav aria-label="Main navigation"><a href="{prefix}"><span class="menu-number">01</span><span class="menu-link-roll"><span>home</span><span aria-hidden="true">home</span></span></a>
      <a href="{prefix}#mywork"><span class="menu-number">02</span><span class="menu-link-roll"><span>my work</span><span aria-hidden="true">my work</span></span></a>
      <a href="{prefix}#about-me"><span class="menu-number">03</span><span class="menu-link-roll"><span>about me</span><span aria-hidden="true">about me</span></span></a></nav></div>'''


def build(name):
    page=BeautifulSoup((REF/(name+'.html')).read_text(encoding='utf-8'),'html.parser')
    home=name=='home';prefix='' if home else '../../'
    out=PUBLIC/'index.html' if home else PUBLIC/'projects'/name/'index.html'
    out.parent.mkdir(parents=True,exist_ok=True)
    css=page.select_one('[data-framer-css-ssr-minified]').text
    (PUBLIC/('home.css' if home else 'projects.css')).write_text(css,encoding='utf-8')
    build_gallery(page)
    root=page.select_one('#main')
    if home:
        # Keep the approved copy even when rebuilding an older source snapshot.
        root.select_one('#mywork h2').string='my work'
    for key in list(root.attrs):
        if key!='id':del root[key]
    for element in root.select('script,style,#template-overlay,#overlay'):
        element.decompose()
    for comment in root.find_all(string=lambda t:isinstance(t,Comment)):comment.extract()
    oldnav=root.select_one('nav')
    if oldnav:oldnav.parent.decompose()
    loader=root.select_one('[data-framer-name="Preloader"]')
    if loader:
        loader.clear()
        loader['id']='preloader';loader['class']=['preloader'];loader['role']='status';loader['aria-label']='Loading portfolio'
        loader.append(BeautifulSoup('<div class="loader-card"><img alt="" width="244" height="160"/><div class="loader-label"><span>Zab Suarez</span><span class="loader-line"></span><span class="loader-progress">0%</span></div></div>','html.parser'))
        loader.select_one('img')['src']=prefix+ASSETS[MANIFEST['collections']['loader'][0]]['path']
        loader['data-images']=json.dumps([prefix+next((v['path'] for v in ASSETS[i]['variants'] if v['width']==480),ASSETS[i]['path']) for i in MANIFEST['collections']['loader']])
    ring=root.select_one('[aria-label="3D image ring"]')
    if ring:
        ring['id']='photo-ring';ring['tabindex']='0';ring['aria-description']='Drag horizontally or use the left and right arrow keys to rotate the photographs.'
        ring['style']=ring['style'].replace('touch-action:none','touch-action:pan-y')
        anchor=ring.find('div',recursive=False);anchor['class']=['ring-anchor']
        scale=anchor.find('div',recursive=False);scale['class']=['ring-scale'];scale['style']=scale['style'].replace('transform:scale(0);','').replace('opacity:0','opacity:1')
        tilt=scale.find('div',recursive=False);rotator=tilt.find('div',recursive=False);rotator['class']=['ring-rotator']
    # Extract declarative motion data; the native implementation reads it locally.
    animations=page.select_one('#__framer__appearAnimationsContent')
    config=json.loads(animations.text) if animations else {}
    for element in root.select('[data-framer-appear-id]'):
        ident=element['data-framer-appear-id'];settings=config.get(ident,{}).get('default',{})
        transition=settings.get('animate',{}).get('transition',{})
        element['data-reveal']='';element['data-delay']=str(transition.get('delay',0));element['data-duration']=str(transition.get('duration',1.2))
        element['style']=re.sub(r'(?:opacity|transform|will-change):[^;]+;?','',element.get('style',''))
    for element in root.select('[data-framer-name="Grain"] [aria-hidden="true"]'):
        element['class']=['grain-texture'];element['style']=re.sub(r'background-image:.*?;background-repeat',f'background-image:url({prefix}assets/images/grain-0.webp);background-repeat',element['style'])
    for element in root.select('[src],[srcset],[href],[poster],[style]'):
        for key in ('src','href','poster'):
            if element.has_attr(key):element[key]=local_url(element[key],prefix,False)
        if element.has_attr('style'):
            element['style']=re.sub(r'https://framerusercontent.com/(?:images|assets)/[^\s"\)\';&]+(?:&[^\s"\)\';]+)*',lambda m:local_url(m[0],prefix,True),element['style'])
        if element.name=='span' and element.has_attr('data-nested-link'):
            for key in ('href','role','tabindex','data-nested-link'):element.attrs.pop(key,None)
        if element.name=='img':
            if element.find_parent(id='preloader'):continue
            asset=ASSETS[Path(urlsplit(element['src']).path).stem]
            element['width']=str(asset['width']);element['height']=str(asset['height'])
            element['srcset']=', '.join(f'{prefix}{v["path"]} {v["width"]}w' for v in [*asset['variants'],asset])
            element['decoding']='async'
            if not element.get('alt'):element['alt']='Portfolio photograph' if asset['id'] not in MANIFEST['collections']['layouts'] else 'Publication layout design'
            if home and 'portrait' in element.get('alt',''):element['loading']='lazy'
        elif element.has_attr('srcset'):element.attrs.pop('srcset')
        if element.name=='video':
            element.attrs.pop('autoplay',None);element['data-autoplay']=''
            # Always present until enhancement succeeds: noscript would not
            # cover module/network failures in a JavaScript-enabled browser.
            link=page.new_tag('a',href=element['src'],attrs={'class':'video-fallback'});link.string='Open video';element.parent.append(link)
    if not home:
        heading=root.select_one('h1')
        if heading:heading.parent['data-reveal']='';heading.parent['data-delay']='0.1'
    footer=BeautifulSoup('<footer class="site-footer">© 2026 Zab Suarez. All rights reserved.</footer>','html.parser').footer
    if home:
        contact=root.select_one('#let-stalk')
        spacer=contact.select_one('.framer-1klbjnk')
        if spacer:spacer.decompose()
        content=page.new_tag('div',attrs={'class':'contact-content'})
        for child in list(contact.contents):content.append(child.extract())
        contact.append(content)
        contact.append(footer)
    else:
        root.select_one('main').append(footer)
    templates=page.select_one('#svg-templates')
    body=str(root)+(str(templates) if templates else '')
    # Link to the local shared scripts. The watchdog leaves content usable if
    # JavaScript or a module request fails; no page starts hidden in the HTML.
    startup="""document.documentElement.classList.add('js');window.portfolioWatchdog=setTimeout(()=>{document.documentElement.classList.remove('js');document.documentElement.classList.add('js-failed');document.body.style.overflow='';document.querySelectorAll('[data-reveal]').forEach(e=>{e.style.opacity='1';e.style.transform='none'});document.querySelector('#main').inert=false},6000);"""
    relative='' if home else 'projects/'+name+'/'
    title='Zab Suarez' if home else root.h1.text+' — Zab Suarez'
    html=f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Zab Suarez's portfolio."><title>{title}</title>
      <link rel="canonical" href="https://citruslau.github.io/zab-suarez-portfolio/{relative}"><meta property="og:title" content="{title}"><meta property="og:type" content="website"><meta property="og:image" content="https://citruslau.github.io/zab-suarez-portfolio/assets/images/social.webp">
      <link rel="icon" type="image/png" href="{prefix}assets/images/favicon-light.png" media="(prefers-color-scheme: light)"><link rel="icon" type="image/png" href="{prefix}assets/images/favicon-dark.png" media="(prefers-color-scheme: dark)">
      <link rel="stylesheet" href="{prefix}fonts.css"><link rel="stylesheet" href="{prefix}{'home' if home else 'projects'}.css"><link rel="stylesheet" href="{prefix}enhancements.css">
      <script>{startup}</script><script type="module" src="{prefix}scripts/app.mjs"></script></head><body data-page="{name}">{header(prefix or './')}{body}</body></html>'''
    out.write_text(html,encoding='utf-8')
    print(out.relative_to(ROOT))


if __name__=='__main__':
    for name in NAMES:build(name)
