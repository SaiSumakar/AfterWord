# AfterWord — Frontend Plan

> Goal: **capture a thought in seconds, find it again in seconds.** Calm, clean, minimal, polished.
> Status: draft for review. No code until the UX below is agreed.

---

## 1. Where we are

**Backend is done** (domain → services → SQLite repos → Zustand stores → hooks):

| Area | Ready | Gaps that affect UI |
|---|---|---|
| Books | create / read / update / delete, status, pages, cover | Duplicate-ISBN check is commented out. No publisher / year fields. No ISBN lookup (Google Books / Open Library). |
| Notes | CRUD, images, tags, reference text, page no. | **Photo-only notes are rejected** (service needs title, content or quote) — MVP says photo-only is allowed. Reorder not built (fine, sort by date). |
| Tags | CRUD with color | — |
| Search | FTS over books + notes, highlighted snippets `[[hit]]` | No "books only / notes only" scope, no tag or date filter. |
| Settings | types + keys + repo | No settings service in the container yet. |

**Frontend today:** 3 tabs (Home, Library, Notes) with a floating text-only tab bar, placeholder screens, empty route files (`books/[id]`, `notes/create`, …), a color/spacing/type theme.

Fix these backend gaps **before** the screen that needs them (listed per phase below).

---

## 2. Design direction

- **Feel:** a quiet paper notebook. Warm off-white (`#FAF9F6`), sage accent (`#667C68`), soft dark mode. Already in `src/theme/colors.ts`.
- **Type:** Manrope everywhere (already in `src/theme/typography.ts`). Hierarchy comes from weight and size.
- **Rules:** lots of whitespace, few borders, cards on `surface`, max 2 accent uses per screen, covers are the only "color" in the app.
- **Motion:** small and fast (≤200 ms). Press scale on cards, sheet slide-up, haptic tick on save / status change.
- **Icons:** Lucide (`lucide-react-native`).
- **Sheets:** own component on React Native `Modal` (`src/components/Sheet.tsx`).

---

## 3. Navigation

```
Tabs (floating bar):   Home    Library    Notes    Search      ⚙ Settings = icon on Home header (icons only)
Stack (no tab bar):    Book Details · Add/Edit Book · Scan ISBN · Note Editor · Tags
```

- Opening a book from anywhere → **same Book Details**. Opening a note from anywhere → **same Note screen**.
- Tab bar hidden inside focused screens (editor, scanner, details).
- Tabs keep scroll + search state when switching.

---

## 4. Screens

### Home — "what am I reading, add a thought"
```
┌──────────────────────────────┐
│ Good evening               ⚙ │
│                              │
│ ┌──────────────────────────┐ │
│ │ [cover]  The Stranger    │ │  ← most recently active "Reading" book, big
│ │          Camus           │ │
│ │          ▓▓▓▓▓░░ p.84/123│ │  ← tap progress to update page
│ │ [ + Add a thought ]      │ │  ← primary action of the whole app
│ └──────────────────────────┘ │
│ Also reading                 │
│  ▢ Book B   p.40   [+]       │  ← compact rows, each with quick add
│ Recent notes                 │
│  "quote snippet…"  · Book A  │
│ Recently added  ▢ ▢ ▢ →      │
└──────────────────────────────┘
```
States: **(1) empty** → "Add your first book" (Scan / Enter manually). **(2) reading** → above. **(3) only want-to-read** → "Your next read? 5 books waiting" + covers, tap to start. **(4) all finished, none waiting** → "You've finished N books 🎉 Add the next one".

### Library — "my shelf"
- Search bar (books only) + status chips: All · Reading · Want to read · Finished.
- Grid (covers, 3 cols) / list toggle (saved in settings). Sort menu.
- FAB `+` → Add book sheet: **Scan ISBN** · **Enter manually**.

### Book Details — "everything about one book"
```
[cover]  Title / Author
[ Reading ▾ ]   ▓▓▓░ p.84 / 320   ✎ ⋯
──────────────
🔍 search in this book   [tag chips]
┌─────┐ ┌─────┐
│note │ │note │    ← masonry, ALL notes, newest first,
│     │ └─────┘       lazy-load as list grows
└─────┘ ┌─────┐
        │note │
                    (+)  ← fixed bottom-right: new note for this book
```
- Status is a tap → pick (one tap, haptic). Progress tap → number pad sheet.
- `⋯` → Edit · Delete (confirm: "This deletes the book and its N notes.").

### Note card (used everywhere)
Quote in muted text with left bar → body (first ~6 lines, faded) → first photo thumb → tags + `p.84 · 2d ago`. Book title shown only outside Book Details.

### Note Editor — the most important screen
Opens **with keyboard up and cursor in the body**. Nothing else is required.
```
✕   The Stranger ▾              Save
─────────────────────────────────
Write your thought…            ← body, autofocus, grows
─────────────────────────────────
 ❝ Quote   📷 Photo   # Tags   p. Page     ← toolbar above keyboard
```
- Quote / page / tags / photos appear only when the user taps their button (progressive, no empty form).
- Book chip at top: preselected by context (rule table below), tap to change.
- Auto-save draft on close; "Discard?" only if there is unsaved content.
- Same screen in **view mode** for an existing note: read nicely; tap text to edit; `⋯` → Delete.
- Body is plain text for MVP (stored as `<p>` HTML to fit the schema). Rich formatting later.

