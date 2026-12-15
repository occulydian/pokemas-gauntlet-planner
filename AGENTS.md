# Publishing the Legendary Gauntlet planner

GitHub Pages serves the root of the `gh-pages` branch at https://occulydian.github.io/pokemas-gauntlet-planner/. The live app is a standalone HTML file served at both the project root and `planner.html`.

1. Check `git status` and fetch the latest deployed revision with `git fetch origin gh-pages:refs/remotes/origin/gh-pages`. Start live app changes on a feature branch from `origin/gh-pages`. Use a separate worktree if needed to preserve local edits.
2. Keep `index.html` and `planner.html` identical. Preserve `.nojekyll`. Keep private fixtures, rosters, credentials and downloaded datasets out of the public branch.
3. Run `cmp index.html planner.html` and `git diff --check`. Test the changed flow in a browser, including mobile layout and persistence after reload. Review the diff and commit only intended files.
4. Publish every completed live planner change to GitHub Pages for testing unless the user explicitly asks to hold it. No separate publication request is needed. Fetch again and confirm `git merge-base --is-ancestor origin/gh-pages HEAD` succeeds. Reconcile any upstream changes and retest before proceeding. From the reviewed live app branch run `git push origin HEAD:refs/heads/gh-pages`. Never force push. GitHub Pages builds automatically.
5. Check `gh api repos/occulydian/pokemas-gauntlet-planner/pages/builds/latest` for the published commit and a successful build. Fetch both public routes with a fresh query string and compare them with the committed HTML. Report the live link and any verification gaps.
