# Orca renderer memory investigation — 2026-12-02

## Scope and safety

The running application was never killed, restarted, or replaced. All measurements below are read-only observations of `/Users/wow/Applications/Orca-branch.app`; all changes are commits in `/Users/wow/code/orca` on `local/everything` and require a user-controlled rebuild/restart before they affect that app.

The live app is build `1.4.214-local.1794982097000.5822a6241b5a`, Electron `43.8.10`, launched 2026-11-28 18:52. Its embedded commit (`5822a6241b5`, 2026-11-18) predates both the current integration HEAD and the upstream memory fixes measured here, so the live numbers are a baseline for an old build, not a measurement of the patched tree.

## Live memory map

macOS `footprint` is the comparable measure here; `ps RSS` under-counted the same tree by multiple GiB. At 2026-12-02 about 13:16 EST, the exact Orca process tree totaled **4,469,655,728 bytes (4.47 GB decimal / 4.16 GiB)**. Orca's own `orca diagnostics memory --json` independently reported **4,280,112,704 bytes** and categorized 2.89 GB as renderer memory.

| Process                                         |          Current footprint |             Peak footprint | Share of current tree |
| ----------------------------------------------- | -------------------------: | -------------------------: | --------------------: |
| Renderer PID 24615 (`--renderer-client-id=109`) | 1,867,453,672 B (1.74 GiB) | 2,471,220,744 B (2.30 GiB) |                 41.8% |
| Renderer PID 859 (`--renderer-client-id=5`)     | 1,021,627,872 B (0.95 GiB) | 2,063,552,088 B (1.92 GiB) |                 22.9% |
| GPU/helper PID 756                              |    481,658,440 B (459 MiB) | 2,163,214,136 B (2.01 GiB) |                 10.8% |
| Main PID 633                                    |    480,349,688 B (458 MiB) |    859,180,848 B (819 MiB) |                 10.7% |
| Remaining helpers/tools                         |           ~618 MB combined |                          — |                ~13.8% |

The two renderers own about **2.89 GB, 64.6%** of the exact tree. PID 859 is almost certainly the original main-window renderer because it is client 5 and has existed since launch. PID 24615 is client 109, started at 12:08 on 2026-12-02, and reached 1.74 GiB in about 70 minutes. There is no positive window-level attribution because renderer CDP is not exposed in this build; active `Partitions/orca-browser*` state and the absence of dashboard-popout/workspace-space partition directories make an embedded browser/webview renderer the leading explanation, but that remains an inference rather than a proven identity.

### What owns the renderer memory

`vmmap -summary` identifies the large anonymous Chromium regions by memory tag. For these Chromium builds, tag 253 is the V8 heap and tag 255 is Blink/PartitionAlloc (DOM, CSS, layout, and rendering objects). Dirty plus swapped bytes are the important measure because compressed/swapped memory still contributed to the machine's pressure:

| Renderer                   |   V8 heap (tag 253), dirty + swapped | Blink/PartitionAlloc (tag 255), dirty + swapped | Interpretation                                           |
| -------------------------- | -----------------------------------: | ----------------------------------------------: | -------------------------------------------------------- |
| PID 859, main-window-like  | 77.9 MiB + 130.2 MiB = **208.1 MiB** |           259.9 MiB + 488.2 MiB = **748.1 MiB** | Blink DOM/layout/rendering retention dominates           |
| PID 24615, second renderer | 82.2 MiB + 856.7 MiB = **938.9 MiB** |           298.0 MiB + 135.6 MiB = **433.6 MiB** | V8/JavaScript retention dominates and is heavily swapped |

This rules out a simple "live PTYs explain it" theory. Orca reported 49 worktrees but only 3 live terminals with attached PTYs. The renderer state still includes mounted or restorable terminal/chat/editor/browser surfaces across those workspaces. The measured split instead points to:

1. retained Blink DOM/layout in the main-window renderer, plausibly chat/editor/workspace surfaces kept mounted under hidden worktrees;
2. a fast-growing V8 heap in the separate renderer, plausibly an embedded browser/webview page or a secondary window;
3. GPU/compositing backing stores, which peaked above 2 GiB even though the GPU process currently sits near 459 MiB.

The on-disk terminal scrollback for the live profile was small: 24 `output.log` files totaled only **0.078 MiB**, largest 79.5 KiB. Thus persisted PTY output was not the live multi-GiB driver in this particular session, although in-renderer xterm scrollback can still be significant in longer or noisier terminal sessions.

