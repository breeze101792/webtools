# Time Zones — product and functional specification

Status: ready for design and implementation.
App: `/apps/timezone`, name **Time Zones**, slug `timezone`.
Related: `docs/requirements/overview.md`, `docs/guides/new-app.md`,
`docs/ui/tokens.md`, `docs/contracts/api.md`, `docs/README.md`.

This document defines what the app does and how it behaves. It does not choose
visual styling, component internals, or module structure beyond the behavior the
implementer must preserve.

---

## 1. Goal and jobs-to-be-done

Give one person a fast, correct answer to two questions on one screen:

1. **What time is it in each of my cities right now?**
2. **If I meet at a chosen moment, what local time is that in each city, and who
   is inside working hours?**

The user schedules meetings across several cities, often across the date line,
and does not want a calendar. The app is a reference and a planning surface, not
a scheduling system.

Jobs, in order:

1. **Compare now.** Keep a short list of cities and see their current local time,
   date, UTC offset, and offset relative to a reference city.
2. **Pick a moment.** Choose a date and wall-clock time in the reference city and
   read the corresponding local date, time, weekday, and working-hours state in
   every other city.
3. **Spot overlap.** Scan a 24-hour timeline across all cities to see which hours
   are workable everywhere.
4. **Keep the list.** Persist the cities and the 12/24-hour preference across
   reloads and machines through the portal's settings export.

Success: a user with four cities on three continents can decide on a meeting
time in under a minute, and every time shown is correct across DST, half-hour
offsets, and date-line changes.

---

## 2. Scope and non-goals

### In scope

- One page at `/apps/timezone`, rendered inside the existing `app_base.html`
  shell.
- A persisted, ordered list of 0–5 IANA time zones. The first is the reference.
- Current local time, date, UTC offset, and relative offset per city.
- A meeting planner: date and wall-clock time in the reference city, with the
  corresponding local date, time, weekday, and working-hours state per city.
- A "Now" reset.
- A 24-column shared timeline for the selected reference day, with working,
  off-hours, night, and weekend classification, and the selected meeting hour
  marked.
- Add city, remove city, set as reference.
- A persisted 12/24-hour display preference.
- One per-app settings endpoint pair, server-side validation, and server-side
  normalization of stored data.
- Full keyboard operation, live regions, and 44 px targets.
- Empty, loading, load-error, save-error, and warning states.

### Non-goals (explicit)

- No calendar integration, no reading or writing any calendar.
- No invites, attendees, RSVP, notifications, or reminders.
- No recurring meetings.
- No persistence of the selected meeting date or time; it resets to "now" on
  reload.
- No accounts beyond the existing portal login; no sharing, no teams, no per-user
  lists.
- No external time API, no geolocation, no weather.
- No free-text time-zone entry; zones come only from the native grouped select.
- No meeting duration, no multiple candidate slots, no "best time" search.
- No custom city labels, no reorder other than "Set as reference".
- No click-to-select on timeline cells.
- No URL-encoded or shareable state.

### Constraints

- All time math runs in the browser with `Intl` and `Date`. The server never
  computes a time.
- The allowed zone set is `zoneinfo.available_timezones()` on the server, using
  the host's tzdata. No new Python or JavaScript dependency.
- The clock source is the browser's system clock. The app does not detect or
  correct a wrong system clock.
- Times tick every second while the tab is visible and stop while it is hidden.
- The portal CSP applies: no inline script or style.
- 320 px width must not produce horizontal page scrolling.

---

## 3. Functional flows

Every flow starts after the portal shell has rendered. The page body begins in
the loading state and issues one `GET /apps/timezone/api/settings`.

### 3.1 First visit

1. `GET` returns `{"cities": [], "format": "24h", "warnings": []}`.
2. The client detects the browser zone:
   `Intl.DateTimeFormat().resolvedOptions().timeZone`.
3. It validates the zone by constructing `Intl.DateTimeFormat("en-US",
   {timeZone: zone})`. If this throws, or the value is missing, the candidate is
   `UTC` and the page records the detection failure.
4. It derives the initial format from
   `Intl.DateTimeFormat().resolvedOptions()`:
   `hourCycle` `h11` or `h12` → `12h`; `h23` or `h24` → `24h`; otherwise
   `hour12 === false` → `24h`; otherwise `24h`.
5. It sends one `PUT` with `{"cities": [zone], "format": fmt}`.
6. On success it renders the list and shows the first-visit hint:
   **Your time zone is the reference. Add another city to compare.**
7. On failure it still renders the detected city in memory (so the page is
   usable), shows
   **Could not save your time zone. It will not be remembered.**,
   and the next successful mutation persists the full list.
8. If browser-zone detection failed, the reference is `UTC` and the page shows
   **Could not detect your time zone. UTC is the reference — add your city
   below.**

An empty stored `cities` list means "not set up". A reload with zero saved cities
repeats this flow. This is the only zero-city path that seeds automatically; see
§6.

### 3.2 Add a city

1. The add select (`Add a city…`) is enabled when `cities.length < 5` and the
   settings are loaded.
2. Options already in the list are `disabled`. Zones are grouped with
   `<optgroup>`: a **Common cities** group first, then one group per IANA area;
   no free-text entry.
3. On `change`:
   - build `next = [...cities, zone]`, appended last;
   - disable the add select and every row control, set the chip to `Saving…`;
   - send one `PUT` with `{"cities": next}`;
   - on success, adopt the response list, re-render, reset the select to the
     placeholder, focus the new row, set the chip to `Saved.`;
   - on failure, leave the list unchanged, set the chip to the list save-error
     copy, keep the select enabled, and restore focus to the select.
4. At 5 cities the select is disabled and the limit note is visible.

### 3.3 Remove a city

1. **Remove** is present on every row.
2. Pressing it builds `next` without that zone. If the removed zone is the
   reference, the zone now first in `next` becomes the reference.
3. One `PUT` with `{"cities": next}`.
4. On success: re-render the list and the timeline; focus moves to the next row's
   **Remove**, else the previous row's **Remove**, else the add select. If no
   city remains, render the empty state and focus **Use my time zone**.
5. On failure: leave the list unchanged, chip error, focus returns to the same
   row's **Remove**.
