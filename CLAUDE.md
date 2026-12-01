# Meditation app: Claude instructions

Personal audio-practice player (Vite + React + TypeScript, PWA), live at https://calm-harbor.online.
Start with `README.md`. Planned work is in `NEXT_SESSION.md` when that file exists.

## Versions, commits, tags

- Every change that goes to the server is one commit with a version bump in `package.json`.
- Commit message: `version X.Y.Z: short summary in English`.
- Tag on that commit: `vX.Y.Z` (lightweight), pushed together with the commit.
- Which number to bump:
  - `Z` for fixes and small tweaks of existing behaviour,
  - `Y` for new features,
  - `X` stays 0 until the operator says otherwise.
- Roll back by building a tag: `git checkout vX.Y.Z && npm ci && npm run build`, then deploy.

## Rules

- Run `npm run test:e2e` before every commit; extend the suites in `e2e/` with the change.
- Commit and push only on the operator's "да". Deploy (`scp` to `hetzner-eu`) is done by the operator.
- The practices are not the operator's own: do not write or invent descriptions of them.
- UI: show a screenshot (open it in Chrome) before moving on; secondary controls stay quiet,
  the three transport buttons stay exactly centered.