## Renderer architecture relevant to retention

The current renderer intentionally keeps workspace surfaces mounted rather than destroying them:

- `TerminalWorkbenchContainer` hides inactive workbenches with CSS/inert state; it does not unmount the whole worktree.
- `TerminalSplitWorkspaceSurfaces` maps mounted worktree IDs to per-worktree surfaces and passes visibility as a boolean.
- `WorktreeSplitSurface` can release terminal layout when cold-parked, but overlay layers and some browser/emulator surfaces can remain.
- Browser guests intentionally have a paint-retention path because `display:none` stops screencasting/control. Removing that blindly would break mobile/agent browser control.
- Native chat visual frames deliberately remain mounted after first appearing near the viewport so interactive state survives scrolling.

Cold-park and hidden WebGL canvas release machinery already existed in the pre-upstream integration branch, but the running build predates important late-November upstream fixes. The measurement supports reducing hidden DOM/editor/WebGL retention rather than merely capping PTY process count.

## Upstream state and divergence

The actual upstream is `https://github.com/stablyai/orca`. It was already configured as `origin`; this investigation also added the explicit `upstream` remote with the same URL so future comparisons are unambiguous. The fork remote remains `fork = haydenflinner/orca`.

At the starting integration commit `7fb3f81d148`:

- merge-base with `origin/main`: `43fb152eae56` (2026-11-24)
- local ahead / upstream behind count: **107 ahead, 2,850 behind**
- aggregate local-only diff from merge-base: about **313–320 files, +10.1k / -2.4k**
- 74 first-parent local-only commits, 107 total local-only commits, 9 local merge commits

Local divergence is an integration branch, not one feature: Devin native chat/ACP adoption, mobile voice mode, sidebar/project grouping and density changes, CLI chat list/read, Linear visibility, listener-cap and webContents fixes, repo-picker behavior, and related gate fixes. A wholesale rebase onto 2,850 newer upstream commits would be high-risk.

A read-only `git merge-tree --write-tree --name-only HEAD origin/main` preview reported **335 conflicted paths**, concentrated in ACP/native chat, mobile, sidebar/worktree UI, browser lifecycle, worktree removal, and status/usage surfaces. The honest integration path is therefore:

1. preserve the existing integration branch with a backup ref;
2. either merge `origin/main` once and resolve the 335-path conflict set deliberately, or rebuild a fresh integration branch from upstream by merging the still-existing topic branches;
3. do not force a rebase that rewrites or loses local work;
4. independently cherry-pick small memory fixes first, as this investigation did, because they are useful even before the large integration is attempted.

## Upstream memory work harvested

Relevant upstream commits found after the local merge-base include:

- `52a5ff8a887` — stop pinning terminal reattach snapshots; remove process-wide 4 GiB V8 heap override (#53407)
- `5e94be90593` — shrink hidden WebGL glyph atlas textures to 1x1 on backing release (#52905)
- `fa1b1711dde` — unmount hidden worktree EditorPanel views (#52908)
- `1dd67d62302` — preserve RoomOverlaySlot scroll position across switches (#52917), required follow-up to the room half of #52908
- `8e91a7504b8` — copy skill summary fields so they stop pinning whole SKILL.md files (#52336)
- `0b62e365c00` — pack uniform-attribute Latin-1 xterm scrollback lines and release vacated slots (#52310)
- `132e0e3f94b` — pack multi-attribute/BMP xterm scrollback lines (#52502)
- `4c93ad1c2f8` — release non-prewarmed hidden worktree WebGL canvas backing after 30s (#52650)
- `c0805b8a5a6` — free background browser tabs under system memory pressure (#52667)
- `6dacf6c353b` — bound initial native-chat history windows and paging (#53792)
- `c65255ccac7` — append streamed native-chat text deltas instead of repeated copies (#53973)
- `d59100ba89e` — ring-store PTY tails with lazy previews (#53425)
- `c397011d6c5` — capture retained main-process memory growth and periodic heap stats (#53424)

The xterm packing commits were evaluated but **not landed** in this pass. They conflict with this branch's older patched xterm versions (`6.1.0-beta.336` locally versus beta.338/beta.340 upstream) and generated patch/lockfile conflicts across binary patch artifacts. They remain the largest clearly quantified terminal-scrollback win and should be ported as part of the upstream xterm dependency alignment rather than as an ad hoc patch merge.

## Local commits landed

Five upstream commits were cherry-picked onto `local/everything` (with conflict resolution only where this branch differed):

1. `2a37b57bc5a` — `fix(memory): stop pinning terminal reattach snapshots and remove 4GB V8 heap override (#53407)`
2. `38525500bf9` — `perf(terminal): shrink hidden WebGL glyph atlas textures to 1x1 on backing release (#52905)`
3. `355057ab6f9` — `perf(renderer): unmount hidden worktree EditorPanel and RoomOverlaySlot views (#52908)`
4. `22119aff3b7` — `fix(skills): copy cached skill summary fields so they stop pinning whole SKILL.md files (#52336)`
5. `3a1221d018f` — `fix(renderer): keep RoomOverlaySlot mounted to preserve scroll position across switches (#52917)`

The last commit intentionally reverts only the RoomOverlaySlot half of #52908. The editor half remains: hidden worktrees now unmount Monaco/diff/notebook/markdown editor panels while editor view state and drafts stay in their existing stores. The local conflict resolution also preserves this branch's existing, more aggressive hidden-canvas eligibility behavior; the atlas shrink runs whenever that existing policy releases a hidden terminal backing.

## Before/after evidence and expected effect

Because the live app cannot be restarted, there is no truthful live after-measurement. The numbers below are the upstream PR measurements for the exact patches landed here, plus live baseline facts verified on this machine:

- **V8 heap override:** both live renderers were launched with `--js-flags=--max-old-space-size=4096`. The landed patch removes that process-wide override. Upstream measured 477 MiB dirty V8 heap versus 194.6 MiB live after GC in a renderer, about **280 MiB of dead old-space garbage allowed by delayed major GC**. This patch restores Chromium's default GC pacing; it is a growth/retention reduction, not an immediate fixed-size allocation removal.
- **Terminal reattach pinning:** upstream heap snapshots observed about **0.75 MiB + 0.82 MiB pinned per hidden reattached terminal** until reveal/fit. The landed patch clears `connectResult` and prefetched park snapshots after paint and avoids capturing them in deferred-fit closures.
- **Hidden WebGL atlas textures:** upstream measured GPU footprint **581 MiB → 543 MiB (-38 MiB)** and IOSurface **60 MiB → 33 MiB (-27 MiB, -45%)** in its scenario, with up to **64 MiB per context** when a shared atlas reaches 4096×4096. Restore latency was **0.1–0.2 ms** and first reveal frames were fully painted.
- **Hidden editor unmounting:** upstream describes recovery as **tens of MiB per hidden workspace** in renderer V8 fibers, DOM nodes, and PartitionAlloc slabs, depending on whether Monaco/diff/notebook/markdown views are open. This directly targets the measured tag-255/Blink dominance in PID 859.
- **Skill metadata string slices:** upstream measured **38.6 MiB → 0–0.25 MiB** for 200 large skill summaries and **51.5 MiB → 0.3 MiB** for 320 reads of a 250 KiB skill file. The benefit depends on how many large skills are installed.
- **Xterm packing not yet landed:** upstream measured a 4,000-line scrollback at about **3.90–5.55 MiB → 0.375 MiB (-90% to -93%)** for plain ASCII and **4.4–7.68 MiB → 0.849 MiB (-81% to -89%)** for richer lines. This is a high-priority remaining upstream harvest.

## Validation

`ORCA_CODE_QUALITY_BASE=7fb3f81d1484e057d154615bda31c41077f1ac6f pnpm check:changed` passed all **41 checks** in the final validation run (163.6 seconds), including format, oxlint, typecheck, changed-code quality, unit tests, and the selected ratchets.

## Remaining work

1. Rebuild a separate dev/test instance and measure boot/hidden-worktree memory if a safe side-by-side measurement environment is needed; do not restart the user's live app.
2. Port xterm packing (#52310 and #52502) together with the upstream xterm patch/dependency alignment; it is likely the largest terminal-scrollback win.
3. Investigate the fast-growing second renderer with a newer build's Resource Manager separation for embedded browser renderers (`3d92f957a7b`) and browser memory-saver work (`c0805b8a5a6`). The live process attribution is not yet certain.
4. Plan the upstream integration deliberately. The 335-path merge preview means this is a project of its own, not a side effect of a memory patch.