6. Removing the last city is allowed and produces the empty state (§6.1).
7. Removing a city never changes the pinned meeting instant, except when the
   list becomes empty (the meeting is then cleared).

### 3.4 Set as reference

1. Every non-reference row has **Set as reference**.
2. Pressing it builds `next = [zone, ...others in current order]`.
3. One `PUT` with `{"cities": next}`.
4. On success: re-render; the first row is the new reference. The pinned meeting
   instant does **not** change: the date and time inputs and every label are
   re-derived from the new reference zone for the same instant. Focus the moved
   row.
5. On failure: leave the list unchanged, chip error, focus returns to the same
   row's **Set as reference**.

### 3.5 Change the meeting time or day

1. The meeting is defined by the date input and the time input, both read in the
   reference zone's wall clock.
2. On every input event, if both fields are valid:
   - resolve the wall time to an instant with the rules in §5.2;
   - store the instant in memory;
   - re-render every city's meeting line, the timeline's selected column, the
     working-hours count, and the gap/fold notice.
3. No request is sent. The meeting selection is not persisted.
4. If either field is empty, show **Choose a date and time to compare.**, clear
   the meeting lines and the selected column, and do not update the instant.
5. Editing is clamped to the control's own validity: date is a calendar date,
   time is `HH:MM` at one-minute steps (`step="60"`).

### 3.6 Scan the timeline

1. The timeline has one column per hourly instant of the selected reference day,
   starting at the reference city's local 00:00, 24 columns total (§5.4).
2. Rows are the cities in list order; the reference is the first row.
3. Each cell shows the city's local hour for that instant, in the selected
   format, with minutes when the local minute is not `:00`.
4. Each cell is classified working, off hours, or night, and carries a weekend
   marker when that city's local weekday is Saturday or Sunday (§5.5).
5. A cell shows a `+1` or `-1` day marker when the city's local date differs from
   the reference city's local date at that instant.
6. The column containing the pinned meeting instant is marked; its header carries
   `aria-current="time"`.
7. On narrow screens the table scrolls horizontally inside its own container; the
   page itself never scrolls horizontally.

### 3.7 Toggle 12/24-hour

1. The **24-hour time** checkbox is in the summary strip. Checked = 24h.
2. On change, re-render every time the app draws as text (now clocks, meeting
   lines, summary, timeline cells and headers) immediately.
3. Send one `PUT` with `{"format": "24h"}` or `{"format": "12h"}`.
4. On success, adopt the response format and set the chip to `Saved.`
5. On failure, revert the checkbox and every rendered time to the previous format,
   set the chip to the format save-error copy, and keep focus on the checkbox.
6. The native `<input type="time">` face is rendered by the browser in the
   user's locale; the app does not and cannot restyle it. The toggle governs
   every time the app renders itself. This difference is accepted.

### 3.8 Reload persistence

1. On reload, the page renders the loading state.
2. `GET` returns the saved cities and format.
3. With one or more cities, the page renders the saved order and format. The
   meeting defaults to the current instant floored to the minute, not to the last
   session's selection.
4. With zero cities, the first-visit flow runs again.
5. Warnings from the server are shown in the city-list warning region and are not
   persisted until the next successful save.

### 3.9 Clock tick

1. While the page is visible, a 1000 ms timer re-renders the now clocks, the
   summary clock, the reference date, the offsets, and the city count. It does
   not re-render meeting lines or the timeline.
2. On `visibilitychange` to hidden, the timer is cleared. On visible, the page
   renders once immediately and restarts the timer.
3. Every tick recomputes from `Date.now()`; nothing is incremented. Midnight and
   DST crossings therefore update correctly.
4. The meeting instant is absolute and never changes on a tick.

---

## 4. Screen content and behaviour, in reading order

```
┌ app_base bar ─────────────────────────────────────────────────────────┐
│ ←  Time Zones                                  [Ctrl K]  [user ▾]     │
├ main.timezone ────────────────────────────────────────────────────────┤
│ SUMMARY  Reference: New York · 09:12:44 · Mon 9 Mar 2026 · UTC-04:00  │
│          2 cities                                    [x] 24-hour time │
│                                                                        │
│ CITIES  Add a city [ … ▾ ]                            ● Saved.         │
│ ┌ ul ─────────────────────────────────────────────────────────────────┐│
│ │ New York   Now 09:12:44 Mon 9 Mar 2026 UTC-04:00 Reference         ││
│ │            At meeting 09:12 Mon 9 Mar 2026  Working hours          ││
│ │            [Remove]                                                 ││
│ │ London     Now 13:12:44 Mon 9 Mar 2026 UTC+00:00 Same as reference ││
│ │            At meeting 13:12 Mon 9 Mar 2026  Working hours          ││
│ │            [Set as reference] [Remove]                             ││
│ └────────────────────────────────────────────────────────────────────┘│
│                                                                        │
│ MEETING TIME                                                           │
│ Date in New York [ 2026-03-09 ]  Time in New York [ 09:12 ] [Now]      │
│ Meeting: Mon 9 Mar 2026, 09:12 in New York.                            │
│ Working hours in 2 of 2 cities.                                        │
│                                                                        │
│ TIMELINE                                                               │
│ ┌ scrollable table ──────────────────────────────────────────────────┐ │
│ │        │ 00 │ 01 │ 02 │ … │ 23 │                                  │ │
│ │ New York│ 00 │ 01 │ 03 │ … │ 23 │                                  │ │
│ │ London  │ 05 │ 06 │ 07 │ … │ 04 │                                  │ │
│ └────────────────────────────────────────────────────────────────────┘ │
│                                                                        │
│ LEGEND  [ ] Working hours — 09:00–17:59, Monday–Friday                 │
│         [ ] Off hours   [ ] Night — 22:00–06:59   [ ] Weekend          │
│         [ ] Selected meeting hour                                      │
└────────────────────────────────────────────────────────────────────────┘
```

### 4.1 Header and summary strip

