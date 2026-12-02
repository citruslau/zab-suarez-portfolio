# Zab Suarez portfolio

A static migration of Zab Suarez's client-authorized Carrd portfolio for GitHub Pages. The original content, responsive layout, galleries, videos, hover effects, loading spinner, and reveal animations are preserved. The footer adds the requested 2026 copyright, and the WhatsApp icon opens WhatsApp.

## Preview

Requires Python 3.12 or newer. No Node.js dependencies or build step are needed.

```powershell
python tools/serve.py
```

Open [the local portfolio](http://127.0.0.1:4173/zab-suarez-portfolio/). This server exercises the same subpath used by GitHub Pages. Stop it with Ctrl+C.

## Verify

```powershell
python -m unittest discover -s tests -v
node --test tests/lightbox.test.cjs
node --check public/portfolio.js
```

Checks cover local asset paths, WebP file signatures and dimensions, gallery inventory, packaged videos and icons, contact links, and deployment configuration. Node.js 24 runs the lightbox transition regression tests and JavaScript syntax check; it is not needed to serve the portfolio.

## Publish to GitHub Pages

1. Review the completed site and authorize the push. Suggested commit: `feat(portfolio): recreate Zab Suarez portfolio for GitHub Pages`.
2. Push or merge the approved implementation to `main` in `citruslau/zab-suarez-portfolio`.
3. In the GitHub repository, open **Settings → Pages**, and choose **GitHub Actions** as the source.
4. The **Deploy portfolio to GitHub Pages** workflow validates the files and publishes only `public/`. If necessary, run it manually from the Actions tab after enabling Pages.
5. Check [the published portfolio](https://citruslau.github.io/zab-suarez-portfolio/), including both video players.

The workflow uses GitHub's built-in token; no custom credentials are required. Publishing from a differently named repository or adding a custom domain requires updating canonical/social URLs in `public/index.html`. Runtime asset URLs are relative.

## Files and media

- `public/index.html`: portfolio content and media order.
- `public/styles.css`: original layout measurements, colors, typography, gallery presentation, and breakpoints.
- `public/enhancements.css`: footer, focus indicators, and reduced-motion/fallback behavior.
- `public/portfolio.js`: loading sequence, scroll reveals, image lightbox, and video activation.
- `public/assets/`: local WebP images, PNG icons, unchanged MP4 videos, and WOFF2 fonts. Gallery links use the full-resolution WebP versions.
- `tools/asset-manifest.json`: original media URLs, image dimensions, and before/after file sizes.

MP4 files load only after a visitor activates their thumbnail. Like the original, playback is muted, inline, looping, and without visible controls. The original PNG favicon and Apple touch icon are retained for browser compatibility. Layout graphics use WebP quality 92 to preserve lettering without the size increase of lossless JPEG conversion; photographs use quality 85. The self-hosted Inter, Lato, and Beth Ellen fonts include their OFL licenses.

Normal viewing reproduces the original motion. Reduced-motion preferences disable travel and rotation. With JavaScript disabled, content and native lazy-loaded images remain available; gallery links open the full images directly.

## Reimport media

The committed site is self-contained and never contacts Carrd or Google Fonts at runtime. To refresh media deliberately from the authorized source:

```powershell
python -m pip install Pillow
python tools/import_assets.py
python -m unittest discover -s tests -v
```

The importer updates media, fonts, and the asset manifest; it does not rewrite the portfolio HTML, CSS, or JavaScript. Review changes and update image dimensions if source media changes size. New gallery items require explicit HTML changes. Client media remains the property of its respective owners.
