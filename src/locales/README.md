# Translating the Trailkeep web app

`en.json` is the source. Each translation is `<code>.json` in this folder with the same keys, for example `de.json`.
The app offers a language in its picker as soon as its file exists. A key missing from a translation shows in English,
so a partial file is fine.

Codes: en, bg, hr, cs, da, nl, et, fi, fr, de, el, hu, ga, it, lv, lt, mt, pl, pt, ro, sk, sl, es, sv, nb, is, uk, ru,
sr, mk, sq, bs, tr, ca, gl, eu, zh (Simplified Chinese), ja, ko. Use `nb` for Norwegian (Bokmål) and Cyrillic for
`sr` (the picker shows "Српски").

## Format

- Flat keys named `screen.thing` (`signIn.title`, `person.range.days7`). Translate the values only; never rename or
  drop a key.
- `{name}` is filled in by the app. Keep every placeholder exactly as written (same name, same braces); move it wherever
  your grammar needs it. Do not add new ones.
- A value that is an object is a plural. The app picks the form with the language's plural rules
  (`Intl.PluralRules`) using `{count}`. Write the forms your language uses: `zero`, `one`, `two`, `few`, `many`,
  `other`. `other` is required. Put `{count}` in every form, including `one` (in some languages `one` also covers 21,
  31 …). Example for Polish:

  ```json
  "groups.memberCount": { "one": "{count} osoba", "few": "{count} osoby", "many": "{count} osób", "other": "{count} osoby" }
  ```

- Numbers in placeholders are formatted for the language by the app (1,234 / 1 234 / 1.234), and so are dates and
  times. Don't write numbers or dates into the text.
- Valid JSON, UTF-8, no comments. Use typographic characters where your language does (… – « » „ “).

## Style

- Sentence case for everything: titles, buttons, labels ("Set up a phone", not "Set Up a Phone").
- Plain, friendly, short. Address the reader the way everyday consumer apps in your language do, and stay consistent.
- No emoji, no exclamation marks.
- Never translate "Trailkeep", "SOS" or "OwnTracks". App names in examples (Aegis, 2FAS, Google Authenticator,
  GrapheneOS, Pixel, iPhone) stay as they are.
- Keep the arrows and symbols in menu paths (⋮, ☰, →).

## Length

Buttons, tabs and labels sit in a phone-width layout (about 360 px). Keep these short, ideally no longer than the
English plus a third:

- `common.*` buttons (Back, Cancel, Close, Done, Keep, Remove, Delete, Copied …)
- `person.range.*` and `person.layer.*`: three segments side by side on one line
- `people.invite`, `people.title`, `groups.all`, `groups.leave`, `groups.stay`, `groups.notNow`
- `tour.skip`, `tour.next`, `admin.adminTag`, `admin.reset`, `admin.add`
- `time.*`, `status.*`: one line under a person's name, next to a battery level

Sentences (hints, confirmations, the tour, `phone.*`) can be as long as they need to be.

## Notes on ambiguous keys

- `people.title` "People": heading of the list of people sharing their location with you; also the back button from a
  person to that list, and the admin panel's list of accounts.
- `groups.*`: a group is a circle of people who see each other's location (family, friends). Not a chat group.
- `groups.all` "All groups": the group switcher showing everyone from all your groups.
- `groups.new` "New group…": a menu item that opens a form; keep the ellipsis.
- `groups.leaveGroup` "Leave {group}" is a menu item; `groups.leave` "Leave" is the confirm button; `groups.stay`
  cancels leaving.
- `common.keep` "Keep": the cancel button of a remove/delete confirmation (keep the phone, person or group). Not "save".
- `common.remove` removes a phone or a group member (reversible); `common.delete` deletes an account or group for good.
- `common.copied`: shown on the copy button after copying (a link or key).
- `status.*`: what a person is doing right now. `status.at` "At {place}": {place} is the name of a saved place (Home,
  Work). `status.stopped`: not moving, at no known place. `status.lastSeen` "Last seen {ago}": {ago} is one of the
  `time.*` texts ("4 min ago", or "Now").