- The `h1` is **Time Zones**, supplied by `app_base.html`.
- One summary strip, `aria-label="Summary"`, holding:
  - reference line: **Reference: {city}**;
  - now clock for the reference, ticking every second;
  - the reference weekday, day, short month, and year;
  - the reference UTC offset (`UTC+HH:MM` / `UTC-HH:MM`);
  - the city count: `{n} cities`, `1 city`, or `0 cities`;
  - the **24-hour time** checkbox at the end of the strip.
- The strip is a status summary, not a live region. It is not focusable except
  for the checkbox.
- With zero cities the clock, date, and offset are omitted; only `0 cities`
  remains.

### 4.2 City list

- Section heading `h2` **Cities**.
- Section header also holds the add select and the save chip.
- The add select:
  - visible label **Add a city**;
  - placeholder option `Add a city…` (value `""`, disabled, selected);
  - a **Common cities** `<optgroup>` first, holding a curated shortlist of major
    cities, in a fixed order;
  - `<optgroup>` per IANA area after it, sorted alphabetically, with `Other` last
    for IDs without a `/` (for example `UTC`);
  - a common city also stays in its area group;
  - each option's visible text is the part after the first `/` with underscores
    replaced by spaces (`America/New_York` → `New York`), and its value is the
    exact IANA ID;
  - options already in the list are `disabled`;
  - the select is `disabled` until settings load and at the 5-city limit.
- Limit note, shown at 5 cities: **You can compare up to 5 cities.**
- Hint, shown when there is exactly one city:
  **Add another city to compare times.**
- The list is a `<ul>`; each `<li>` is one city and has `tabindex="-1"` so it
  can receive programmatic focus.
- Each row, left to right in reading order:
  1. **City label.** `New York` (derived from the IANA ID) and the full ID muted
     below it (`America/New_York`).
  2. **Now block.** Label `Now`; local time `HH:MM:SS` (or `h:MM:SS AM`); local
     weekday, day, short month, year; UTC offset; relative offset to the
     reference. The reference row shows `Reference` instead of a relative offset.
  3. **Meeting block.** Label `At meeting`; the local weekday, day, short month,
     year, and time at the pinned instant; a working-hours badge; a day-difference
     label when the local date differs from the reference's local date at that
     instant.
  4. **Controls.** **Set as reference** (absent on the reference row) and
     **Remove**.
- Relative offsets: `Same as reference`, `+3h`, `-2h 30m`, `+30m`, `-45m`. Hours
  and minutes are the difference between the city's offset and the reference's
  offset at the current instant.
- UTC offsets: two-digit hours and minutes, sign always present, for example
  `UTC+05:45` and `UTC-04:00`.
- Day-difference labels: `+1 day`, `-1 day`, `+2 days`, `-2 days`. Nothing when
  the dates match.
- A zone the browser cannot format renders the row with
  **Not available in this browser** in place of both time blocks, keeps
  **Remove**, and is excluded from the working-hours count.

### 4.3 Meeting controls

- Section heading `h2` **Meeting time**.
- Date input, label **Date in {Reference city}**, `type="date"`.
- Time input, label **Time in {Reference city}**, `type="time"`, `step="60"`.
- **Now** button: sets the meeting instant to `Date.now()` floored to the
  minute, updates both inputs to the reference wall time, and re-renders. It is
  a one-shot; the meeting does not follow the clock afterwards.
- Summary, visible and in a polite live region (debounced, §8.4):
  `Meeting: {weekday} {d} {month} {yyyy}, {time} in {city}.`
- Working count, visible:
  `Working hours in {k} of {n} cities.`,
  `Working hours in {k} of {n} city.` when `n === 1`,
  or `No cities are in working hours.` when `k === 0`.
  `n` excludes cities not available in the browser; when that count is non-zero,
  append `{m} city is not available in this browser.` or
  `{m} cities are not available in this browser.`
- Gap notice, shown only when the resolver had to move the time:
  `{time} does not exist in {city} on {date} because the clock changes. Using
  {resolved time}.`
- Fold notice, shown only when the wall time occurs twice:
  `{time} occurs twice in {city} on {date} because the clock changes. Using the
  first occurrence.`
- Empty-field state: **Choose a date and time to compare.** with the meeting
  lines and selected column cleared.
- With zero cities every control in this section is disabled.

### 4.4 Timeline

- Section heading `h2` **Timeline**.
- A wrapper with `role="region"`, `tabindex="0"`, and
  `aria-label="Timeline for {date}"`; it owns horizontal overflow.
- Inside, a `<table>` with a `<caption>`:
  `Local hours on {weekday} {d} {month} {yyyy}, starting at 00:00 in {city}.`
  The caption may be visually hidden.
- Header row: a corner cell, then one `<th scope="col">` per column showing the
  reference city's local hour for that instant in the compact form (§5.6).
  The selected column's header carries a visible marker and
  `aria-current="time"`.
- Body: one `<tr>` per city; the first cell is `<th scope="row">` with the city
  label. The cells follow in column order.
- Each `<td>` shows the city's local hour in the compact form, plus a `+1`/`-1`
  day marker when the city's date differs from the reference's at that instant,
  plus a visually hidden classification phrase (§8.5).
- No cell is interactive and no cell is a tab stop.
- DST notice above or below the table when the reference day is not 24 hours
  long: `This day is {n} hours long in {city} because of a clock change. The
  timeline shows the 24 hours from 00:00.`
- With one city, the table still renders; a helper reads
  **Add another city to see overlap.**

### 4.5 Legend

- `h2` **Legend**, followed by a list of five items, each with a visible marker
  and text; never color alone:
  1. **Working hours — 09:00–17:59, Monday–Friday**
  2. **Off hours**
  3. **Night — 22:00–06:59**
  4. **Weekend**
  5. **Selected meeting hour**

### 4.6 Save chip

- One chip in the Cities section header, `role="status" aria-live="polite"`.
- States: empty (idle), `Saving…`, `Saved.`, list save error, format save error.
- The chip keeps `role="status" aria-live="polite"` in every state,
  including errors, and uses the danger tone for errors. Focus returns to the
  failing control so its state is heard in context.
- The chip is the only save surface. The app does not also write to the shell's
  global status line.

### 4.7 Warning region

- One region under the city list header, `role="status"`.
- Shows server normalization warnings and browser-zone detection failures.
- It is dismissed when the user next saves successfully or when the underlying
  condition is gone.
