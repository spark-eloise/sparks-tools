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
- **Decision**: The choice · Options
- **Experiment**: Hypothesis · How to test it · What to measure
- **Idea**: The idea
- **Setup**: What to set up · Why · Done when
- **Frontend**: What to change · Where on the page
- **Backend**: What to change · Which part · Done when

The forms set the issue type and the label themselves. Optional headings (for example Recommendation or Result) may be left out.

If you create an issue through the API, the connector or `gh`, you must reproduce these headings yourself (`### Heading` then the content). Do not leave the placeholder text (`Go to '...'`).

## Issue type and fields

Set a type and every field on each issue you create. Never leave one empty. Single-select fields take the option name exactly as GitHub shows it (for example `High`). Date fields take an ISO date, `YYYY-MM-DD`.

### Type

Choose the first type that fits, in this order:

1. **Bug**: an unexpected problem or behavior.
2. **Feature**: a request or new functionality.
3. **Decision**: a choice about what the project is or how it works, recorded in `docs/decisions.md` or the Principles.
4. **Experiment**: work whose main output is a test result or a measurement.
5. **Idea**: a raw thought that isn't work yet.
6. **Setup**: tools, repository, board and project housekeeping.
7. **Frontend**: visual assets, layout and UI/UX work that is neither a bug nor a new feature.
8. **Backend**: changes to scripts, data or engine logic that are neither a bug fix nor a new feature.

Set one label that matches the type: the type name in lowercase (`bug`, `decision`, `experiment`, `idea`, `setup`, `frontend`, `backend`), except Feature, which uses `enhancement`.

A problem on the page is a Bug, and a new capability is a Feature, even if it touches the frontend or the backend. If no type fits, use **Idea** and say in the issue why nothing fit.

### Fields

- **Priority**: Code Black, Urgent, High, Medium or Low, from most to least serious.
  - Code Black is only for personal information exposed in the repository. Its target date is today.
  - If unsure between two levels, take the higher one.
- **Start date**: the day the work begins. Default: today.
- **Target date**: the day the work should be done.
  - If the owner asked for a date, use exactly that date.
  - Otherwise use the end of today or the end of tomorrow, never later.
  - If unsure, choose the earlier date.
- **Effort**: how much human involvement and risk the work needs. It does not change the target date. Take the highest level that any single criterion reaches.
  - **Low**: the agent works alone with tools it has, needs no approval and touches only this repository.
  - **Medium**: the agent has every tool but needs the owner's approval once or twice to finish.
  - **High**: the agent needs three or more approvals, lacks a tool, skill or connector, or the owner must help.
  - **Intense**: the agent edits or deletes another project or dependency, so it asks first and shows the change. Another project means another repository, the Muse Space or any dependency.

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

A third Action (`.github/workflows/metadata.yml`) fills in what is missing on every open issue and pull request, when it changes and once a day:

- **Issues:** assignee `spark-eloise`, a type and its matching label, a milestone, and the 4 fields. Defaults: Priority High for a Bug and Medium otherwise, Start date the day the issue was opened (Toronto time), Target date the next day, Effort Low.
- **Pull requests:** assignee `spark-eloise`, a label from the ticked **Type of Change** box (Refactor / Chore gives `setup`), and a milestone.
- **Milestone:** the open milestone due soonest, otherwise the newest open one, otherwise a new `Backlog` milestone.
- **Contradictions:** if the type and the type label disagree, the type wins, unless a type label was added later: then that label wins and the type follows. Other type labels are removed.
- **Code Black:** an issue with the `code-black` label gets Priority Code Black and a Target date of today.

It only fills empty values, so set the right ones yourself: the defaults are a safety net, not a choice.