| Opened from | Book selected |
|---|---|
| Home (hero / row `+`) | that book |
| Book Details `(+)` | that book |
| Library / Notes `(+)` | last-used book, chip pulses to show it can change |

### Notes — "all my thoughts"
- Search (notes only) + filter row: tag chips · book · Newest/Oldest.
- Masonry of all notes, newest first. Text + filters combine.
- Empty: "Your thoughts will live here. Open a book and add one."

### Add / Edit Book
- **Scan** (camera, full screen, line guide) → lookup → **review form prefilled** → Save.
  No match / no barcode → manual form with cover photo button.
- Form: Cover · Title* · Authors · Status · Total pages · ISBN (collapsed "More details").
- Duplicate ISBN → "Already in your library — Open it".

### Search (tab)
Single field, results grouped **Books** then **Notes**, hits highlighted from `[[ ]]` snippets.

### Settings
Theme · Reading font / size · Manage tags (list, rename, color, delete) · About.

---

## 5. Components to build once

`Screen` (safe area + bg) · `Text` variants from `textStyles` · `Button` · `IconButton` · `Fab` · `SearchBar` · `Chip`/`TagChip` · `BookCover` (with initials fallback) · `ProgressBar` · `NoteCard` · `MasonryList` · `BottomSheet` · `EmptyState` · `ConfirmDialog` · `Toast`.

---

## 6. Build order

| Phase | What | Backend fix needed first |
|---|---|---|
| 0 | Load Manrope, add Lucide + bottom sheet, base components, tab bar polish, theme hook | — |
| 1 | Add book (manual) → Library → Book Details | — |
| 2 | Note Editor + NoteCard + masonry in Book Details | Allow photo-only notes |
| 3 | Home (4 states) + quick add | — |
| 4 | Notes tab + tag filter, global search | Search scope + tag/date filter |
| 5 | ISBN scan + lookup, duplicate check | ISBN lookup service, re-enable duplicate check |
| 6 | Settings, tags screen, empty states, haptics, polish pass | Settings service |

Each phase ends with: works on Android + iOS, dark mode checked, `npx expo lint` + `npx tsc --noEmit` clean.

---

## 7. Decisions

| Topic | Decision |
|---|---|
| Font | Manrope |
| Icons | Lucide |
| Bottom sheets | Own `Modal` sheet (`@gorhom/bottom-sheet` dropped: keyboard handling failed) |
| Note body | Plain text for MVP |
| Settings entry | Icon on Home header |
| Publisher / year | Not in MVP |

---

## 8. Wiring plan (remaining)

Already wired: books, notes, photos, tags, search and theme/text-size settings all go screen → store → service → SQLite.

| Step | What | Change | Done when |
|---|---|---|---|
| 1 | **Verify on device** | Fix only what fails | Checklist below passes, data survives a restart |
| 2 | Photo-only notes | `NoteService.validateNoteContent` also counts images | A note with just a photo saves; an empty one is still rejected |
| 3 | Cover files | Move cover save/cleanup from the screens into `BookService` | No orphan files after replacing a cover or deleting a book |
| 4 | Duplicate ISBN | Re-enable `ensureISBNAvailable` | Clear "already exists" error, not a generic failure |
| 5 | ISBN lookup | New service: Google Books, then Open Library | Scan prefills title, authors, pages, cover; manual entry still works offline |
| 6 | Remember grid/list and sort | Use the existing settings keys | Choices survive a restart |
| 7 | Backup, restore, Markdown export | New, plan separately | Restore on a clean install brings everything back |

Not needed now: note reordering, search filters in SQL (screens filter in memory).

**Step 1 checklist:** add / edit / delete a book · change status and page · add / edit / delete a note · add and remove photos · add, rename, delete a tag · search · restart the app.

---

## 9. Sheet motion and UX

**Keep** the `Modal` + `KeyboardAvoidingView` layout (keyboard behaviour works). Change only the motion, all in `src/components/Sheet.tsx`.

**Why it feels wrong now:** the backdrop and panel fade out together (the panel never slides down), dragging does not follow the finger, and auto-focus sheets move twice.

| Moment | Behaviour |
|---|---|
| Open | Backdrop fades in while the panel slides up, 250 ms, ease-out |
| Close (tap outside, back, row, Save) | Reverse, 200 ms. Modal unmounts only after it finishes |
| Drag handle / title | Panel follows the finger, backdrop dims with it. Past 1/3 height or a quick flick closes, else springs back |
| Open while typing | Keyboard closes, then the sheet opens |
| Tap a field in a sheet | Sheet stays open and rides above the keyboard; screen behind stays still |
| Close while typing | Keyboard and sheet go down together |
| Auto-focus sheets (page, new tag) | Keyboard starts with the slide, so it reads as one motion |
| Row leading elsewhere (picker, new screen, confirm) | Sheet finishes closing first, then the action runs |

**How:** one Reanimated value drives backdrop and panel; Gesture Handler pan for the drag (installed already, no new packages).