- It never blocks the page.

### 4.8 Loading, empty, and error states

- **Loading.** The body below the summary strip is replaced by a skeleton with a
  visually hidden `Loading your cities…`; the summary shows placeholders; the add
  select, meeting controls, timeline, and legend are not rendered. `aria-busy`
  is set on the content region.
- **Load error.** One `role="alert"` block:
  **Could not load your cities.**
  **The portal did not return your saved time zones.**
  One **Retry** button. No city list, meeting controls, or timeline. Retry
  issues one new `GET`.
- **Empty (zero cities).**
  **No cities yet**
  **Add a city to compare time zones. The first city is the reference.**
  Plus the add select and a **Use my time zone** button that runs the first-visit
  seeding flow.
- **Save error.** The previous list or format is still shown; the failing control
  is re-enabled and focused; the chip carries the error copy.

---

## 5. Time-zone rules

The following are normative. All values are computed in the browser from
`Intl.DateTimeFormat` and `Date`; nothing is precomputed on the server.

### 5.1 Instant, wall clock, and offset

- An **instant** is a millisecond timestamp. Every city is rendered at the same
  instant.
- A **wall clock** is the tuple a zone shows for an instant: year, month, day,
  hour, minute, second, weekday.
- `wallClock(zone, instant)` is obtained from
  `Intl.DateTimeFormat("en-US", {timeZone: zone, hourCycle: "h23", year:
  "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute:
  "2-digit", second: "2-digit"}).formatToParts(...)`. The weekday comes from the
  zone-local date, never from the browser's local date.
- `offsetMinutes(zone, instant)` is
  `(Date.UTC(y, mo - 1, d, h, mi, s) - instantFlooredToSecond) / 60000`, where
  the parts are the wall clock. It is always a whole number of minutes and can
  be negative.
- UTC offset copy is `UTC+HH:MM` or `UTC-HH:MM`, two-digit fields, ASCII sign.
- Relative offset copy is the difference between the city's offset and the
  reference city's offset at the same instant, in minutes:
  `Same as reference` for zero; `+3h`; `-2h 30m`; `+30m`; `-45m`.
  Hours come first, then minutes only when non-zero.

### 5.2 Reference wall time → instant (DST gap and fold policy)

Given a reference zone `Z`, a calendar date, and a wall time `T`:

1. Let `naive = Date.UTC(y, mo - 1, d, h, mi)`.
2. Sample `Z`'s offset at `naive - 36h`, `naive`, and `naive + 36h`, and
   collect the distinct values.
3. For each offset `o`, form the candidate instant `naive - o * 60000` and keep
   it only if `wallClock(Z, candidate)` equals the requested date and wall time.
4. **Exactly one candidate:** use it.
5. **Two candidates (fold, the wall time occurs twice):** use the earlier
   instant, that is the first occurrence. Show the fold notice.
6. **No candidate (gap, the wall time does not exist):** use the instant
   `naive - offsetBefore * 60000`, where `offsetBefore` is `Z`'s offset 24 hours
   before `naive`. This displays a wall time shifted forward by the size of the
   gap. Show the gap notice with the resolved time.
7. The date and time inputs keep the user's typed values; the meeting lines, the
   summary, and the selected column use the resolved instant.

Required results (used as test vectors):

| Zone | Input wall time | Result |
| --- | --- | --- |
| `America/New_York` | 2026-03-08 02:30 | resolves to 03:30 EDT (07:30Z); gap notice |
| `America/New_York` | 2026-11-01 01:30 | resolves to the first 01:30, 05:30Z (EDT); fold notice |
| `Australia/Lord_Howe` | 2026-10-04 02:15 | resolves to 02:45 +11:00 (2026-10-03T15:45Z); gap notice |
| `Asia/Kathmandu` | any date, 10:00 | unique; offset `UTC+05:45` |

A wall time that is unique must resolve to the instant whose wall clock in `Z`
is exactly the requested time. The implementation may use any algorithm that
produces these results.

### 5.3 "Now"

`Now` and the page's initial meeting use `Date.now()` floored to the minute
directly. They do **not** go through the resolver, so a "now" that falls in a
fold keeps the actual current instant.

### 5.4 Timeline construction

- `selectedDate` is the meeting date input's value, read in the reference
  zone. Changing the meeting date moves the whole timeline.
- `start = resolve(referenceZone, selectedDate, 00:00)`, using §5.2.
- Column `i` (`0 ≤ i ≤ 23`) is the instant `start + i × 3,600,000`.
- Column heads show the **reference** city's wall clock at that instant.
- A cell shows the **cell city's** wall clock at that instant.
- Columns step by absolute hours, not by local labels. On a 23-hour day a local
  hour is skipped; on a 25-hour day a local hour repeats. The DST notice explains
  the day length. The timeline always shows exactly 24 columns starting at 00:00
  in the reference city, even when that covers one hour of the next local day or
  omits the reference day's last hour.
- The selected column index is
  `Math.floor((meetingInstant - start) / 3,600,000)`. It is marked only when
  `0 ≤ index ≤ 23`. A meeting time with non-zero minutes marks the containing
  hour; the exact time is stated in the summary.
- Day difference per cell compares the city's local date key `YYYY-MM-DD` with the
  reference's local date key at the same instant.

### 5.5 Classification

All bounds are half-open on the local wall clock and use the local weekday.

- **Working:** local time `09:00 ≤ t < 18:00` and local weekday Monday–Friday.
  A weekend cell is never working.
- **Night:** local time `t ≥ 22:00` or `t < 07:00`.
- **Off hours:** everything else.
- **Weekend marker:** local weekday Saturday or Sunday. It is a modifier added to
  whatever the time-of-day class is, so Saturday 10:00 is off hours + weekend and
  Saturday 23:00 is night + weekend.
- The meeting-line badge is binary and reuses these classes:
  `Working hours`, `Outside working hours`,
  `Outside working hours (night)`, `Outside working hours (weekend)`.
  A weekend night uses `Outside working hours (weekend)`.
- Named product constants, defined once in the app's client module:
  `WORK_START_HOUR = 9`, `WORK_END_HOUR = 18`, `NIGHT_START_HOUR = 22`,
  `NIGHT_END_HOUR = 7`, `MAX_CITIES = 5`, `HOURS_PER_DAY = 24`,
  `TICK_MS = 1000`. Do not inline these numbers.

