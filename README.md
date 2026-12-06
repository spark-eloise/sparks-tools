# Spark's Tools

Spark's connectors and skills inventory, as one self-contained page.

## Files
- `page.html`: the page code (HTML, CSS, JS) with two slots: `/*FONTS*/` and `<!--DATA-->`.
- `data.json`: the inventory (connectors, skills, links).
- `dist/index.html`: the finished page with fonts and data embedded. Built automatically.
- `fills/`: drop verified information here (see `fills/README.md`). Processed files move to `fills/done/`.
- `patches/`: changes to `page.html`, applied once each (listed in `patches/applied.txt`).
- `assets/`: logos downloaded from their official URLs, and the fonts.
- `scripts/` and `.github/workflows/update.yml`: the robot.
- `ROBOTS.md`: what every robot does, kept up to date.

## How updates work
1. A fill file is added to `fills/` (or a patch to `patches/`).
2. The robot checks it, downloads logos itself, merges, rebuilds and tests at 393×852, 800×1280, 1280×800 and 1440×900.
3. ✅ Saved automatically. ❌ Nothing saved; the run in the Actions tab says why.
4. Rebuild the Space in Muse from these permanent links:
   - https://raw.githubusercontent.com/spark-eloise/sparks-tools/main/page.html
   - https://raw.githubusercontent.com/spark-eloise/sparks-tools/main/data.json

Raw links are cached for about 5 minutes after an update.

## Who can change this repository
Only the owner. The `main` branch cannot be deleted or force-pushed.
