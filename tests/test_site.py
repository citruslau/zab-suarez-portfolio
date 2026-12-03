"""Validate the self-contained four-page GitHub Pages deployment."""
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import unittest
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
PAGES = {'index.html': ('Zab Suarez', 'my work', 'Let’s talk'),
         'projects/layout-designs/index.html': ('Layout Designs', 'Other projects'),
         'projects/event-photography/index.html': ('Event photography', 'Other projects'),
         'projects/video-documentation/index.html': ('Video Documentation', 'Other projects')}


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__(); self.tags = []; self.text = []; self.heading = []; self.in_heading = False; self.feed(html)
    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))
        if tag == 'h1': self.in_heading = True
    def handle_endtag(self, tag):
        if tag == 'h1': self.in_heading = False
    def handle_data(self, data):
        self.text.append(data)
        if self.in_heading: self.heading.append(data)


class DeploymentTests(unittest.TestCase):
    def test_preserved_heading_text_has_no_formatter_indentation(self):
        for path, expected in PAGES.items():
            with self.subTest(path=path):
                page=Page((PUBLIC/path).read_text(encoding='utf-8'))
                self.assertEqual(expected[0], ''.join(page.heading), 'Whitespace is significant under the source pre/pre-wrap styles')

    def test_video_fallback_is_available_without_modules(self):
        page=Page((PUBLIC/'projects/video-documentation/index.html').read_text(encoding='utf-8'))
        links=[attrs for tag,attrs in page.tags if tag=='a' and 'video-fallback' in attrs.get('class','').split()]
        self.assertEqual(2,len(links),'Video links must exist outside noscript when module requests fail')
        for link in links: self.assertNotIn('hidden',link)
        css=(PUBLIC/'enhancements.css').read_text(encoding='utf-8')
        self.assertRegex(css,r'\.video-fallback\s*\{[^}]*position:\s*absolute', 'Fallback links must stay inside overflow-clipped video tiles')

    def test_preview_serves_modules_with_javascript_mime_type(self):
        from tools.serve import Handler
        handler=object.__new__(Handler)
        self.assertIn(handler.guess_type('app.mjs'), ('text/javascript','application/javascript'))

    def test_four_pages_include_current_content_and_footer(self):
        for path, expected in PAGES.items():
            with self.subTest(path=path):
                file = PUBLIC / path
                self.assertTrue(file.is_file(), f'Missing project page: {path}')
                page = Page(file.read_text(encoding='utf-8'))
                text = ' '.join(page.text)
                for value in expected: self.assertIn(value, text)
                self.assertIn('© 2026 Zab Suarez. All rights reserved.', text)
                self.assertNotIn('Made in Framer', text)
                self.assertEqual(1, sum(tag == 'h1' for tag, _ in page.tags))

    def test_work_heading_is_singular(self):
        page = Page((PUBLIC / 'index.html').read_text(encoding='utf-8'))
        self.assertIn('my work', page.text)
        self.assertFalse(any('my works' in text for text in page.text))

    def test_home_contact_contains_heading_email_and_copyright(self):
        source = (PUBLIC / 'index.html').read_text(encoding='utf-8')
        contact = re.search(r'<section\b[^>]*\bid="let-stalk"[^>]*>(.*?)</section>', source, re.S)
        self.assertIsNotNone(contact)
        page = Page(contact.group(1))
        self.assertEqual(1, sum(tag == 'footer' for tag, _ in page.tags))
        self.assertEqual(1, sum(tag == 'h2' for tag, _ in page.tags))
        self.assertEqual(1, sum(tag == 'a' and attrs.get('href') == 'mailto:suarezzab@gmail.com'
                                for tag, attrs in page.tags))
        self.assertIn('© 2026 Zab Suarez. All rights reserved.', ''.join(page.text))

    def test_all_page_and_stylesheet_references_resolve(self):
        files = [PUBLIC / path for path in PAGES]
        files += list(PUBLIC.rglob('*.css'))
        for file in files:
            source = file.read_text(encoding='utf-8')
            if file.suffix == '.html':
                refs = []
                for _, attrs in Page(source).tags:
                    refs.extend(attrs[key] for key in ('src','href','poster','data-video-src') if attrs.get(key))
                    refs.extend(item.strip().split(' ')[0] for item in attrs.get('srcset','').split(',') if item.strip())
            else: refs = re.findall(r'url\([\"\']?([^\)\"\']+)', source)
            for ref in refs:
                if urlsplit(ref).scheme or ref.startswith('#'): continue
                with self.subTest(file=file.name, ref=ref):
                    self.assertFalse(ref.startswith('/'), 'Root URL would escape the project subpath')
                    target = (file.parent / unquote(urlsplit(ref).path)).resolve()
                    self.assertTrue(target.is_relative_to(PUBLIC.resolve()))
                    self.assertTrue(target.is_file() or (target / 'index.html').is_file(), ref)

    def test_no_runtime_carrd_or_framer_dependencies(self):
        for file in PUBLIC.rglob('*'):
            if file.suffix not in ('.html','.css','.js','.mjs','.json'): continue
            source = file.read_text(encoding='utf-8')
            with self.subTest(file=file):
                for host in ('carrd.co', 'framerusercontent.com', 'events.framer.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'framer.com/edit'):
                    self.assertNotIn(host, source)

    def test_framer_media_inventory_and_formats(self):
        manifest = json.loads((ROOT / 'tools/asset-manifest.json').read_text())
        self.assertIsInstance(manifest, dict, 'Manifest must describe the current Framer source')
        self.assertEqual('https://zabsuarez.framer.website/', manifest['source'])
        assets = manifest['assets']
        photos = [a for a in assets if a['kind'] == 'image']
        self.assertEqual(23, len(photos))
        self.assertEqual(2, sum(a['kind'] == 'video' for a in assets))
        self.assertEqual(2, sum(a['kind'] == 'favicon' for a in assets))
        for asset in assets:
            file = PUBLIC / asset['path']
            self.assertTrue(file.is_file(), file)
            data = file.read_bytes()
            if asset['kind'] in ('image','texture','social'):
                self.assertEqual(b'RIFF', data[:4]); self.assertEqual(b'WEBP', data[8:12])
                self.assertGreater(asset['width'], 0); self.assertGreater(asset['height'], 0)
            if asset['kind'] == 'video': self.assertEqual(b'ftyp', data[4:8])
            if asset['kind'] == 'favicon': self.assertTrue(data.startswith(b'\x89PNG'))
            if asset['kind'] == 'font': self.assertEqual(b'wOF2', data[:4])
        ids = {a['id'] for a in photos}
        for role, count in [('ring',7),('loader',6),('layouts',6),('events',6),('production',2)]:
            self.assertEqual(count, len(manifest['collections'][role]))
            self.assertTrue(set(manifest['collections'][role]) <= ids)

    def test_video_and_image_markup_is_progressively_enhanced(self):
        source = (PUBLIC / 'projects/video-documentation/index.html').read_text(encoding='utf-8')
        videos = [attrs for tag,attrs in Page(source).tags if tag == 'video']
        self.assertEqual(2, len(videos))
        for video in videos:
            for key in ('muted','loop','playsinline'): self.assertIn(key, video)
            self.assertNotIn('controls', video)
        for path in PAGES:
            for tag,attrs in Page((PUBLIC/path).read_text(encoding='utf-8')).tags:
                if tag != 'img': continue
                self.assertTrue(urlsplit(attrs['src']).path.endswith('.webp'))
                self.assertGreater(int(attrs['width']),0)
                self.assertGreater(int(attrs['height']),0)

    def test_pages_workflow_keeps_public_deployment(self):
        workflow = (ROOT / '.github/workflows/pages.yml').read_text(encoding='utf-8')
        self.assertRegex(workflow, r'path:\s*public')
        self.assertIn('pages: write',workflow)
        self.assertTrue((PUBLIC/'.nojekyll').is_file())


if __name__ == '__main__': unittest.main()