### 5.6 Time formatting

| Context | 24-hour | 12-hour |
| --- | --- | --- |
| Now clock | `09:12:44` | `9:12:44 AM` |
| Meeting summary / line | `09:12` | `9:12 AM` |
| Timeline cell, minutes `00` | `09` | `9a` / `9p` / `12a` / `12p` |
| Timeline cell, minutes non-zero | `09:30` | `9:30a` |
| UTC offset | `UTC+05:45` | `UTC+05:45` |

- 12-hour uses no leading zero, uppercase `AM`/`PM` in full times, lowercase
  `a`/`p` in compact cells.
- Midnight is `12:00 AM` / `12a`; noon is `12:00 PM` / `12p`.
- Names are fixed lookup tables, not `toLocaleString`: weekdays
  `Sun Mon Tue Wed Thu Fri Sat`, months
  `Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec`. Dates read
  `{weekday} {d} {month} {yyyy}` with no leading zero on the day.
- Timeline cells show minutes whenever the local minute is not `00`. This is
  required for `:30` and `:45` zones.

### 5.7 Offset and day-difference examples

| Case | Expected |
| --- | --- |
| `Asia/Kathmandu` at 2026-03-09T14:00Z | offset `UTC+05:45`, local `19:45` |
| Reference `America/New_York`, 2026-03-09 20:00, `Pacific/Kiritimati` | local `2026-03-10 14:00`, `+1 day` |
| Reference `Pacific/Kiritimati`, 2026-03-10 00:30, `Pacific/Pago_Pago` | local `2026-03-08 23:30`, `-2 days` |
| `Pacific/Kiritimati` vs `Pacific/Pago_Pago` offset difference | `+25h` |

---

## 6. States and edge cases

### 6.1 Zero cities

- The empty state in §4.8 shows. The summary shows `0 cities`. Meeting controls
  are disabled and the pinned instant is cleared. The timeline and legend are
  hidden.
- **Use my time zone** runs §3.1 steps 2–7 and restores a one-city list.
- A reload with zero saved cities reseeds automatically.
- Removing the last city is the only way to reach this state after setup.

### 6.2 One city

- One row, marked `Reference`; its relative offset reads `Reference`.
- The timeline renders one row. The helper **Add another city to see overlap.**
  is visible.
- The meeting line is the reference city's own meeting time.
- The working count reads `Working hours in 1 of 1 city.` or
  `No cities are in working hours.`

### 6.3 Five-city limit

- At 5 cities the add select is `disabled` and described by the limit note.
- Remove and Set as reference stay enabled.
- A `PUT` with 6 cities is rejected by the server.

### 6.4 Duplicate zone

- The add select disables options already in the list, so a duplicate cannot be
  chosen.
- A stored duplicate is collapsed on read (first occurrence wins).
- A `PUT` containing a duplicate is rejected; the client never sends one.

### 6.5 Invalid stored zone

- The server drops entries that are not in `available_timezones()` and returns a
  warning. The page renders the remaining list and shows
  `Removed {zone}: this time zone is not available on the server.`
- The next successful save persists the cleaned list.
- The page does not rewrite storage on read.

### 6.6 Zone the browser cannot format

- The server's zone set can be newer than the browser's ICU data. The row stays
  in place with **Not available in this browser**, the timeline row shows `—`,
  and the meeting count excludes it and says so.
- Removing it is the recovery action.

### 6.7 Unknown browser zone on first visit

- Fall back to `UTC`, show
  **Could not detect your time zone. UTC is the reference — add your city
  below.**, and continue the seeding flow with `UTC`.

### 6.8 Save failure

- The confirmed list or format stays on screen. The chip shows the exact error
  copy. The control that initiated the change is re-enabled and focused.
- No automatic retry. The next user action sends a new request.
- A network failure uses the message from the shared transport
  (`Cannot reach the portal`).
- A 401 is handled by the shared transport: navigate to `/login`.

### 6.9 Tick across midnight or DST

- Every tick re-derives the clock and offsets from `Date.now()`, so the date,
  weekday, and offset follow a midnight or transition without a reload.
- The meeting instant is absolute and does not move. If the selected date was
  "today", it still stays on the selected date; it does not follow the clock.
- The reference day length and the DST notice change only when the selected date
  changes.

### 6.10 320 px width

- The page has no horizontal scroll; only the timeline's own region scrolls.
- Rows wrap; the city label, full IANA ID, and controls never clip.
- Every interactive target is at least 44 × 44 CSS px.
- The layout remains usable at 200 % text zoom.

### 6.11 Server has no time-zone data

- If `available_timezones()` is empty, the page still renders with the add select
  disabled and the note **Time zones are not available on this server.**
  Settings load normally; a stored list still renders if the browser can format
  it.

---

## 7. Copy deck

### 7.1 Page and summary

| Element | Copy |
| --- | --- |
| Document title | `Time Zones — {brand}` |
| `h1` | `Time Zones` |
| `main` accessible name | `Time Zones` |
| Summary accessible name | `Summary` |
| Reference line | `Reference: {city}` |
| City count | `{n} cities` / `1 city` / `0 cities` |
| Format checkbox label | `24-hour time` |
| Section headings (`h2`) | `Cities`, `Meeting time`, `Timeline`, `Legend` |

### 7.2 Cities

| Element | Copy |
| --- | --- |
| Add select label | `Add a city` |
| Add select placeholder | `Add a city…` |
| Add select group, common cities | `Common cities` |
| Add select group, no prefix | `Other` |
| Limit note | `You can compare up to 5 cities.` |
| One-city hint | `Add another city to compare times.` |
| First-visit hint | `Your time zone is the reference. Add another city to compare.` |
| Reference badge | `Reference` |
| Reference-relative offset | `Same as reference` |
| Set reference button | `Set as reference` |
| Set reference accessible name | `Set {city} as the reference` |
| Remove button | `Remove` |
| Remove accessible name | `Remove {city}` |
| Now block label | `Now` |
| Meeting block label | `At meeting` |
| Working badge | `Working hours` |
| Off-hours badge | `Outside working hours` |
| Night badge | `Outside working hours (night)` |
| Weekend badge | `Outside working hours (weekend)` |
| Day difference | `+1 day` / `-1 day` / `+{n} days` / `-{n} days` |
| Browser cannot format | `Not available in this browser` |
| Save chip, saving | `Saving…` |
| Save chip, saved | `Saved.` |
| List save error | `Could not save your cities. The previous list is still in place.` |
| Format save error | `Could not save the time format. The previous setting is still in place.` |
| Seed save error | `Could not save your time zone. It will not be remembered.` |

