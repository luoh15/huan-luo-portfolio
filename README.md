# Huan Luo | Medical Imaging Algorithms

[中文主页](https://luoh15.github.io/huan-luo-portfolio/) · [English](https://luoh15.github.io/huan-luo-portfolio/en.html)

Personal résumé and selected projects in cardiovascular imaging, preoperative planning and vascular modeling. GitHub Pages publishes the repository root from `main`. Both entry points are static. After changing the bilingual content in index.html, run `python3 build_english.py` and include the regenerated en.html. Legacy ?lang=en links remain supported.

- `index.html` contains the Chinese page, English translations and links to the publications and granted patents.
- `script.js` controls language selection, mobile navigation and video playback.
- `assets/segmentation/` contains eight 15-second H.264 clips and their WebP posters. The [segmentation demos](https://luoh15.github.io/huan-luo-portfolio/#segmentation-demos) load each MP4 on demand. Keep the 300 frames at 20 fps for frame-by-frame review. Each poster links directly to its video when JavaScript is disabled.
- `assets/fusion/` contains matched simulation views at 15 fps and their WebP posters. Pairing by procedure progress is for offline research visualization only. It is not real-time navigation.
- `assets/models/` contains the four 6 fps MP4 comparisons. The original GIFs are retained as source files.
- `assets/resume/` contains the downloadable Chinese and English CVs.

For a local preview, run `python3 -m http.server 4173 --bind 127.0.0.1` from a clean checkout and visit `http://127.0.0.1:4173/`. Only stage public site files. Keep original project materials and clinical records outside the published repository.

The original CTA GIF filenames are reversed. Use `assets/vessel-after.gif` for the **before** clip and `assets/vessel-before.gif` for the **after** clip. The MP4s and WebP posters under `assets/models/` have the correct names. The synchronized comparison shows before on the left and after on the right. Both CTA crops are 536 × 272 at (46, 74) and (46, 64) respectively. The 288 × 288 vessel and cardiac crops start at (168, 58) and (152, 30). Keep all 18 frames at 6 fps.