- `time.now` "Now": a relative time, used on its own and inside `status.lastSeen` and `phones.used`.
- `time.minutesAgo`/`hoursAgo`/`daysAgo`: short relative times; abbreviations are fine and preferred.
- `person.speed` and `status.driving`/`status.cycling`: km/h is the unit; use your language's usual abbreviation.
- `person.lastUpdate`: when the person's phone last sent a location.
- `person.today` "Today": the day picker on its own. `person.todayInRange` "today": the end of a date range such as
  "3 Dec – today", so lowercase where your language needs it. `person.dateRange` "{from} – {to}" joins two dates.
- `person.previousDay`/`nextDay` (one day) and `person.earlier`/`later` (7 or 30 days): screen-reader labels of the
  arrow buttons.
- `person.range.day` "Day": a segment meaning "one day" next to "7 days" and "30 days".
- `person.layer.*`: how the person's history is drawn on the map: `trail` a line, `heat` a heatmap, `points` every
  recorded position as a dot.
- `person.summary.*`: one sentence under those controls. `{days}` is always 7 or 30; `{count}` is the number of
  recorded points (or stops). "Drawn in magenta" refers to the trail colour on the map.
- `map.stopTooltip` "Here {from}–{to}": tooltip on a stop on the map; {from}/{to} are times of day.
- `map.showPerson` "Show {name}": screen-reader label of a bubble at the map edge pointing to someone off screen.
- `invite.*`: a one-time invite link and QR code. `invite.body` plural by the number of days the invite stays valid.
- `phone.*`: setting up the phone app with a QR code. The bold parts are the names of buttons and menus in the
  Trailkeep phone app: `phone.step2.menu` ("Scan QR code"), `phone.step2.allow` ("Allow and import"), "Import" in
  `phone.step2`, and the settings path in `phone.cameraHint.path` (Preferences → Remote Control → Allow external
  configuration, also named in `phone.trouble.*`). Use the same words as the phone app in your language; when the phone
  app has no translation yet, keep the English names. `phone.trouble.disabled.title` quotes an error message of the
  phone app.
- `phone.trouble.*`: `{title}` is the bold lead-in (the `.title` key) followed by the explanation.
- `phones.meta` "{used} · added {date}": the line under a phone's name, e.g. "Used 3 h ago · added 4 Dec 2026".
- `join.phoneLabel` "Phone": the default name given to a new user's first phone; it is saved and shown later in their
  list of phones.
- `join.invited`: {name} is the person who sent the invite, {group} the group name (shown in bold).
- `join.ready` is followed by an error sentence from the server (English).
- `account.namePhonePlaceholder` "Pixel, iPhone…": example phone names in the input.
- `groups.namePlaceholder` "Family, Climbing…": example group names; use typical ones for your language.
- `twoStep.*`: two-factor sign-in with an authenticator app (TOTP). `twoStep.codeLabel` is the 6-digit code from that app.
- `signIn.newPassword` etc.: the admin set a temporary password, the person chooses their own.
- `admin.*`: the admin panel, where an admin manages accounts and groups. `admin.reset` confirms resetting two-step
  sign-in. `admin.twoStepReset` "Two-step sign-in reset" is a status after it worked (reset = past participle).
  `admin.noGroups` "None": an account that is in no group. `admin.never`: never seen.
- `tour.*`: a first-visit tour of the map page. `tour.count` "{current} of {total}" is the step counter.

## Known limitation: server messages

The server answers errors with English sentences (wrong password, invite expired, username taken, two-step sign-in
prompts …), and the app shows them as they are. They are not in this file and stay English until the server
translates them. The same goes for the `noscript` note in `index.html` and the OpenStreetMap attribution on the map.