### 7.3 Warning region

| Condition | Copy |
| --- | --- |
| Unknown stored zone | `Removed {zone}: this time zone is not available on the server.` |
| More than 5 stored | `Only the first 5 cities are shown.` |
| Browser-zone detection failed | `Could not detect your time zone. UTC is the reference — add your city below.` |
| Server has no zone data | `Time zones are not available on this server.` |

### 7.4 Meeting

| Element | Copy |
| --- | --- |
| Date label | `Date in {Reference city}` |
| Time label | `Time in {Reference city}` |
| Reset button | `Now` |
| Summary | `Meeting: {weekday} {d} {month} {yyyy}, {time} in {city}.` |
| Working count, many | `Working hours in {k} of {n} cities.` |
| Working count, one city | `Working hours in {k} of {n} city.` |
| Working count, none | `No cities are in working hours.` |
| Unsupported suffix, one | `{m} city is not available in this browser.` |
| Unsupported suffix, many | `{m} cities are not available in this browser.` |
| Gap notice | `{time} does not exist in {city} on {date} because the clock changes. Using {resolved time}.` |
| Fold notice | `{time} occurs twice in {city} on {date} because the clock changes. Using the first occurrence.` |
| No date or time | `Choose a date and time to compare.` |

### 7.5 Timeline and legend

| Element | Copy |
| --- | --- |
| Caption | `Local hours on {weekday} {d} {month} {yyyy}, starting at 00:00 in {city}.` |
| Scroll region label | `Timeline for {date}` |
| One-city helper | `Add another city to see overlap.` |
| DST notice | `This day is {n} hours long in {city} because of a clock change. The timeline shows the 24 hours from 00:00.` |
| Legend 1 | `Working hours — 09:00–17:59, Monday–Friday` |
| Legend 2 | `Off hours` |
| Legend 3 | `Night — 22:00–06:59` |
| Legend 4 | `Weekend` |
| Legend 5 | `Selected meeting hour` |
| Cell classification, working | `working hours` |
| Cell classification, off | `off hours` |
| Cell classification, night | `night` |
| Cell classification, weekend | `weekend` |
| Cell, day ahead | `next day` |
| Cell, day behind | `previous day` |

### 7.6 Loading, empty, and error

| Element | Copy |
| --- | --- |
| Loading (visually hidden) | `Loading your cities…` |
| Load error heading | `Could not load your cities.` |
| Load error body | `The portal did not return your saved time zones.` |
| Retry | `Retry` |
| Empty heading | `No cities yet` |
| Empty body | `Add a city to compare time zones. The first city is the reference.` |
| Empty action | `Use my time zone` |

### 7.7 Copy rules

- Use the ASCII hyphen-minus `-` for negative offsets and day differences; use
  the em dash `—` only where shown above.
- Never abbreviate a zone ID; show the exact IANA string.
- The city-limit number in copy comes from `MAX_CITIES`, not a literal.
- The 24-hour times in copy come from §5.6.

---

## 8. Accessibility

### 8.1 Structure and landmarks

- One `main`, labelled **Time Zones**.
- Four `h2` sections: **Cities**, **Meeting time**, **Timeline**, **Legend**.
  No heading level is skipped.
- The city list is a real `<ul>`/`<li>` list. The timeline is a real `<table>`
  with a `<caption>`.
- The timeline's column headers are `<th scope="col">`; each city row header is
  `<th scope="row">`. The first cell of the header row is an empty `<th>` with
  `scope="col"` and a visually hidden label `City`.

### 8.2 Keyboard

- DOM order is the focus order: back link, palette, user menu, format checkbox,
  add select, each city's controls, date input, time input, **Now**, the timeline
  scroll region, then links inside the legend (none today).
- Every action is a native button, select, checkbox, or input. No drag, no
  custom widget, no keyboard shortcut is required.
- Buttons activate with `Enter` and `Space`. The select uses native type-ahead.
- The timeline scroll region is focusable so arrow keys scroll it; cells are not
  focusable.
- `Escape` closes the native select; no other Escape handling is added.

### 8.3 Focus after mutations

| Event | Focus target |
| --- | --- |
| City added | The new `<li>` (`tabindex="-1"`), scrolled into view |
| City removed | Next row's **Remove**, else previous row's **Remove**, else the add select |
| Last city removed | **Use my time zone** |
| Set as reference | The moved `<li>`, now first |
| Save failure | The control that started the change |
| Load retry success | The add select |
| Empty-state seeding | The add select |
| Format toggle failure | The **24-hour time** checkbox |

### 8.4 Live regions

- **Save chip:** `role="status" aria-live="polite"` in every state. It never
  announces the initial load or a success that the user did not cause. A failure
  is announced politely and the failing control receives focus.
- **Meeting summary:** the visible summary is not itself live; a separate
  visually hidden `role="status" aria-live="polite" aria-atomic="true"` announcer
  receives the same sentence **500 ms after the last input change**. This keeps a
  typed time from announcing on every keystroke.
- **Clock:** no live region. The ticking clock must never be announced
  periodically.
- **Load error:** `role="alert"`, announced once.
- **Warning region:** `role="status"`, polite.
- No element announces the same change twice.

### 8.5 Timeline cell semantics

- The visible cell text is the local time and any day marker.
- Each cell carries a visually hidden suffix with the classification, for
  example `, working hours` or `, off hours, weekend` or `, night, weekend`, and
  `, next day` / `, previous day` when the date differs.
- The city row header and the column header give the screen-reader user the
  city and the reference hour; the suffix gives the class. Classification is
  never conveyed by color alone.
