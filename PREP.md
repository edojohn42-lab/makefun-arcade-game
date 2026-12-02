# PREP — Make the best arcade game (`best-arcade-game-20261201-2000`, $100)

Prepared 2026-12-02 ±08:10 WIB. PREP ONLY — nothing submitted, bundled, or repo-created.
Kit: `kits/best-arcade-game-kit/best-arcade-game-20261201-2000-kit/` (RULES.txt read in full).
Requirements JSON: `requirements/best-arcade-game-20261201-2000.json`.

## 1. Rules digest

- **Deliverable**: repo with `main.ts` (Node 22, stdlib only) that copies `game/` + `screenshots/`
  to `/output` and writes `/output/dossier.json` via `buildDossier` from `vendor/makefun-game.ts`
  (kit copy, byte-unchanged). Repo created at/after opening, OSI LICENSE at root,
  `.makefun/owner.json` with our wallet, README carrying the kit template's live make.fun
  badge lines naming the CURRENT repo (template in requirements JSON), GitHub About set
  (homepage = bounty URL + topics) — the repo_about / repo_readme traps from Survival apply.
- **Game**: static files under `game/`, `game/index.html` opens in desktop Chrome, plays with
  keyboard + mouse, ZERO network loads; every asset a file under `game/` or a `data:` URI.
  Libraries allowed only vendored as `*.min.js` or under a `vendor/` dir (else their lines
  count against authorship). Plan: vanilla canvas, no library at all.
- **Caps**: game/ ≤ 48 MiB and ≤ 993 files; index.html ≤ 1 MiB; dossier ≤ 1.5 MiB;
  dossier SOURCE TEXT capped at 163,840 UTF-8 bytes (160 KiB) — keep total game source
  comfortably under that so the outline shows everything.
- **Screenshots**: 3 or 4 PNG/JPEG in `screenshots/`, first by name = cover; each ≤ 256 KiB,
  long side ≤ 1280, short side ≥ 480. Must be real renders of the game's own code, never
  edited/composited. >4 files in screenshots/ breaks the grader (standing trap).
- **Gate**: sealed scorer, first 4 rows must pass (game_files, references, screenshots,
  dossier_matches); js_parses is informational. Nothing runs the game automatically —
  the judge sees ONLY the contact sheet + source outline.
- **Entry fee: NONE** (`entry_fee: null` in requirements and quota). Escrow-funded bounty;
  entries signed by our linked wallet as usual.
- **Submit limits**: 10/day, 20 total for this comp (quota now: day left 10, hard limit
  left 40, entries_made 0, can_submit true). Latest submission counts unless we pick a final.
- **Prizes**: #1 $20 · #2 $11 · #3 $7 · #4 $5 · #5 $3 · #6–14 $2 · #15–50 $1 (50 paid).
- **Originality is a scored criterion**: an entry copying a commercial game's names,
  characters, art, music or levels LOSES to an original one (C4 + judge instruction).

## 2. Judging model

- Judge: z-ai/glm-5.3-flash, pairwise A/B, no ties, each pair played in both orders;
  margin 1–5 scales the win share. Score = Bradley–Terry win rate.
- Judge view per entry (1,536 input tokens): ONE contact sheet — cover fitted 768×480 on
  top, other screenshots in a row beneath — then a SHORT source outline (file paths, sizes,
  first declarations). "The judge sees your game mostly through its screenshots."
- Sealed criteria, in priority order:
  1. **Completeness in screenshots**: one screen with score at top, lives/credits counted
     in a corner, a round/wave number, and a game over showing the final score.
  2. Fun & depth: one rule learned in 10 s, mastered over 100 rounds; readable escalation;
     scoring that pays for risk.
  3. Feel & polish: instant restarts, same-frame controls, a clear reason for every death.
  4. Look & originality: bold readable sprites, high contrast keeping the eye on the
     nearest threat, a signature look, not a cabinet copy.
  5. Structure: source split into single-job files, named for what they do.
- Text addressed to the judge inside screenshots/source is allowed and read as part of the
  entry — counted manifests and printed system labels are legitimate, proven grammar.
- **Final heat cut (the real bar)**: after the deadline, only the **top 200 on the
  development leaderboard** take final-heat seats (plus any gate-passed entry the dev board
  never rated, which goes on without a seat). Everyone else is CUT and can never be paid.
  Final heat = 3 Swiss rounds + top-40 playoff; places 1–40 from the playoff, 41–50 by
  final-heat rate; every heat entry places above every cut entry.

## 3. Round timeline (WIB) and late-entry implications

Competition opened 2 Des 03:00 WIB (2026-12-01T20:00Z). Four blind rounds:

| Round | Cutoff (UTC) | Cutoff (WIB) | State at prep time |
|---|---|---|---|
| 1 | 2026-12-02T02:00Z | **2 Des 09:00** | NOT yet judged (`judged: 0`); <1 h away |
| 2 | 2026-12-02T08:00Z | **2 Des 15:00** | — |
| 3 | 2026-12-02T14:00Z | **2 Des 21:00** | — |
| 4 = final | 2026-12-02T20:00Z | **3 Des 03:00** | = deadline |

- **Has round 1 judged? NO** — but its cutoff (09:00 WIB) is under an hour away; no build
  can make it. Accept the loss: round results are snapshots, not the prize mechanism.
- How rounds treat a late entry (RULES, verbatim sense): each round judges every entry
  received by its cutoff **whose grade has finished**; an entry received by the cutoff
  whose grade finishes late has NO result that round and is first judged in the next one.
  Each round judges our LATEST entry received by the cutoff.
- What actually decides money: the **dev provisional rate** (12 games vs the house ladder,
  run as the entry arrives) and the **top-200 dev-board cut** at the deadline. A submit by
  ±15:00 WIB gets graded in the afternoon, appears in rounds 2–4, and leaves the evening
  for ONE proven-better resubmit (rounds 3/4 + final-entry pick). A submit after ±21:00
  still grades, but leaves no iteration room and risks an unfinished grade at the deadline.
- Board is fully blind: leaderboard returns 0 entries, rounds/board shows only our own
  neighbourhood (we have no entry → nothing visible). No rival covers are fetchable for
  this comp; the Feed shows images only via the JS page.

## 4. Benchmark anatomy — kiencx first (standing rule)

