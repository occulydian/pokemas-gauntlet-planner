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

Without imports, all sync pairs start at base investment and Eggmons are available by family. Tracker imports limit ownership. `ratingFor` supplies current investment unless overridden. `soloTeam` and `communityTeam` leave overrides empty and copy documented investment into editable notes. Preserve the selected links and warnings without copying contributor credit. Shared CSV snapshots retain their own investments.

## Sources and refresh

- `startCatalog` uses embedded data and validated cache. `checkCatalog` checks Tracker at most daily unless manually requested. `refreshCatalog` reads GitHub metadata for pomasters/SyncPairsTracker, downloads changed syncpairs.json and eggs.json, checks blob IDs and validates before installation. Tracker changes do not automatically regenerate the submission server’s catalog.
- Solos use the external document identified by `soloSheet`. Preserve rotation annotations in tab matching. `parseSolos` extracts investment, level, links, difficulty and advice. `chooseClear` filters by move level, then ranks upgrades. For 3 EX without EX Role, prefer 2 EX R over 3 EX R when no better option exists. “Also cleared at” accepts cheaper investment or a lower level at equivalent investment. The alternate level must be documented and at least 140. Ignore investment is global.
- Saved Teams posts through `communityEndpoint`. The browser and Apps Script share `community/links.js`. Validate again on the server. `community/service.js` reads the workbook with owner privileges. The default GET maps compact duo rows to the legacy public feed. Autos uses a separate query. Each category has a pending and verified tab. The shared edit trigger copies checked rows, confirms an exact match, then removes the pending row. Tab membership determines verification. Reports compare source values rather than row numbers and never enter either feed.
- See [owner setup](../community/index.html) for deployment and moderation. Manual duos require a video. Autos use ratedAuto and omit blank videos. The final field is a self-reported category, never a calculated success rate. The moderator reviews it. Omit missing legacy ratings and exclude the category from duplicate and report identity. Best-effort limits are global, ten submissions per minute and a separate ten report attempts. Never rely on client-side checks alone.