- The selected column's header carries `aria-current="time"` and a visible
  non-color marker.

### 8.6 Target size and contrast

- Every interactive target is at least 44 × 44 CSS px: back link, palette, user
  menu, format checkbox (including its label), add select, **Remove**,
  **Set as reference**, date input, time input, **Now**, **Retry**,
  **Use my time zone**.
- Use only the existing tokens. Working, off, night, weekend, and selected must
  differ in more than hue: the legend supplies the text and each marker has a
  distinct shape or pattern.
- Focus is always visible with `outline: 2px solid var(--focus-ring);
  outline-offset: 2px`.
- No new motion. Reduced-motion behavior is unchanged.
- No inline `<script>` or `style=` attributes.

---

## 9. API impact and implementation constraints

### 9.1 No new dependencies, one endpoint pair

The app adds exactly two JSON routes under its own prefix:

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/apps/timezone/api/settings` | `login_required` | Read the normalized settings |
| `PUT` | `/apps/timezone/api/settings` | `login_required` | Save the city list and/or format |

Both return the portal envelope: `ok(...)` or `err(message, status)`. Any path
containing `/api/` never returns HTML. The page route is
`GET /apps/timezone` with `strict_slashes=False`.

The zone list is **not** an endpoint. The page route renders the grouped
`<optgroup>` options from `zoneinfo.available_timezones()` into the template.
Cache the sorted, grouped list per process. Python's `zoneinfo` is the only
addition, and it is standard library.

### 9.2 Storage

Per-app settings through `db.get_app_settings("timezone", DEFAULT_SETTINGS)` and
`db.update_app_settings("timezone", changes)`.

```json
{
  "cities": ["America/New_York", "Europe/London"],
  "format": "24h"
}
```

`DEFAULT_SETTINGS = {"cities": [], "format": "24h"}`.
`MAX_CITIES = 5` is an app-local constant in the blueprint; the client mirrors
it as `MAX_CITIES`.

### 9.3 GET response

```json
{
  "cities": ["America/New_York", "Europe/London"],
  "format": "24h",
  "warnings": [
    {"code": "invalid_zone", "zone": "Mars/Olympus"},
    {"code": "over_limit", "dropped": 3}
  ]
}
```

Read normalization, in order, without writing:

1. `cities` must be a list; otherwise treat it as `[]`.
2. Keep only non-empty strings after trimming.
3. Drop entries not exactly in `available_timezones()`; collect
   `{"code": "invalid_zone", "zone": id}`.
4. Collapse duplicates by the first occurrence; no warning.
5. Truncate to `MAX_CITIES`; if anything was dropped, add
   `{"code": "over_limit", "dropped": n}`.
6. `format` not in `{"12h", "24h"}` becomes `"24h"`; no warning.

### 9.4 PUT request and validation

Body must be a JSON object with at least one of `cities` and `format`. Unknown
keys are ignored. Any present key is validated; nothing is written unless the
whole body is valid. Response is the full canonical
`{"cities": [...], "format": "..."}`.

| Check | Status | Error copy |
| --- | --- | --- |
| Body is not a JSON object | 400 | `Request must be a JSON object` |
| No recognized key | 400 | `At least one of cities or format is required` |
| `cities` is not a list | 400 | `Cities must be a list of time zones` |
| An item is not a non-empty string | 400 | `Each city must be a time zone name` |
| An item is not in the allowed set | 400 | `Unknown time zone: {zone}` |
| More than `MAX_CITIES` items | 400 | `You can compare up to {MAX_CITIES} cities` |
| A duplicate item | 400 | `Each city must be different` |
| `format` is not `12h` or `24h` | 400 | `Format must be "12h" or "24h"` |
| Unauthenticated | 401 | The shared auth envelope |

Order of checks matters for tests: shape, then recognized keys, then `cities`
shape, then per-item type, then allowed set, then limit, then duplicates, then
`format`. Dedupe and truncation are read-time recoveries only; a bad write is
rejected, never silently repaired.

The server stores the list in the order received; index 0 is the reference by
convention, with no separate reference field.

### 9.5 Page route and template

- `GET /apps/timezone` renders `apps/timezone.html` extending `app_base.html`.
- The template supplies the grouped zone options and no inline script or style.
- The page module is `frontend/static/js/apps/timezone/index.js`; it imports
  `request` from `../../api.js`. It must not duplicate the shell.
- Suggested split (not a contract): `time.js` (pure time math),
  `state.js` (settings + mutations), `render.js` (DOM), `index.js` (wiring).
- Styles go in the `.timezone` section of `app.css`.
- The icon is `frontend/static/img/apps/timezone.svg`.
- Registry entry: package `backend/apps/timezone`, blueprint name `timezone`,
  slug `timezone`, name `Time Zones`, description
  `Compare time zones and pick a meeting time.`

### 9.6 Stable DOM hooks

These IDs are the test contract; the visual design may add classes around them:

`#tz-summary`, `#tz-reference`, `#tz-clock`, `#tz-today`, `#tz-offset`,
`#tz-count`, `#tz-format`, `#tz-cities`, `#tz-add`, `#tz-limit`, `#tz-save-state`,
`#tz-warning`, `#tz-date`, `#tz-time`, `#tz-now`, `#tz-meeting-summary`,
`#tz-meeting-announcer`, `#tz-notice`, `#tz-timeline-scroll`, `#tz-timeline`,
`#tz-legend`, `#tz-loading`, `#tz-load-error`, `#tz-empty`.

### 9.7 Constraints the implementer must not violate

- All wall-clock math goes through a UTC instant. Never build a target-zone time
  with `new Date(y, mo, d, h, mi)`; that uses the browser's zone.
- Never parse a formatted target-zone string as a `Date`.
- Do not format a time zone by shifting the browser's date and reading local
  getters; use `Intl` parts.
- Every stored zone is validated on the server, never trusted from the client.
- The city list is applied only after the server confirms it. The format toggle
  may apply optimistically and must revert on failure.
- No endpoint beyond the settings pair, no CDN, no external API, no bundler,
  no framework.
- Times are rendered with `textContent`, never `innerHTML`.

---

## 10. Acceptance criteria

