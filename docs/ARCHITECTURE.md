# Companion architecture

## Runtime and navigation

GitHub Pages serves one standalone application. Edit the [development branch](https://github.com/occulydian/pokemas-gauntlet-planner/tree/development) and run `node build.mjs`. The two generated HTML entry points are identical. No runtime loader or third-party library is needed.

| Source | Responsibility |
| --- | --- |
| `src/index.html`, `src/styles/` | Markup, ordered includes, themes and responsive layout |
| `src/core/` | Catalog initialization and refresh, state, storage, recovery, assignments, rendering and navigation |
| `src/components/` | Portraits, team cards, filters, inputs, dialogs and selection controls |
| `src/features/` | Roster, Eggmons, team planning, community views, history, gauge and settings |
| `src/exports/` | Tracker input, private backup, XLSX reader and writer, PNG rendering |
| `src/data/` | JSON for pairs, eggs, arenas and Eggmon skills |
| `community/` | Shared URL rules, owner guide, service and offline tests |

The build preserves classic script evaluation order. The template is the dependency order for top-level initialization. Keep persistent writes in core storage and reuse the existing team and allocation helpers across features. Run `node test.mjs --browser` for a full local check.

- `switchTab` moves shared controls and selects a renderer through `render`. Numeric IDs are persisted. Append new views rather than renumbering them. Community Clears (9) routes to the remembered Solos (6), Duos (7) or Autos (10). Save the view in both history and the local resume record. Restore scrolling after layout settles.
- `teams` renders the rotation. `battle` and `bindTeam` serve both planning and library drafts. `syncCards` reuses unchanged DOM. `foldControls` defers expanded content. Keep counts and validation independent of mounted cards.
- `openEditor` hosts modal forms. Use in-app confirmation for destructive actions. Escape source text, validate links and open external destinations in a new tab with opener isolation.

## State and identity

| Store | Contents |
| --- | --- |
| Local storage, `pokemas-gauntlet-planner.v1` | Active rotation, teams, library, roster, Eggmon ownership, settings and hidden lists |
| Separate local keys | Shared XLSX battles, theme, resume position and recovery state |
| IndexedDB, `gauntlet-history-v1` | Named snapshots including cleared and uncleared battles |
| IndexedDB, `gauntlet-tracker-v1` | Public Tracker catalog and cached community source responses |
| Service worker, `sw.js` | App fallback and requested Tracker artwork within the project scope |

A team holds `boss`, three `keys`, target ranks by slot in `targets`, per-key overrides in `members`, `status` (1 planned, 2 used), `Grids`, `Reference` and `note`. Keep storage keys stable even when UI labels change. Sort by rank for submission. Compact gaps when committing. Removing the final pair removes the planned battle. Unsaved builders are transient.

`byKey` resolves variants. `allocationId` reserves an Eggmon family across evolutions and roles. Release only the replaced slot when offering alternatives. `teamIdentity` compares arena and sorted member IDs, ignoring order, investments and links. Replacing a saved duplicate requires confirmation. Only active teams reserve pairs.

Without imports, all sync pairs start at base investment and Eggmons are available by family. Tracker imports limit ownership. `ratingFor` supplies current investment unless overridden. `soloTeam` and `communityTeam` leave overrides empty and copy documented investment into editable notes. Preserve the selected links and warnings without copying contributor credit. Shared XLSX snapshots retain their own investments.

Each tab remembers the last active plan it read or successfully wrote. Saves, checkpoints and Drive sync check that the stored plan still matches. If a different tab has saved changes, export any unsaved work before reloading. The comparison and write are separate browser operations, so avoid simultaneous edits.

Full CSV and Drive backups include sync pair cards for roster, streak and Saved Teams entries added since the embedded catalog. History stores the cards needed by its own teams. History snapshots use the Streak sort within each arena, including completion order and reverse order.

Streak workbooks always display copy numbers for Alcremie and Deerling and record their keys on the hidden Pair IDs sheet. When an older workbook omits a number, the importer accepts a single matching key from that sheet. If the copy is ambiguous, add `#1` or `#2` after the pair name in the indicated cell and retry.

## Sources and refresh

- `startCatalog` uses embedded data and validated cache. `checkCatalog` checks Tracker at most daily unless manually requested. `refreshCatalog` reads GitHub metadata for pomasters/SyncPairsTracker, downloads changed syncpairs.json and eggs.json, checks blob IDs and validates before installation. Tracker changes do not automatically regenerate the submission server’s catalog.
- Solos use the external document identified by `soloSheet`. Preserve rotation annotations in tab matching. `parseSolos` extracts investment, level, links, difficulty and advice. `chooseClear` filters by move level, then ranks upgrades. For 3 EX without EX Role, prefer 2 EX R over 3 EX R when no better option exists. “Also cleared at” accepts cheaper investment or a lower level at equivalent investment. The alternate level must be documented and at least 140. Ignore investment is global.
- Saved Teams posts through `communityEndpoint`. The browser and Apps Script share `community/links.js`. Validate again on the server. `community/service.js` reads the workbook with owner privileges. The default GET maps compact duo rows to the legacy public feed. Autos uses a separate query. Each category has a pending and verified tab. The shared edit trigger copies checked rows, confirms an exact match, then removes the pending row. Tab membership determines verification. Reports compare source values rather than row numbers and never enter either feed.
- See [owner setup](../community/index.html) for deployment and moderation. Manual duos require a video. Autos use ratedAuto and omit blank videos. The final field is a self-reported category, never a calculated success rate. The moderator reviews it. Omit missing legacy ratings and exclude the category from duplicate and report identity. Best-effort limits are global, ten submissions per minute and a separate ten report attempts. Never rely on client-side checks alone.

## Optional Google Drive sync

The public OAuth web client ID in `src/features/drive.js` is configured for the test build. With no ID, Settings explains that sync is unavailable. No Google Identity script loads until the user selects Connect Google Drive. Sync now requests a short-lived token held in memory and uses only the Drive app data scope. Disconnect revokes authorization and keeps both copies. Reloading discards the token. The community script never receives tokens or backups.

### Owner setup

1. Create a dedicated [Google Cloud project](https://console.cloud.google.com/) and enable Google Drive API. Keep this project for future releases because Drive app data belongs to the app.
2. In Google Auth Platform configure Branding and Audience. For external testing, add your Google account under Test users. Under Data Access add only `https://www.googleapis.com/auth/drive.appdata`.
3. Create a Web application client in Clients. Add the authorized JavaScript origin `https://occulydian.github.io` and, for the organization build, `https://pomaslgcomp.github.io`. Optionally add `http://localhost:8989` for testing. Origins exclude the repository path. Only use a shared origin if all scripts hosted there are trusted.
4. Paste the public client ID ending in `.apps.googleusercontent.com` into `driveClientId`. Never add a client secret. Run `node build.mjs` and serve the repository with `python -m http.server 8989 --bind 127.0.0.1`. Visit http://localhost:8989/ and use Settings → Cloud sync.
5. Test with disposable data across two browser profiles on the same Google account. Save on one, use the Drive copy on the other, then test cancellation and revocation. Complete Google’s consent and production requirements before public use.

The versioned JSON file contains the active CSV backup and validated preferences. History, unfinished drafts, shared teams, navigation and local recovery records stay on the device. Replacement uses the existing recovery slot for the active plan. Theme is stored separately. Each sync compares whole copies. Avoid simultaneous writes from multiple devices. The version check and conditional write when an ETag is available reduce races but do not guarantee atomic updates. Run `python tests/drive.py` after building for offline browser checks.

The standalone `privacy.html` page is linked inside Settings → Cloud sync before the Drive controls. Include it alongside both planner routes in every deployment. Review the policy when storage, sync or community sharing changes.
