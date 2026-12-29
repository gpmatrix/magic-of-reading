# Magic of Reading Games

A single-page reading-games web app for the Magic of Reading (MOR 1) dyslexia program. The page, word lists and shared code live in `index.html`; the games are in `games.js` + `games.css` on top of `stage.js`. No build step.

## Run it

Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

It needs internet for two things: Google Fonts (Fredoka, Lexend) and three.js r128 from cdnjs (used only by the 3D quest map; the app falls back to a flat SVG map if it fails to load or WebGL is missing).

## What is in the app

- **Home screen**: logo, then Games, Quest for the Magic of Reading, Website, Certifications.
- **Games hub**: Quest map panel at the top (four lands and the castle, hero on the current land; tap a land to open its games), 8 core games, then the "New potential games" section grouped as Phonics & decoding, Spelling, Reading fluency, Keeping kids coming back. A "Focus set" toggle shows only six chosen games.
- **27 games** in `games.js`, each `RUN.<id>(box, score)`, made with `def(id, G => …)`; it renders into `box` and returns a cleanup function. Ids: match, build, swat, bingo, boom, connect, color, hunt, balloons, ships, living, trail, arch, blend, family, syllable, vowel, missing, scramble, spell, rhyme, sentence, story, speed, ladder, mahjong, quest. (The Word Garden game was removed; `prog.words` is still recorded but no longer shown.)
- **Sound Mahjong** (`mahjong`): tiles match when the letter and the kind of sound match (`key` = letter + short/long/soft), so o in octopus and o in boat do not. The table is `MJ` in `games.js`; every sound comes from the recording (long vowels = the letter's name, soft c and g = s and j), so only add spellings whose sound is recorded. `deal()` always makes a board that can be finished. Pictures only it uses are in `MJ_PICS`. The harder level (`mor_mj` = "2" on this device, the Harder/Easier button) gives the two tiles of a pair different words; `MJ_MORE` holds its extra words, and consonants with only one word are left out of it.
- **Quest for the Magic of Reading**: journey map through four lands to the castle with three heroes (Kyle the Wizard, Rocky the Dragon, Murphy the Unicorn). `journey3D()` is the three.js version; `journeyArt()` and the `.jmap` markup are the flat fallback.
- **Kyle the Word Wizard**: help bubble (`HELP` text per game) and a guided tour (`TOUR` steps).

## Where things are in index.html

- Design tokens: the first `:root` block. A second "V2 design layer" block further down overrides much of the earlier CSS; edit there first.
- Word data: `WORDS` (Dolch lists by level), `SENTENCES`, `CVC`, `FAMILIES`, `SYLL`, `RHYMES`, `STORIES`, `LADDERS`, `TRAIL_WORDS`, `SYL_WORDS`.
- Game registry: `GAMES` (core 8) and `NEW_GAMES`; `ALL` is both. Icons are in `ICONS`, keyed by game id.
- Flash card scenes: `LIVE.<word>` objects with a canvas `draw(k, t, W, H)` function.
- The big picture on each hub tile is `GAME_ART.<id>` (end of `games.js`); the small one in the game's title sign is still `ICONS`.
- V3 layer: `BUDDY` (Kyle reacts in the corner on every right or wrong `.msg`, answer streak banner at 3, 5, 10, streak dots in the game header, +1 pops) and `PICS`/`picSVG()`/`picImg()` for drawn pictures.
- Shared helpers: `speak()` (browser text-to-speech), `finish()` (results screen, stars, garden and quest recording), `FX` (sparkles, confetti, sound effects), `showScreen()`, `home()`, `open(id)`.

## The games' look: pages of a pop-up book

- `stage.js` holds `HERO_ART` (Kyle, Rocky, Murphy, scout Kyle) and `STAGE`: the paper world behind each game (`enter(id)` builds `#world`; its scene comes from the game's quest land, with extra scenes for swat, ships, balloons and quest), the trail at the bottom where the hero walks to the castle (`G.prog(done, total)`), the results book (`bookHTML`), and the motion helpers (`mv, shake, hop, pop, fly, burst`), which do nothing under reduced motion.
- Every game gets a `G` object: `G.wait` and `G.every` instead of `setTimeout`/`setInterval` (they stop when the child leaves), `G.msg(text, "good"|"bad")` (this is what sets off sounds, sparkles and Kyle), `G.end(stars, text)`.
- Dark mode turns the world to night (`#world` variables in `games.css`, both dark rules); the toys stay white card with navy ink. Vowels are always blue. Never put decoration on top of a letter.
- Classes in the games start with `g-` or a short game prefix. Each game should fit without scrolling at 820×760, 1024×768 and 390×844 (Word Ships' battle scrolls slightly on phones); boards with small squares use `short()` to skip long words.

## Accounts and cloud saving (Supabase)

- Optional. Turned on by filling `SUPABASE_URL` and `SUPABASE_KEY` (the publishable/anon key, safe in the page) near the end of `index.html`. Empty = guest mode only, exactly as before.
- Schema and row level security: `supabase/schema.sql`. One table, `kids`: a parent or teacher (Supabase auth user) owns children; each child has `name`, `avatar`, `stars`, `prog`, `place`.
- `CLOUD` module: sign in / create account / reset password screen (`#account`), "Who's playing?" screen (`#kids`), header chip `#whoChip`. Every save writes localStorage first, then sends to Supabase after 1.2s (and when the tab is hidden or comes back online). `mor_kid` = chosen child, `mor_dirty` = unsynced changes, `mor_guest` = this device's guest progress kept aside while signed in.

## Roles, dashboards, messages, admin portal

- Database: `supabase/roles.sql` (run after `schema.sql`; safe to re-run). Adds `profiles` (role parent/tutor/admin, `tutor_code`), `kids.tutor_id`, `plays` (one row per finished game), `logins` (time zone + device kind only, no IP or GPS), `messages` (read on next sign-in), `app_settings`. Everyone signs up as a parent; admins change roles in the portal. The first admin is made by the `make_admin('...')` line at the end, run once by hand in the SQL Editor (never commit a real email into it).
- Parents connect a child to a tutor by typing the tutor's code (`link_tutor` RPC). Only the RPCs `link_tutor`, `unlink_tutor` and `admin_assign_tutor` can change `kids.tutor_id` (trigger `kids_guard`).
- Client: `portal.js` + `portal.css` (loaded by index.html), rendering into `<section id="dash">` via `showScreen("dash")`. `PORTAL.open("parent"|"tutor"|"admin")`, `PORTAL.inbox()`, `PORTAL.loadSettings()` (applies website_url, announcement, default_level, focus_games, stars_to_mark → `window.MARK_AT`, inactive_days).
- `CLOUD.afterSignIn()` loads the profile, logs a login (at most every 30 min per device), shows unread messages, and sends tutors/admins to their dashboard. `finish()` calls `CLOUD.logPlay()`, queued in `mor_playq` and retried when back online.
- Invites: `supabase/invites.sql` (run after roles.sql). Admins create invite links (People & roles → Invites) for any role; tutors create "Invite a family" links. `?invite=CODE` is stored as `mor_invite` and the sign-up screen opens; after every sign-in `redeem_invite` uses that code or an unused invite sent to the same email (roles only go up). A tutor's family invite stores `mor_linkcode`, and each child the parent adds is connected to that tutor. Links are shared by copy or a `mailto:` draft; the app sends no email itself.
- `stage.js`, `games.js`, `games.css`, `portal.js`, `portal.css`, `charts.js`, `assess.js`, `reader.js`, `chat.js`, `live.js`, `livelink.js`, `live.css`, `report.js`, `report.css` and `pro.css` are loaded with `?v=N` (currently 16; `student.html` also loads the last two). Bump N in index.html whenever any of them changes, or browsers keep the old copy for up to 10 minutes.

## Organizations, assessments, scheduling, home reader, charts

- Database: `supabase/orgs.sql` (run after roles.sql and invites.sql; safe to re-run; re-run it if roles.sql or invites.sql is ever re-run, because it redefines their functions and policies). Adds `orgs` (one `is_default` org that new sign-ups join), `org_id` on profiles/kids/logins/messages/invites (set by triggers, not the client), `profiles.is_super`, `kids.grade`, and the tables `assessments`, `tutor_info`, `lessons`, `reading_tasks`, `readings`, plus a private Storage bucket `readings` (path `<kid id>/<file>`). `is_admin()` now means super or any admin; scoping to one org is done with `admin_of(org)`. The super admin is made by the `make_super('...')` line at the end (placeholder email; never commit a real one). App settings are super-only once orgs exist.
- Trigger `kids_guard` (security definer) lets `tutor_id`/`org_id` change only inside RPCs that set `mor.trusted`: `link_tutor`, `unlink_tutor`, `admin_assign_tutor`, `admin_set_role`, `super_move_person`, `redeem_invite`, `schedule_lesson`, `set_grade`. Other RPCs: `review_assessment`, `sign_reading`, `review_reading`.
- portal.js loads these when present (`cache.v2`); without orgs.sql, the new tabs say to run it and everything else works as before. The super admin gets an Organizations tab and an org picker (`orgFilter`). Admin tabs: Assessments, Scheduling; tutor tabs: Assessments, Home readings, My schedule. Parents see assessments, lessons and home readings (with sign-off) on each child's card.
- `assess.js` (`ASSESS`): the test is `DEFS["std-1"]` (standard screener: letter names, sounds, sound skills, Dolch sight words, decoding, one-minute read-aloud → WCPM, understanding). To use the MOR assessment, add a new DEFS entry with the same section types and set `ASSESS.current`; old results keep their `version`. Initial assessments need admin approval; quarterly ones are due when the last one was in an earlier calendar quarter.
- Scheduling: tutors set weekly hours (`tutor_info.availability`, one `{d,s,e}` range per day, minutes) and blocked times (`tutor_info.blocks`: `{id, d}` every week or `{id, date}` one day, with optional `s`,`e`; none = all day), need levels, max students and lesson length. Students can have several weekly lessons (the demo has two). The calendar (`calendarPanel()` in portal.js: week and day views) is on the tutor's My schedule tab and the admin Scheduling tab; admins and the super admin pick any tutor, tap an open time to book (`schedule_lesson` refuses tutor clashes, student clashes and weekly blocks; one-day blocks only mark that day's lesson as off), tap a lesson to end it, or block time. `rankTutors()` scores need match 40, open times fitting the family's preferred times 30, free places 20, lighter load 10.
- Demo data: `supabase/demo_data.sql` (after orgs.sql; re-runnable) makes 5 tutors and 50 students in each DCU organization, all as `@demo.mor.invalid` accounts with no password; `supabase/demo_remove.sql` deletes them. orgs.sql adds the five DCU organizations (DCU AF, SJ, SV, LH, WX).
- `reader.js` (`READER`): four original stories, one per quest land, unlocked when the land's 12 stones are filled or assigned by a tutor. Uses the browser's SpeechRecognition to follow along (hint after 6s stuck, sound-out only for CVC words, move on after 14s), records with MediaRecorder, uploads to Storage, inserts `readings`, then asks a parent to sign off. Without speech recognition a grown-up taps tricky words; guests practise without uploading. `prog.readers` remembers stars per story.
- `charts.js` (`CHARTS`): every element with `data-metric` opens a chart (`CHARTS.view(key, ctx)`) with a "How it's going" summary and "What this means". Per-child context comes from the nearest `data-mkid`. Metric keys are in `CHARTS.M`.
- Admin "Device preview" tab: the app in an iframe (`index.html?preview=1&place=...`) inside an iPhone/Android/iPad frame, with rotate and a start screen or game. `?preview=1` swaps `localStorage` for in-memory storage before anything else runs (script right after `<title>`), so the preview is a signed-out guest and never touches the real device data.
- The admin login map is an SVG in quest style: the US split into four time-zone bands coloured like the quest lands, pins placed by IANA time zone (`TZ` table in portal.js); other zones are listed as "Faraway lands".

## Saved state (localStorage, per device)

- `mor_stars`: best stars per game
- `mor_prog`: `{plays, words, badges, hero, jseen, lands}` for garden, daily quest, and quest map
- `mor_focus`, `mor_mute`, `mor_toured`: toggles
- `mor_place`: `{s, g, lv, t}` = last screen, open game, word list, time. On load the app returns there and Kyle says welcome back. Saved in `showScreen()`, `home()`, `open()` and on word-list change. A game restarts from its first round.

## Known open items

- The Website button points at `https://www.dyslexiacenterofutah.org`, which was a guess. Confirm the real URL.
- Rhyme Time and Syllable Balloons use drawn SVG pictures from `PICS` (viewBox 0 0 100 100, keyed by word). Emoji remain in `RHYMES`/`SYL_WORDS` only as a fallback for a word without art; add new art to `PICS` when adding words.
- Letter sounds are recorded: `audio/alphabet.m4a` holds each letter A–Z as name then sound. `LETTER_AUDIO` (after `SOUND` in index.html) has the start/end times for every clip and plays them with Web Audio; `sayLetter(L)` plays a letter's sound, `sayName(L)` its name, `sayNameThenSound(L)` both; all fall back to text-to-speech until the file loads. If the recording is replaced, re-measure the times. Words and sentences still use the device's text-to-speech.
- The file's outer `<html>/<head>` wrapper and the small reset at the very top were added by the Claude artifact host. They are safe to keep or tidy.
- `reference/` holds the source images the design was based on (logo, alphabet arc, soft-g gym card).

## Scheduled assessments and the Ask chat

- Database: `supabase/assess_plans.sql` (after orgs.sql; safe to re-run). Table `assess_plans` (kid, kind, `due_on`, optional `start_min`, `tutor_id`, note, `done_at`); the student's tutor or an org admin can add/change/remove; families can read. Trigger `assess_plan_done` marks the open plan done when an assessment of that kind is saved. Without the table the portal hides scheduling (`plansOn()`).
- portal.js: `planModal(kidId)`, `planLine()`, `nextDue(kidId)` (first day of the quarter after the last assessment). Plans show on the Assessments tab (Scheduled column, "Coming due, not scheduled" within 45 days), the student detail, the parent card and the tutor's calendar (`.tcplan`).
- `chat.js` (`ASKBOT`): the admin "Ask" tab. Built in, no AI: `route()` reads the question (days, times, ranges, length, organizations, tutor and student names, need levels, date ranges) and picks an answer in `A` (openings, dueNotPlanned, due, planned, waiting, noAssess, noLessons, oneLesson, kidInfo, tutorDay, tutorFree, lessonsAt, load, teaches, needList, inactive, status, progress, count, readSign, readReview, noTutor, studentsOf). Follow-ups ("what about Wednesday?") reuse the last scheduling question. It gets data and actions from `askCtx()` in portal.js. To add AI later, replace or extend `answer()`.

## The DCU initial assessment (two windows)

- Initial assessments use `live.js` (`LIVEASSESS.start` / `.review`); quarterly ones still use the standard screener in `assess.js`. (`LIVE` is taken by the flash card scenes.) `DEFS["dcu-1"]` in assess.js only names its totals.
- The test's words are DCU's copyrighted material and are NOT in this public repo. They live in the `assess_content` table (staff read only), loaded by `private/dcu_assessment_setup.sql`. `private/` is git-ignored: `private/build.ts` holds the content and builds that file from `supabase/live_assess.sql` + the content (`deno run -A private/build.ts`). Never commit `private/` or the source PDF.
- `supabase/live_assess.sql`: `assess_content`, `assess_sessions` (one per live assessment: `state` jsonb with marks, notes, error tags, forms, clips; `code` = student link), private bucket `assess-audio` (`<session id>/<item>-<time>`). `can_assess(kid)` = the student's tutor or an org admin; families never see the details, and their card only says the assessment was done (DCU gives no written report).
- `student.html#c=CODE`: the student's window, no sign-in and no test content; it shows only what the assessor sends over a Supabase Realtime broadcast channel. `&here=1` = same computer (no camera). The assessor must let a remote student in.
- `livelink.js`: the channel, the WebRTC call (assessor always offers; add a TURN relay to `ICE` if networks block calls), and `screenHTML()`, used by both the student page and the assessor's "sees" panel so they always match.
- Sound only is recorded, one clip per item, only after the parent-consent box is ticked. Remote: the student's audio from the call. Same room: the assessor's microphone. Review shows a "Delete all recordings" button and the 3-month date from the DCU form.
- Charts and the Ask chat compare only results of the same test `version`.
- Handwriting later: writing items have `screen:"write"` and spelling rows send `{v:"task",kind:"write"}`; put a drawing canvas in `screenHTML` for that view and send strokes back over the link.

## Calendar filter, trainings, in progress, MOR Level

- Calendar (`calendarPanel()`): `cal.show` filters it (all, initial, quarterly, training, sessions); `shownDay()` is the filtered day, `dayInfo()` the full one (use it for clashes and totals). Admins start on "All tutors" (`cal.tutor==="all"`, `allDays()`), a list that also shows planned assessments with no tutor. On one tutor's calendar a plan with no tutor sits with the student's own tutor (`planTid`).
- Staff trainings are `tutor_info.blocks` entries with `type:"training"` (older ones: a note containing "training"). Admins add one for many tutors with "Add staff training".
- "In progress" = an open `assess_sessions` row newer than the last assessment (`inProgress(kidId)`), staff only. Closing a live assessment where nothing was entered deletes its session.
- Assessments can be marked complete with parts left out ("Mark complete" in live.js, "Mark complete now" in assess.js); `scores.incomplete` lists `[part, what is left]`, the overall score is labelled partial and is kept out of the trend chart.
- MOR Level (1 to 5) replaced school grade in the portal: `supabase/mor_level.sql` adds `kids.mor_level` and `set_mor_level` (tutor or org admin only); `morOf(k)`, `morSel(k)` in portal.js; each assessment keeps the level in `scores.mor`. School grade is still asked for inside the assessments because the typical scores and the DCU form use it.

## Admin portal styles

- The admin portal header has two menus (`lookHTML()` in portal.js): Style (Playful = the original, Professional) and Colors (Match device, Light, Dark). Saved per device in `mor_pstyle` and `mor_ptheme`. `PORTAL.look(true)` sets `data-pstyle` and `data-theme` on `<html>` while the admin portal shows; `showScreen()` and other dashboards call `look(false)`, so the games, families and tutors keep the normal look.
- Professional lives entirely in `pro.css` under `:root[data-pstyle="pro"]` (its own light and dark tokens at the top; status tints `--ok --wa --ba --in --vi --or --te`, each with a `-t` text colour). When you add a component to portal.css with its own colours, add its Professional version there. `.onlyplay` / `.onlypro` show wording in one style only; `.mdeco` marks map decoration hidden in Professional.
- Any dark rule must work for both `prefers-color-scheme` and `:root[data-theme="dark"]`.

## Assessment reports (staff only)

- Database: `supabase/reports.sql` (after orgs.sql and live_assess.sql; safe to re-run). `assess_reports`: one row per assessment, made by the trigger `assess_report_make`; `data` = results part by part (DCU assessment), `comments` and `recommendations` = staff notes. RLS uses `can_assess`, so families can't read it even through the API. Never put staff-only text in `assessments`: families can read those rows (quarterly strengths, goals and notes are meant for them).
- `report.js` (`REPORT.open`, `REPORT.history`) and `report.css`: the full-page report with a picker for earlier ones, print/PDF styles and staff notes. Opened from the student detail and the Assessments tab (`data-report`), and by itself after an assessment is finished. The written summary is worked out from the scores each time, not stored.
- Progress charts compare only results of the same test `version`, up to the date of the report being read; partial assessments leave a gap in the overall line. `LIVEASSESS.detailFor()` rebuilds the part-by-part results from the session while it exists.
- `supabase/demo_reports.sql` (after demo_data.sql and reports.sql; run again after any re-run of demo_data.sql): five made-up reports for each `@demo.mor.invalid` student. Demo reports are marked with `data.demo` and say so on the page.
