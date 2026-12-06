# What the robots do

Every automation in this repository is a GitHub Actions workflow in `.github/workflows/`. This file describes each one as it really works today.

**Keep this file true.** Any change to a workflow or to a script it runs must update this file in the same commit or pull request. The CI Pipeline checks this and fails otherwise (see [CI Pipeline](#ci-pipeline)).

Runs are listed in the Actions tab: https://github.com/spark-eloise/sparks-tools/actions

Changes the robots make with the built-in `GITHUB_TOKEN` do not start other workflows, so the robots never trigger each other in a loop.

---

## Update Spark's Tools

`.github/workflows/update.yml`, with `scripts/prepare.sh`, `scripts/merge_fills.py`, `scripts/build.py`, `scripts/check.js`.

**When:** a push to `main` that changes `fills/*.json`, `patches/**`, `scripts/**` or `update.yml`, or a manual run.

**What it does, in order:**
1. Fetches `page.html` and `data.json` from the original gist if they are missing (checksums verified), then applies each patch in `patches/` that is not yet listed in `patches/applied.txt`.
2. Merges each fill file in `fills/` into `data.json`. It checks every field and its source, downloads logos itself from their official https URL (SVG, PNG, JPEG or WebP, under 100 KB, SVGs with scripts or outside links refused), and moves the fill to `fills/done/`. One invalid fill stops everything.
3. Builds `dist/index.html`: `page.html` with the fonts (checksums verified) and `data.json` embedded.
4. Tests the page at 393×852, 800×1280, 1280×800 and 1440×900: no console errors, no outside requests, no horizontal overflow, connector and skill details open, the map has connectors.
5. If everything passed, commits `page.html`, `data.json`, `dist/`, `assets/`, `fills/` and `patches/` to `main` as `sparks-tools-bot`. If anything failed, nothing is saved.

How to write a fill: `fills/README.md`.

## Metadata robot

`.github/workflows/metadata.yml`, with `.github/scripts/metadata.js` (tests: `.github/scripts/metadata.test.js`).

**When:** an issue is opened, edited, reopened, labeled, unlabeled, typed, untyped, loses its milestone, assignee or a field value; a pull request is opened, edited, reopened, unlabeled, loses its milestone or assignee; every day at 05:23 UTC for all open issues and pull requests; or a manual run. Closed items are left alone.

**It only fills what is missing.** It never changes a value someone set, except for the two rules marked ⚠️ below.

**Issues get:**
- **Assignee:** `spark-eloise`.
- **Type:** kept if set. Otherwise taken from a type label, otherwise guessed from the form headings, otherwise Idea.
- **Label:** the one matching the type: the type name in lowercase, except Feature, which uses `enhancement`.
- ⚠️ **Type and label disagree:** the type wins and the other type labels are removed. Exception: a type label added after the issue was created wins, and the type changes to match it.
- **Milestone:** the open milestone due soonest, otherwise the newest open milestone, otherwise a new milestone called `Backlog`.
- **Priority:** High for a Bug, Medium otherwise.
- **Start date:** the day the issue was opened, in Toronto time.
- **Target date:** the day after the start date.
- **Effort:** Low.
- ⚠️ **Code Black:** an issue with the `code-black` label gets Priority Code Black and a Target date of today.

**Pull requests get:**
- **Assignee:** `spark-eloise`.
- **Label**, only if it has none: from the first ticked box in **Type of Change**: Bug fix → `bug`, New feature or Breaking change → `enhancement`, Refactor / Chore → `setup`, Documentation → `documentation`. No box ticked: no label.
- **Milestone:** same rule as issues.

Fields are set one at a time, so a field that GitHub refuses for some issue type does not block the others. The run log says what was set on each item.

## Format check

`.github/workflows/format-check.yml`.

**When:** an issue is opened, edited or reopened; a pull request is opened, edited, reopened or gets new commits; every day at 04:17 UTC; or a manual run. Items opened by bots are skipped.

**What it does:**
- **Issues:** picks the issue form from the issue type, then from the label, otherwise accepts any form that fits, and checks that every required heading of that form is present and filled. A bug report that still has the `Go to '...'` placeholder fails.
- **Pull requests:** checks the template headings: Summary (at least 20 characters), Type of Change (one box ticked), How Was This Tested? (a box ticked or at least 15 characters).
- **If it fails:** comments with the exact problems, adds the `needs-format` label and fails. **If it passes:** removes that comment and the label.
- **Daily:** closes open issues labelled `needs-format` with no activity for 24 hours, with a comment.

## Privacy scan

`.github/workflows/privacy-scan.yml`, with `.github/scripts/privacy-scan.js`.

**When:** an issue is opened, edited or reopened; a comment is created or edited; a pull request is opened, edited, reopened or gets new commits; a push to `main`; or a manual run (scans every file). Bot events are skipped, except pushes.

**What it looks for:** email addresses, phone numbers, street addresses and postal codes, keys, tokens and passwords, card numbers, social insurance or security numbers, IBANs, local file paths with a user name, and any term in the optional `PRIVACY_TERMS` secret. Names are not flagged. Text in `dist/`, `assets/` and `node_modules/` is skipped.

**It never repeats what it found.** It only says where and what kind.

- **Issue, comment or pull request:** adds one comment, the `code-black` label, and fails. When the text is fixed, it removes the comment and the label.
- **Push to `main`:** opens a `code-black` issue naming the commit, and fails.
- **False positive:** write `privacy-scan: ignore` on the same line, or add the address to `.github/privacy-allow.txt`.

## CI Pipeline

`.github/workflows/ci.yml`, with `.github/scripts/robots-doc-check.js`.

**When:** a push to `main` or a pull request into `main`.

**What it checks:**
- The Python scripts compile, and the shell and Node scripts have no syntax errors.
- The metadata robot's unit tests pass.
- `data.json` and every fill in `fills/` are valid JSON.
- **This file is up to date:** every workflow in `.github/workflows/` is named here, and a change to `.github/workflows/`, `.github/scripts/` or `scripts/` comes with a change to `ROBOTS.md`.
