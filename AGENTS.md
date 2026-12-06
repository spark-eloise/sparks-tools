# Instructions for AI agents working in this repository

This repository is Spark's Tools (https://github.com/spark-eloise/sparks-tools): a page that lists Spark's connectors and skills. The page is built and tested automatically by a robot. Read this before you change anything.

## What you may change

- **Add verified information:** write one small file per item in `fills/`. Follow `fills/README.md` exactly. Give a source for every field and only an official logo URL, never logo data.
- **Never edit by hand:** `page.html`, `data.json`, `dist/`, `assets/`, `scripts/`, `.github/workflows/update.yml`. The robot owns them. Changes to the page go in a numbered patch in `patches/`.
- **Never invent anything.** An empty field is correct. A guessed one is not.

## Issues

Open issues with the forms (https://github.com/spark-eloise/sparks-tools/issues/new/choose). Keep every heading the form creates and fill each required one with real content:

- **Bug Report**: What happened? · Steps to Reproduce · Severity · Environment & Version
- **Feature Request**: Problem Statement · Proposed Solution

If you create an issue through the API, the connector or `gh`, you must reproduce these headings yourself (`### Heading` then the content). Do not leave the placeholder text (`Go to '...'`).

## Pull requests

Start from `.github/pull_request_template.md` and keep its headings:

- `## Summary`: what changed and why, at least a sentence
- `## Type of Change`: tick at least one box (`- [x]`)
- `## How Was This Tested?`: tick a box or describe the test

## Commit messages

One short line saying what changed and why, in plain words. No placeholders, no "update stuff".

## Never write personal information in this repository

This repository is **public**: anything you write is visible to everyone, and GitHub keeps old versions of edited issues, comments and files. Before you write any issue, comment, pull request, file or commit message, check that it contains none of this:

- the owner's personal email address, phone number, home or work address, birth date
- passwords, API keys, tokens, recovery codes, private keys (rotate them if they ever leak)
- identity numbers, bank or card details
- private information about other people
- file paths that contain a real user name, and private files or conversations pasted as text

Fine to write: the `spark-eloise` username, the public name the owner uses, the GitHub `noreply` commit email, tool names and public links.

If you are not sure whether something is private, leave it out. If you notice that personal information has been written, do not repeat it. Tell the owner where it is and set the priority to **Code Black**.

## You will be checked

A GitHub Action (`.github/workflows/format-check.yml`) reads every issue and pull request, whatever tool created it. If the format is wrong it fails, labels the item `needs-format` and comments with exactly what is missing. Edit the same issue or pull request to fix it. Do not open a new one. Issues still failing a day after the last activity are closed automatically.

A second Action (`.github/workflows/privacy-scan.yml`) scans every issue, comment, pull request and push to `main` for emails, phone numbers, street addresses, keys and similar. It never repeats what it finds. It only says where, labels the item `code-black` and notifies the owner. Remove the information at once. A false positive can be silenced by writing `privacy-scan: ignore` on that line.
