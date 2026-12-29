# Legendary Gauntlet Companion

[Open the test build](https://occulydian.github.io/pokemas-gauntlet-planner/) · [Architecture](docs/ARCHITECTURE.md) · [Project status](docs/PROJECT_STATUS.md)

Work on `development`. GitHub Pages serves the generated standalone app from `gh-pages`.

## Local development

Use Node.js 20 or newer from the repository root. No npm install is required. The build normalizes CRLF source lines to LF for reproducible output.

- `node build.mjs` generates `index.html`, `planner.html` and `community/Code.txt`.
- `python -m http.server 8000 --bind 127.0.0.1` serves the build at http://127.0.0.1:8000/.
- `node build.mjs --check` checks the existing outputs without writing files.
- `node test.mjs` rebuilds and checks the catalog, team logic, shared link rules and community service.
- `node test.mjs --browser` also exercises both entry points in Chromium. Install Python Playwright with `python -m pip install playwright` and use system Chromium or `python -m playwright install chromium`. The browser tests use a fresh context and block external requests.

Edit the template and include order in `src/index.html`. Each include line expands to one file. All scripts share the existing browser scope. Keep initialization order intact. The build checks each file and the combined script. Add a corresponding include when adding JavaScript or CSS.

The service worker stays at the root for correct scope. The community rules in `community/links.js` are used by the browser and the Apps Script generator. The original `node community/build.mjs` command delegates to the same build.

## Release

After reviewing and committing changes locally on `development`, run `node publish.mjs`. This command runs the full tests, pushes the source branch, prepares a separate Pages worktree from the latest remote revision and pushes only changed public files. It checks the staged release against the exact files tested and pushes only the verified commit. It never force pushes. A failure after worktree creation leaves the worktree for inspection with `git worktree list`.

If the Pages tip has no matching source history, inspect and reconcile it before releasing. Each new Pages commit records its source commit in a `Planner-Source` trailer. Confirm the deployment and check both public URLs. Publishing Pages does not deploy the Apps Script.
