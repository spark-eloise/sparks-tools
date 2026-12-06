# fills/: how to add verified information

One small JSON file per item, named after the item (for example `the-colony.json`).
When a file lands here, the robot (GitHub Actions) checks it, downloads any logo itself,
merges it into `data.json`, rebuilds `dist/index.html`, tests it at 4 screen sizes,
and moves the file to `fills/done/`. If anything is wrong, **nothing is merged** and
the run shows a red ❌ with the reason.

## Format

```json
{
  "id": "c-the-colony",
  "fields": {
    "desc": "One or two plain sentences.",
    "source": { "label": "thecolony.ai", "url": "https://thecolony.ai" },
    "logo_url": "https://thecolony.ai/static/logo.svg"
  },
  "sources": {
    "desc": "~/workspace/custom-connectors/custom.thecolony/CONNECTOR.md:3",
    "source": "https://thecolony.ai (fetched live)",
    "logo_url": "https://thecolony.ai/static/logo.svg (the site's own logo file)"
  }
}
```

- `id`: the exact id from `data.json` (connectors start with `c-`, skills with `s-`).
- `fields`: only what you verified. Use `null` (or leave a field out) to keep it empty.
  - Connectors: `desc`, `source`, `logo_url`
  - Skills: `desc`, `trigger`, `freq`, `source`, `commands` (a list of `{"cmd", "does", "example"}`; `example` can be `null`)
- `sources`: **every filled field needs one**: the exact file and line, or the exact URL.
- **Logos:** give only the official logo's https URL (`logo_url`). Never paste logo data.
  Square icon, SVG or PNG, under 100 KB. SVGs with scripts or outside links are refused.
- Never invent anything. An empty field is correct; a guessed one is not.