1. `GET /apps/timezone` requires login: it redirects to `/login` when signed out
   and to `/setup` when the portal is unconfigured. Signed in, it returns 200
   HTML with exactly one `h1` reading `Time Zones`.
2. The page loads `/static/js/apps/timezone/index.js` and contains no inline
   `<script>`, no inline `style` tag, and no `style=""` attribute.
3. The registry lists the app on `/` with the name `Time Zones`, its description,
   and a working icon.
4. `GET /apps/timezone/api/settings` without a session returns a JSON 401
   envelope, not HTML.
5. On a fresh account the API returns
   `{"cities": [], "format": "24h", "warnings": []}`.
6. On first visit with empty settings the page seeds exactly one city from
   `Intl.DateTimeFormat().resolvedOptions().timeZone` and sends exactly one PUT
   containing that city and the derived format.
7. If the browser zone is missing or throws, the seed uses `UTC` and the
   detection warning is shown.
8. After a successful first-visit save the first-visit hint is visible, and
   adding a second city makes it disappear.
9. A reload renders the saved city order and format from the API.
10. The first city is marked `Reference`; every other row shows a relative offset
    and a **Set as reference** button.
11. Adding a city appends it to the end, sends exactly one PUT, and on success
    focuses the new row.
12. Options for cities already in the list are `disabled` in the add select, and
    the select has no free-text entry.
13. At 5 cities the add select is disabled and the limit note is visible; a PUT
    with 13 cities returns 400 and does not change storage.
14. Removing a city sends exactly one PUT; on success focus moves to the next
    row's **Remove**, else the previous row's, else the add select.
15. Removing the reference promotes the next city to the front.
16. **Set as reference** moves the chosen city to index 0, preserves the other
    cities' relative order, and sends exactly one PUT.
17. A city-list save failure leaves the previous list on screen, shows the list
    save-error copy, re-enables the control, and focuses it.
18. A format save failure reverts the checkbox and every rendered time and shows
    the format save-error copy.
19. The **24-hour time** checkbox changes every time the app renders as text:
    `09:12:44` versus `9:12:44 AM`, timeline `09` versus `9a`, and summary
    `09:12` versus `9:12 AM`.
20. The now clock updates every second while the tab is visible and stops while
    `document.visibilityState` is `hidden`; becoming visible renders immediately.
21. The meeting defaults to the current instant floored to the minute; **Now**
    restores that state; the meeting instant does not move on later ticks.
22. For reference `America/New_York` at 2026-03-08 02:30 the resolved meeting
    time is 03:30 EDT, and the gap notice is shown.
23. For reference `America/New_York` at 2026-11-01 01:30 the resolved instant is
    the first occurrence (05:30Z), and the fold notice is shown.
24. For reference `Australia/Lord_Howe` at 2026-10-04 02:15 the resolved meeting
    time is 02:45, and the gap notice is shown.
25. A half-hour zone is rendered correctly: with the meeting instant
    `2026-03-09T14:00Z`, `Asia/Kathmandu` shows `19:45` and offset
    `UTC+05:45`.
26. Day differences are correct: reference `America/New_York` at 2026-03-09
    20:00 shows `Pacific/Kiritimati` as `2026-03-10 14:00` with `+1 day`;
    reference `Pacific/Kiritimati` at 2026-03-10 00:30 shows
    `Pacific/Pago_Pago` as `2026-03-08 23:30` with `-2 days`.
27. The timeline has exactly 24 columns starting at the reference city's local
    00:00 for the selected date, one row per city in list order, a
    `<th scope="col">` per column, and a `<th scope="row">` per city.
28. The reference day that is not 24 hours long shows the DST notice with the
    correct length.
29. The timeline marks the column containing the meeting instant and sets
    `aria-current="time"` on that column header; an instant outside the 24
    columns is not marked.
30. Classification boundaries on a weekday in a DST-free zone: 08:59 off,
    09:00 working, 17:59 working, 18:00 off, 21:59 off, 22:00 night, 06:59 night,
    07:00 off; any Saturday or Sunday cell is never working and carries the
    weekend marker.
31. The meeting summary reads
    `Meeting: Mon 9 Mar 2026, 09:12 in New York.` and the count reads
    `Working hours in 2 of 2 cities.`; zero working cities reads
    `No cities are in working hours.`
32. The meeting summary announcer updates 500 ms after the last input change and
    never on the one-second tick.
33. Removing all cities shows the empty state, disables the meeting controls,
    hides the timeline, and focuses **Use my time zone**; that button restores one
    city.
34. A settings load failure renders only the load-error block with **Retry** and
    no partial list; Retry issues exactly one new GET.
35. A stored unknown zone is dropped on read with an `invalid_zone` warning; the
    page shows the warning copy and the remaining cities still render.
36. A stored list over 5 is truncated on read with an `over_limit` warning.
37. A PUT rejects a non-object body, an empty body, a non-list `cities`, a
    non-string item, an unknown zone, more than 5 cities, a duplicate, and a
    format other than `12h`/`24h`, each with the exact copy in §9.4 and no storage
    change.
38. A valid PUT returns the full canonical settings and persists them across a
    service restart.
39. The page has no horizontal scroll at 320 px; the timeline region scrolls
    horizontally; every interactive target is at least 44 × 44 px.
40. Keyboard-only operation completes add, remove, set reference, meeting edit,
    Now, format toggle, and Retry, with the focus targets in §8.3.

---

## 11. Out of scope

- Calendar integration of any kind.
- Invites, attendees, RSVP, reminders, and notifications.
- Recurring meetings and meeting duration.
- Persisting or sharing the selected meeting date and time.
- Multiple candidate slots, best-overlap search, and "suggest a time".
- Clicking a timeline cell to set the meeting.
- Any input of a time-zone offset or free-text city; zones are IANA IDs only.
- Custom labels, flags, countries, geolocation, and local weather.
- Reordering cities other than **Set as reference**.
- Time-zone database updates. The app uses the host's tzdata and the browser's
  ICU data; it does not download or ship a zone database.
- Server-side time computation or server time correction.
- Per-user lists, sharing, teams, and accounts beyond the portal login.
- URL-encoded state or a shareable plan link.
- A mobile-first redesign. The page is responsive but desk-first.
