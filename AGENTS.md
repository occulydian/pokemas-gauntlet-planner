# Legendary Gauntlet Companion

Read [project status](docs/PROJECT_STATUS.md) first, then the relevant [architecture](docs/ARCHITECTURE.md) section. The deployed implementation lives on `gh-pages`. Check branches and local edits before using an older checkout, generated planner or handoff.

## Product decisions

- Replace a personal streak spreadsheet with a fast manual planner. Complement Sync Pairs Tracker for collection management. Suggestions, simulation and optimization are deferred. Autos documents reward farming, not automated gameplay.
- Preserve free static hosting, browser-local analysis, portable files and no runtime AI. Use deterministic bulk parsers, stable IDs, cached inputs and reusable rules. Keep source facts separate from executable mechanics. Flag unknowns instead of guessing. Respect permissions and preserve credits.
- Prioritize iPhone Safari and Home Screen use, light and dark modes, and large streaks around 500 battles. Preserve scroll and selected views. Avoid automatic jumps, blocking browser alerts, background scrolling under dialogs and offscreen-only rendering of visible cards.
- Use concise sentence case for actions. Keep compact portraits and investment badges without redundant labels. Use Grid for one pair, Grids otherwise, and Video. Mark required inputs with red asterisks and keep explanations below the fields.
- Minimize token and resource costs. Inspect named functions and short excerpts, never print the embedded catalog or entire sheets. Reuse existing tools and tests. Avoid speculative builds and additional agents unless requested. Keep these docs updated when decisions change.

## Publishing

GitHub Pages serves the root of the `gh-pages` branch at https://occulydian.github.io/pokemas-gauntlet-planner/. The live app is a standalone HTML file served at both the project root and `planner.html`.

1. Check `git status` and fetch the latest deployed revision with `git fetch origin gh-pages:refs/remotes/origin/gh-pages`. Start live app changes from the latest `development` source branch. Edit `src/` and run `node build.mjs`. Generated HTML and community/Code.txt are ignored on development. Use a separate worktree if needed to preserve local edits.
2. Keep `index.html` and `planner.html` identical. Preserve `.nojekyll`. Keep private fixtures, rosters, credentials and downloaded datasets out of the public branch.
3. Run `cmp index.html planner.html` and `git diff --check`. Test the changed flow in a browser, including mobile layout and persistence after reload. Review the diff and commit only intended files.
4. Publish every completed live planner change to GitHub Pages for testing unless the user explicitly asks to hold it. No separate publication request is needed. Run `node publish.mjs` from the clean, reviewed development branch. This runs browser and community tests, pushes development, then checks the Pages ancestry and pushes the generated release from a separate worktree. Reconcile any upstream changes and retest before proceeding. Never force push. GitHub Pages builds automatically.
5. Check `gh api repos/occulydian/pokemas-gauntlet-planner/pages/builds/latest` for the published commit and a successful build. Fetch both public routes with a fresh query string and compare them with the committed HTML. Report the live link and any verification gaps.

## Community Clears
- Saved Teams shares manual duos with grids and video, or Autos with one to three pairs, required grids, a required self-reported consistency rating and an optional validated video. Keep the owner-approved public Apps Script /exec URL in communityEndpoint. Empty means preview only and the viewer reads the public spreadsheet. Never put credentials or user exports in the repository.
- The owner setup guide is community/index.html. After editing the catalog, community/service.js or community/links.js, run node community/build.mjs followed by node community/test.mjs. The build mirrors index.html into planner.html and produces community/Code.txt from the source catalog and shared validation code. Updating the live Apps Script requires the owner to replace the code and update the deployment.
- Verified (A:L) and Unverified (Approve checkbox A, data B:M) hold duos in target order. Preserve the legacy duo feed. Verified Autos (A:N) and Unverified Autos (Approve checkbox A, data B:O) use ?view=autos. Reports (A:Q, Unflag checkbox A) holds snapshots matched against the public source. Never include flags in feeds or change clear visibility or verification on report. Owner runs setupCommunity to check headers and install the shared approval trigger. Test with mocks without posting to the live sheet.

## Saved Teams
- My Teams manages the local library and full backup restore. View Shared reads Companion CSV v2/v3 through the same parser and team validation. Keep only populated Battle snapshots in a separate browser storage key. Never restore or export a visitor's data implicitly.
- Preserve source target ranks and member investments. Reuse the existing plan and library checks when copying. Test with generated CSVs, including malformed replacements, filtering, reload, duplicate and allocation checks, and clearing without touching personal data.

## Gauntlet controls
- Reset Gauntlet belongs beside Export CSV and Restore backup in Teams and uses the single local undo slot. Confirm first and default to retaining the rotation. Undo reset restores battles, rotation and all three hidden lists. Unfinished drafts are not recoverable. Keep Clear local data separate.
- The single Ignore roster investment checkbox applies across the rotation. Rank by lowest documented investment when enabled. Continue enforcing imported ownership, assignments and skips. With no roster the opt-in viewer browses all pairs.

## Faster reopening
- Keep sw.js beside the mirrored HTML files. Only cache the standalone app and requested Tracker PNGs. Preserve fresh release checks, offline fallback and compatibility without a service worker. Never cache submissions, personal files or unrelated GitHub Pages paths.
- Public solo and duo responses use separate feed keys in the existing IndexedDB store. Validate before saving and when reloading, and refresh in the background. Preserve the previous valid results on failure.
- At 900px and below only mount the active team's arena. Keep counts, assignments, exports and swaps based on the full plan. Roster search and sorting use the full catalog before batching.
- Test with a localhost server and a persistent browser profile. Check offline restart, release updates, roster scrolling, rotation swaps and desktop resizing. Keep synthetic test scripts and feed snapshots outside Pages.

## Hidden entries
- Keep solo hides in skippedSolos for older backups. Store hiddenTeams and hiddenDuos separately as arena and sorted pair keys. Hiding a duo covers every investment and target order. My Teams and Load saved share one list. View Shared is independent.
- Keep hidden lists collapsed and render labels only on expansion. Never delete saved teams or change ownership, allocations or community data when hiding. Include all lists in personal CSV backups, reset and undo.

## Compact team view
- Use Expand all across the seven compact views. Missing preferences default to collapsed. Preserve legacy collapse flags in local storage and CSV where false means expanded. Individual row overrides are temporary and follow team objects. Collapsed rows omit portrait markup and keep Used and custom ordering available. New team and New saved team start expanded and collapse independently without losing their draft.
- My Teams, Shared Teams, Save from plan, Load saved, Solos and Community Duo Clears use foldControls with independent collapsedLists defaults in local state and CSV. Keep collapsed rows portrait-free, solo arena names visible, and duo verification and attribution accessible.

## Gauntlet history and sharing
- Community Clears groups Solos, Duos and Autos. History stores independent snapshots in IndexedDB gauntlet-history-v1. Keep archived teams out of active allocations. Test save, repeat save, reset with and without archiving, undo and reload.
- Share current teams and History export use the same single-plan CSV. Include team investments, notes, links and targets. Exclude roster records, preferences, saved teams and other gauntlets. Test through View Shared and History import. Backup CSV covers the active state, not the separate History database.
- Keep CSV purpose teams for single-plan exports and backup for full exports. Block teams-only files in Restore, including the original unmarked title-bearing exports without sort settings. Test recovery, cancellation and History selection after reload.
- Reserve Eggmons by family through allocationId for all planned and used checks. Keep variant IDs for ownership, saved records and portraits. Test sibling roles, Abra and Alakazam, removal, swaps and older backups.