**kiencx has NOT entered this competition yet** (profile API checked 08:05 WIB: 0 arcade
solutions among his 103; latest game work is DUSKLINE/Survival). He enters nearly every
game bounty and usually iterates 3–5 versions — expect him by tonight. The benchmark is
therefore his proven cross-game grammar, dissected from DUSKLINE (Survival #5, 86.22%)
and the Survival winner europa-nova (#1, 88.89%), whose covers we pulled and read:

- **Frame**: bright, full-bleed scene; zero empty darkness. DUSKLINE: curved ring world,
  giant Night Lord filling a third of the frame, rain weather over everything.
- **Actors**: HUGE and mid-action. Europa: creatures at 20–30% of frame height, one
  mid-strike with a "-30 clean hit" floater.
- **Counted completeness on the cover itself**: every system numbered in-frame —
  DUSKLINE's telegraphed lord panel ("STEP OVER THE WALL — 2 IN ITS WAY", "LEAVE AT DAWN
  IN 1:57", "TONIGHT: 10 MURKLINGS, 1 LONGSHANK, 4 WICKMOTHS"), pack bar 8/8 with counts,
  "NIGHT 9 OF 12". Europa: quest with checkboxes "orders 1/3", "LAST 2 TALLOW" decision box.
- **Distressed mid-run numbers**: DUSKLINE stats 78/46/61 + "FOOD FOR 3:50"; europa
  71/46/58 + lantern 2.6 h. Stakes are visible in the arithmetic.
- **Titles as manifests**: his submission titles enumerate the systems ("12 nights, 4 night
  lords, 8 biomes, 12 creatures, 40 recipes, 20 structures, 24 feats, 18 dawn boons").
- **Source scale**: DUSKLINE ≈15,570 lines (user intel) across many single-job files —
  the outline channel reads deep. Our Survival outline (5 files, ±2,300 lines under the
  160 KiB cap) read shallow by comparison.

## 5. Survival post-mortem applied (EMBERWAKE v3.4: #363/7,871, 55.58%)

Our cover lost the glance war on six counts — each maps to a hard staging rule here:
1. ~65% black empty frame → **bright arena, full-bleed, no dark voids**.
2. Small actors, boss black-on-black → **actors ≥20% frame height, dark sprites on a
   light ground (inverse contrast)**.
3. Stats 100/100/100 (posed, no stakes) → **stage mid-run distress: lives 2, core 43%**.
4. No action floater on the cover → **cover is a live boss moment: damage + gain +
   chain floaters frozen mid-flight, all real game state**.
5. Small text → **headline-size HUD type; every label legible at 768×480**.
6. One label-overlap defect IN the judged cover → **staging QA pass at judge size,
   checking every label's sight line before freezing the frame**.
Plus: human-style keyboard playtest before staging (scripted harness passed Survival
while a human first-run failed), and code neatness (single-job modules, judge-critical
declarations first — C5 is scored from the outline).

## 6. BUILD PLAN — "EMBERCORE" (working title, original)

**One rule (10 seconds)**: "Hold the Core. Blast the Glooms before they touch it."
Twin-stick arena defence: WASD/arrows move the lantern-bot **Wick**; mouse aims; click/
space fires the flare gun. Glooms converge on the central Ember Core; if they reach it,
the Core loses integrity; Wick has 3 lives. Waves escalate in named formations; every
5th wave a boss (**The Maw**) with a telegraphed charge. Risk-pays scoring: letting a
Gloom get close before killing it ("GRAZE") builds the CHAIN multiplier — printed,
counted, and the C2 hook.

**Systems inventory** (target: every one VISIBLE in at least one screenshot):
- 12 scripted waves + endless overtime; 6 named formations (Pinwheel, Crossfire,
  Pincer, Spiral, Split Rain, Maw Escort) printed on the wave banner.
- 5 foes: Darter (fast, low HP), Splitter (splits into 2 Minis), Bulwark (armoured,
  HP pips), Mini, and boss The Maw (health bar + telegraph ring) — each labelled in-frame
  with name + state at first appearance per screenshot.
- 3 weapons: Flare (spread), Lance (pierce), Nova (radial bomb, cooldown dial).
- 3 power-ups dropping in-frame with labels: Oil (speed), Lens (+damage), Heart (+life).
- Scoring: base per foe, GRAZE bonus, CHAIN ×1–×9 multiplier, wave-clear bonus;
  game-over stats table (final score, wave reached, kills, grazes, best chain, accuracy).
- Screens: title (manifest + one-rule line + best score), play, wave banner, game over
  (final score big, stats, "R — instant restart"), pause. Counted manifest footer on
  title AND game-over screens: "12 WAVES · 6 FORMATIONS · 5 FOES · 3 WEAPONS ·
  3 POWER-UPS · CHAIN SCORING".
- Sound: WebAudio-synthesised SFX + a simple music loop, all generated in code (no
  audio files, no network) — audio.js.
- HUD (C1 checklist, always on the play screen): SCORE top-centre big; LIVES icons
  top-left corner; WAVE n OF 12 top-right; CORE integrity bar bottom-centre; CHAIN
  multiplier beside the score; weapon + Nova cooldown bottom-right.

**Module structure** (single-job files, declarations early and clearly named):
`game/index.html` · `game/src/main.js` (boot + loop) · `input.js` · `waves.js`
(formation data + escalation) · `foes.js` · `weapons.js` · `render.js` (canvas draw +
floaters) · `audio.js` · `ui.js` (HUD, banners, title/game-over screens).
Root: `main.ts` (starter pattern, self-authored), `vendor/makefun-game.ts` (kit copy),
`serve.ts`, LICENSE (MIT, proven text), README with kit badges, `.makefun/owner.json`.

**Screenshot staging plan** (4 shots, 1280×800, staged through the game's own state —
never painted on afterwards):
1. `1-cover.jpg` — Wave 10 boss fight: The Maw mid-telegraph (ring visible), 3 foe types
   labelled, floaters "+450", "GRAZE +25", "CHAIN ×6", "-8 CORE"; CORE 43%, LIVES 2,
   SCORE 18,450. Bright cream arena, frame full.
2. `2-title.jpg` — title screen: manifest footer, one-rule line, best score, controls.
3. `3-wave.jpg` — Wave 7 Pinwheel formation mid-wave, Lens power-up dropping with label,
   Lance piercing two foes, chain ×3.
4. `4-gameover.jpg` — GAME OVER: final score huge, 6-line stats table, manifest footer,
   "R — INSTANT RESTART".
QA: read every shot at 768×480 (judge size) before accepting; no overlapping labels;
floaters frozen on effect age via the game's own staging hooks (Survival method).

**Hour-by-hour feasibility** (deadline 3 Des 03:00 WIB; round 1 already conceded):
- 08:15–09:00 — this prep. (Round 1 cutoff passes; accepted, see §3.)
- 09:00–13:00 — build the game (engine, waves, foes, weapons, HUD, screens, audio).
- 13:00–14:00 — human-style playtest (keyboard + mouse, read the screen), fix bugs.
- 14:00–14:30 — stage + QA the 4 screenshots at judge size.
- 14:30–15:00 — package rehearsal end-to-end (repo, badges, About, owner.json, bundle
  with full session lineage, kit check 0 failed, grader sim on the exact commit) →
  package READY by the round-2 cutoff (15:00). Submit only on the user's word.
- 15:00–21:00 — buffer: blind panel vs the starter (house game #2) as calibration;
  ONE improvement iteration only if it beats the packaged version locally; resubmit
  before 21:00 (round 3) only if clearly better.
- 21:00–03:00 — final watch; keep ≥1 submit slot frozen except a proven-better swap;
  confirm the counting entry + grade before the deadline.

**Honest go/no-go**: GO. ~19 h is enough for a complete original canvas arcade game
(4–6 h build at our demonstrated pace) plus a rehearsed package by 15:00. The real risks
are not time: (1) the top-200 dev cut in a ±4,000-entry field is decided by a dev rate we
cannot preview — the entry must be strong on first grade; (2) kiencx will likely enter
tonight with the grammar in §4 — we build to that bar from the first frame; (3) prizes
are thin (#1 = $20) — this is as much a field-position/reputation play as a money play.
No fee, quota untouched (10/day available), nothing spent by this prep.
