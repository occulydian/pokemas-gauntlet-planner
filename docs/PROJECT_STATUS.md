# Project status

**Live application** — [Legendary Gauntlet Companion](https://occulydian.github.io/pokemas-gauntlet-planner/), served from `gh-pages`. Edit [development](https://github.com/occulydian/pokemas-gauntlet-planner/tree/development) and run `node build.mjs` to generate the two HTML routes and community script. Check the latest remote revision before editing. Older main, Tracker preview and data-pipeline work are separate from the deployed app. Do not overwrite Pages with an older generated build.

## Working features

- When another tab saves your plan, the older tab warns before overwriting it. Export any unsaved work there before reloading.
- CSV and Drive backups include newly catalogued sync pairs used in all-pairs planning. Shared workbooks identify both copies of Alcremie and Deerling independently of roster ownership. History follows the Streak completion sort within each arena.

- Pair searches accept straight or curly double quotes for whole words and phrases. For example, `"N" zek` matches N & Zekrom. Unquoted terms still match partial names.

- Streak records completion order as teams are checked. The Completion order sort orders finished teams within each arena while preserving planned slots. Show completion order independently switches expanded completed cards between editable clear numbers and the Completed heading. Clear numbers are editable across the streak. Earlier clears without recorded numbers start in added order. An occupied number shifts later clears forward to the next gap. Future numbers are skipped during automatic numbering. Full backups retain this order.
- Desktop Streak defaults to Current rotation. Select an arena beside the status filter to spread its teams across three independent columns in row order while keeping all arena headers and draft editors visible. Mobile uses the arena tabs.

- Single-arena Solos shows the portrait on the left, investment, level and links stacked on the right, and notes in the upper right below the pair name. Independent desktop columns expand separately. Single arenas show two cards across above 900px, three from 1080px and four from 1280px. Multi-arena comparisons show two across above 900px and three from 1320px. Solos shows one selected arena or up to three arenas in the current rotation. Desktop My Teams, View Shared and Duos use the single-arena Solos column counts and independent columns. Duos wraps its checkboxes together below the filters when needed. Duos retains All arenas.

- Manual Drive sync is configured for Google OAuth test users. See [owner setup](ARCHITECTURE.md#optional-google-drive-sync). Archived History remains device-local.

- The roster introduction lets players plan with every sync pair at base investment and every Eggmon role. Use my roster restores the custom view. Editing or importing a roster also leaves this mode. Both rosters stay in the backup.

- The desktop layout grows to 1600px. Desktop team slots scale up to 120px wide and roster portraits up to 72px. Planned arenas remain side by side above 900px. Roster and Solo grids fit more entries across, saved and community teams use up to three columns, and Gauge Viewer places move order below setup on the left and battle controls on the right from 1200px.

- Half bar toggles the HP ≤ 50% condition during playback and clears at the next HP bar. Gauge Viewer automatically advances through sync moves without consuming gauge or a rotation slot. Sync now lets players correct the count. Gauge acceleration persists for arenas with permanent field effects and lasts 50 battle seconds elsewhere.

- Solos and Duos each have their own arena filter and availability setting. Solos always sorts by sync pair. Solos outside the rotation can be viewed and saved. Adding one to the plan requires its arena in the rotation. Refresh reloads the selected arenas.

- Mobile Teams tabs and compact clear headers use arena sprites with accessible names. Arena references and streak PNGs keep written names. In the pair picker, tinted rows use an outlined sprite to open a different assigned team. Draft reservations have no shortcut.
- Roster, Eggmon and picker filters use All pairs, Available, Planned and Used. Yellow means planned and red means used. Select the arena sprite on a tinted roster card to open its team. The pair portrait and name open the profile. Generation VII icons are embedded from src/arena-icons. Eggmon roles and evolutions share the family allocation. The entire Eggmon card shows the family status color and the arena sprite opens the team. Team status is Planned or Completed.
- Shared controls in styles/actions.css use green for primary actions, neutral controls for editing and replacement, and red for destructive actions. Spreadsheet tips are collapsed under Teams.
- Roster profiles show investment controls directly for a local roster. The roster cannot add pairs to the plan. Eggmons groups owned species by family. The species switch sits beside the portrait. Tap an Eggmon card to reveal or hide owned roles. Cards start collapsed. Switching species keeps the current expansion state. In Edit roster → Add Eggmon, tapping a species and role saves it immediately and keeps the list open.
- Abra, Igglybuff and Kakuna use embedded Tracker trainer frames with the selected species in the lower-right circle. Search by species and role in Eggmons or the team picker. Manual ownership is separate per stage. Tracker imports apply the selected role to both stages because they share a Tracker entry. Older rosters retain Abra roles previously shared with Alakazam.

- Teams → Streak → Export → Share streak (.xlsx) creates one visible worksheet for editing in Excel or Google Sheets and a hidden Pair IDs tab that now stores only the format marker and rotation. Victor’s Urshifu variants have visible Dark and Water labels. Three arena blocks sit side by side. Each target shows the pair and investment on separate lines. Completed teams appear first in each arena. Battle notes attach to Video when linked, otherwise to Grids even if blank. Total teams and team sizes recalculate from occupied targets. Completed and planned counts are marked as export-time values because spreadsheet formulas cannot read manual fills. Copy formatting to change both fill and text color. Keep both tabs and the arena headers. The first occupied pair’s fill determines status (green for completed, no fill for planned). Teams → Restore → Replace active streak confirms replacement and saves a recovery point. Import to history and Open shared streak leave the active plan untouched. Older workbooks with “cleared” headers remain supported. Menu → Import / Export groups private CSV backup and restore with Tracker roster imports. Active streak XLSX and PNG controls stay in Teams. Recovery shortcuts remain in Teams. My Teams, View Shared and Load saved initially render 24 teams and load further batches as you scroll. Filtering uses the full list.

- Deleting a saved team keeps only that team and its position in the undo slot. Teams → Restore → Undo deletion restores it without rolling back later edits.
- Hidden teams, duos and solos load compact portraits in batches of 48 on expansion. Search and filters apply to hidden counts and rows. Unhide all restores only matching entries.
- Saved, shared and community clear portraits tint used pairs red and planned pairs yellow. Assignment conflicts still block adding a team.
- My Teams → Unplanned only excludes teams with any pair already planned or used, including alternate Eggmon family members. The filter lasts for the browser tab session.
- In My Teams, only the pencil editor offers lineup changes. Tap an empty slot to add a pair, a portrait to replace it, or the × on an occupied slot to remove it. Save team commits the changes.
- History shows two or three arenas side by side at 1100px and above, with separate incremental loading and shared search. Smaller screens and larger rotations use arena tabs. Both layouts show completed and total counts. Green cards indicate completed teams and yellow cards indicate planned teams. Teams, Saved Teams and Community Clears show chevrons only on expanded cards. Search covers the streak. Archived teams have independent pencil, note, link and investment controls. Editing the active streak’s archive keeps it as a separate snapshot on the next Save to history. Only current rotation arenas offer Add to Streak, which copies the team as planned and checks current availability.
- My Teams portraits edit saved investments and target order. Update from roster previews investments and flags missing pairs only after a tap. Existing plans, History and the roster stay unchanged.
- The team picker filters the full catalog and loads 48 entries at a time. Saved-team writes and visibility updates require a successful local save. Replacing a hidden team makes it visible again.

- Edit roster manages local sync pair investments and Eggmon roles. Start empty, keep the current catalog, or import from Sync Pairs Tracker. Team edits update ownership and investment only when “Also update my roster” is selected. Reimports replace the selected roster after confirmation. Export backup CSV backs up both rosters. Share streak (.xlsx) shares battles and their notes without the rosters.

- Manual planning across up to three arenas, target order, swaps, custom sorting, ownership and allocation filters, completion tracking, notes, links and optional Commander.
- Independent My Teams builder, saving directly from Streak cards, shared XLSX preview, streak history, recovery, CSV backup and transparent streak PNG export with up to three arenas per page, including arenas outside the rotation.
- Tracker sync pairs and Eggmon imports, catalog fallback, arena reference and gauge viewer. The Companion intentionally leaves collection management to Tracker.
- Community Solos and Duos support filtering, hiding, planning and saving. The source investment stays in Notes while portraits follow the roster. Autos shares the compact team layout with Duos and has its own Expand all preference, arena and consistency filters.
- Submission and report forms place required-field guidance below inputs. Auto battle sits below Video. Manual sharing is duo-only. Autos allow one to three pairs and require a consistency rating. No rating is preselected. The Autos list can filter by rating.

## Next checks

1. **Verify the owner’s Apps Script deployment.** Verified Autos is ready. Running setupCommunity converts the legacy Autos queue to Unverified Autos. Check both Auto tabs and Reports before testing the updated deployment. The replacement script is in [community/Code.txt](../community/Code.txt). A successful Pages build does not update Google. Confirm setup and the existing deployment version before diagnosing a feed mismatch. Use read-only checks and mocks, not production test submissions.
2. Verify on a real iPhone after switching from Masters. Check memory pressure, restored tab and scroll, long streaks, modal close controls and external links in Home Screen mode. Keep the existing status bar styling. The earlier haze workaround was reverted at the owner’s request.
3. Watch for Tracker changes and solo document tab renames. Refresh the script catalog when new keys are missing from submissions. Preserve the last good data on failures. Check both Pages routes independently if the environment permits.

## Deferred work and boundaries

- No recommendation engine or full battle simulator is planned for this phase. Reuse already extracted arena facts. Prefer curated Tracker and solo sources. Avoid reviving manual spreadsheet transcription or bulk video timestamp research.
- If resuming the separate data pipeline, inspect that checkout’s PROJECT_HANDOFF.md and docs/pipeline.md first. Its update command and generated outputs do not run as part of Pages publishing.
- Local browser and installed Home Screen storage may differ. Use a backup CSV for active state and export History separately. Personal rosters, test files and credentials stay out of public commits.

See [AGENTS.md](../AGENTS.md) for release checks and [architecture](ARCHITECTURE.md) for data flow.
