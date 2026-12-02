# Zab Suarez portfolio

A self-contained static replica of [Zab Suarez's updated Framer portfolio](https://zabsuarez.framer.website/), prepared for GitHub Pages with the client's permission to relocate her media. It replaces the older Carrd implementation.

The four pages preserve the source content, typography, project galleries, draggable 3D image ring, image/percentage preloader, grain, cursor, hover effects, and navigation. The approved differences are a readable mobile hero and responsive galleries, removal of the Framer hosting badge, and the copyright footer on every page. The handwritten title also scales to fit tablet screens. Generated HTML intentionally preserves the source text nodes: applying a general HTML formatter can add visible indentation under the source's `white-space: pre` styles. The checks catch this for page headings.

## Preview

Python 3.12 or newer is sufficient; the website needs no dependency install or build.

```powershell
python tools/serve.py
```

Open [the local portfolio](http://127.0.0.1:4173/zab-suarez-portfolio/). The preview exercises the same repository subpath and directory URLs as GitHub Pages. Stop it with Ctrl+C. The server explicitly serves ES modules with a JavaScript content type, including on Windows.

## Verify

Python 3.12+ and Node.js 24 run the checks without additional packages:

```powershell
python -m unittest discover -s tests -v
node --test tests/*.test.mjs
```

The Python checks cover all four pages, internal links and subpath safety, packaged media, image dimensions, WebP/MP4/WOFF2/PNG signatures, absence of source-host runtime dependencies, and the Pages workflow. JavaScript tests cover loader completion, ring speed and pointer cancellation, reduced motion, menu focus/scroll recovery, and rejected autoplay.

## Publish

After Alex authorizes the new commit and push, merge/push to `main`. In the GitHub repository, **Settings → Pages → Build and deployment → Source** must be **GitHub Actions**. The existing workflow validates and publishes only `public/`.

Expected address: [citruslau.github.io/zab-suarez-portfolio](https://citruslau.github.io/zab-suarez-portfolio/). Changing the repository name or adding a custom domain requires updating the canonical/social URLs in the page generator and rebuilding the pages. No custom secrets are needed for deployment.

Proposed commit: `feat(portfolio): replicate updated Framer portfolio`

## Content and files

- `public/index.html` and `public/projects/*/index.html`: homepage and three directly addressable project pages.
- `public/home.css`, `public/projects.css`: captured source layout and responsive styles. Original layout class names are retained for reliable visual comparison.
- `public/enhancements.css`: native navigation/loading styles, the approved mobile fixes, and accessibility fallbacks.
- `public/scripts/`: small native modules for motion, ring, navigation, videos, cursor, and page initialization. No Framer or React runtime is shipped.
- `public/assets/images/`: the 23 unique portfolio images, responsive WebP variants, grain frames, light/dark PNG favicons, and social preview.
- `public/assets/videos/`: the two unchanged source MP4s.
- `public/assets/fonts/`: the source WOFF2 faces and license notices for Homemade Apple, Zalando Sans, Gambarino, and Switzer.
- `tools/asset-manifest.json`: source URLs, image dimensions, file sizes, responsive variants, and ordered ring/loader/gallery collections.

Gallery images are displayed directly, as on the updated reference; the obsolete Carrd lightbox and WhatsApp button are removed. Videos autoplay muted and loop when visible, pause offscreen, and offer a play button if the browser blocks autoplay. Positioned MP4 links remain available without JavaScript or when module loading fails; successful video enhancement hides those links. Reduced motion disables autonomous ring/parallax/reveal movement and the timed preloader; manual ring rotation remains available.

Photographs use WebP quality 85; publication designs use quality 92. Originals and responsive sizes remain local. The source generates random monochrome 192px grain at 12fps; the replica packages equivalent lossless WebP frames to avoid generating PNGs continuously. The 0–100 preloader is the source's timed visual sequence, not a byte-download progress indicator.

## Refresh the authorized source

Normal editing/hosting uses the committed static files. To deliberately recapture assets and regenerate the source-derived layout:

```powershell
python -m pip install -r tools/requirements.txt
python tools/import_assets.py
python tools/build_pages.py
python -m unittest discover -s tests -v
node --test tests/*.test.mjs
```

Source snapshots and download caches live in ignored `.reference/framer/` and are not deployed or committed. The importer stops if the active image inventory changes; review the new source rather than silently omitting media. The generator retains source layout rules, replaces remote references, prepares final gallery proportions before first paint, and emits native local script links. Review visual changes after rebuilding. Font licenses are retained separately in the committed font directory; media remains the property of its respective owners.
