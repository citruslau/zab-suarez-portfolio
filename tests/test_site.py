"""Deployment checks: python -m unittest discover -s tests -v."""
from html.parser import HTMLParser
from pathlib import Path
import re
import unittest
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.tags = []
        self.text = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    def handle_data(self, data):
        self.text.append(data)


class DeploymentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (PUBLIC / 'index.html').read_text(encoding='utf-8')
        cls.page = Page(cls.html)

    def test_all_local_references_exist_under_project_subpath(self):
        refs = []
        for _, attrs in self.page.tags:
            refs.extend(attrs[key] for key in ('src', 'href', 'data-src', 'data-video-src', 'poster') if attrs.get(key))
        for file in PUBLIC.glob('*.css'):
            refs.extend(re.findall(r'url\([\"\']?([^\)\"\']+)', file.read_text(encoding='utf-8')))
        for file in PUBLIC.glob('*.js'):
            refs.extend(ref for ref in re.findall(r'assets/[\w./-]+', file.read_text(encoding='utf-8').replace('\\/', '/')) if not ref.endswith('/'))
        for ref in refs:
            if urlsplit(ref).scheme or ref.startswith('#'):
                continue
            with self.subTest(ref=ref):
                self.assertFalse(ref.startswith('/'), 'Root paths break GitHub project sites')
                self.assertTrue((PUBLIC / unquote(urlsplit(ref).path)).is_file(), ref)

    def test_all_portfolio_content_and_contacts_are_present(self):
        text = ' '.join(self.page.text)
        for expected in ('Zab Suarez', 'about me', 'Layout Design', 'Event Documentation',
                         'photography', 'video', '© 2026 Zab Suarez. All rights reserved.'):
            self.assertIn(expected, text)
        links = [a.get('href', '') for tag, a in self.page.tags if tag == 'a']
        self.assertIn('mailto:suarezzab@gmail.com', links)
        self.assertIn('https://wa.me/639153811616', links)
        originals = [url for url in links if '_original.webp' in url]
        self.assertEqual(12, len(originals))
        self.assertEqual(12, len(set(originals)))

    def test_display_images_are_real_webp_files_with_dimensions(self):
        images = [a for tag, a in self.page.tags if tag == 'img']
        self.assertEqual(15, len(images))  # portrait, 12 gallery images, 2 video posters
        for attrs in images:
            path = attrs.get('data-src', attrs.get('src'))
            with self.subTest(path=path):
                self.assertEqual('.webp', Path(urlsplit(path).path).suffix)
                data = (PUBLIC / urlsplit(path).path).read_bytes()
                self.assertEqual(b'RIFF', data[:4])
                self.assertEqual(b'WEBP', data[8:12])
                self.assertGreater(int(attrs['width']), 0)
                self.assertGreater(int(attrs['height']), 0)

    def test_media_and_icons_are_packaged_without_carrd_dependencies(self):
        for name in ('video01', 'video02'):
            data = (PUBLIC / f'assets/videos/{name}.mp4').read_bytes()
            self.assertEqual(b'ftyp', data[4:8])
            self.assertGreater(len(data), 100000)
        for name in ('favicon', 'apple-touch-icon'):
            self.assertTrue((PUBLIC / f'assets/images/{name}.png').read_bytes().startswith(b'\x89PNG'))
        self.assertGreater(len(list((PUBLIC / 'assets/fonts').glob('*.woff2'))), 0)
        for file in PUBLIC.iterdir():
            if file.suffix in ('.html', '.css', '.js'):
                source = file.read_text(encoding='utf-8')
                self.assertNotIn('zabsuarez.carrd.co', source)
                self.assertNotIn('fonts.googleapis.com', source)
                self.assertNotIn('/cdn-cgi/', source)

    def test_pages_deploys_only_public_folder(self):
        workflow = (ROOT / '.github/workflows/pages.yml').read_text(encoding='utf-8')
        self.assertRegex(workflow, r'path:\s*public')
        self.assertIn('pages: write', workflow)
        self.assertIn('id-token: write', workflow)
        self.assertTrue((PUBLIC / '.nojekyll').is_file())


if __name__ == '__main__':
    unittest.main()
