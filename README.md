# AfterWord: A Reading Companion

> **AfterWord** · Tagline: **Some thoughts stay.**

A local-first reading journal for people who read physical books.
Capture meaningful thoughts, connect them to their books and pages, and
rediscover them later.

> **Project status:** MVP in development\
> **Platform:** iOS and Android\
> **Product boundary:** This is a companion to physical reading---not an
> e-reader, social network, or book-rating platform.

## 1. Project Overview

Reading Companion helps readers preserve and retrieve the ideas,
reflections, quotations, and observations that emerge while reading
physical books.

-   Add and manage a personal book library.
-   Record notes with optional page references, text references, and
    images.
-   Organize notes with tags and retrieve them across the library.
-   Track reading status and progress.
-   Work offline without requiring an account or backend.

The application name and tagline have not yet been finalized.

## 2. Product Vision & Principles

**Problem:** Thoughts captured in margins, loose notes, or memory become
fragmented and difficult to revisit. The app provides a lightweight,
searchable home for those thoughts without changing how people read.

**Intended users:** People who primarily read physical books and want to
preserve, organize, and revisit what they learn or think about.

Guiding principles:

-   **Physical-book-first:** Support physical reading; do not attempt to
    replace it.
-   **Meaning over volume:** Make it easy to capture worthwhile
    thoughts, not every page.
-   **Preserve context:** Keep notes connected to their source book and
    optional page/reference.
-   **Rediscoverability:** Make notes findable across books through
    search and tags.
-   **Low friction:** Keep capture and retrieval simple.
-   **Personal ownership:** Keep the library and notes local and under
    the reader's control.
-   **Calm, focused experience:** Prioritize readable content and avoid
    unnecessary features or visual clutter.

## 3. MVP Scope & Features

### In scope

  -----------------------------------------------------------------------
  Area                                MVP capability
  ----------------------------------- -----------------------------------
  Book management                     Add books manually and through
                                      ISBN/barcode lookup; edit and
                                      remove books; store book metadata
                                      and cover

  Library                             Browse the collection and access
                                      individual book details

  Reading progress                    Set reading status and update
                                      current page/progress

  Book details                        View book information, progress,
                                      and notes belonging to that book

  Notes                               Create, view, edit, and delete
                                      notes; associate each note with a
                                      book

  Note context                        Optional page number and
                                      reference/quotation text

  Note images                         Attach and view images associated
                                      with a note

  Tags                                Create and reuse tags; assign
                                      multiple tags to a note

  Search                              Search and filter the
                                      library/notes, including by text
                                      and tags

  Home                                Show useful reading context, quick
                                      actions, and relevant recent
                                      activity

  Settings                            Provide essential application
                                      preferences
  -----------------------------------------------------------------------

**Reading status labels:**  *Want to Read*, *Currently Reading* and *Finished*.

**Note content rule:** A note should contain text and/or at least one image. Page number are optional.

### Out of scope for the MVP

-   AI summaries, chat, recommendations, or semantic retrieval.
-   Cloud accounts and synchronization.
-   Social feeds, sharing, and community features.
-   Gamification, reading goals, and advanced statistics.
-   Knowledge graphs and automatic cross-book idea connections.
-   Full-page OCR or automatic extraction of book content.

Keep future possibilities in mind architecturally, but do not build them
unless explicitly requested.

## 4. Application Navigation & UX

### Navigation

Expo Router owns navigation. The primary tab destinations are Home,
Library, and Notes; Search and Settings have dedicated routes.

``` text
Application
├── (tabs)/
│   ├── Home
│   ├── Library
│   └── Notes
├── books/
│   ├── Book details
│   ├── Add book
│   └── Edit book
├── notes/
│   ├── Note details
│   ├── Create note
│   └── Edit note
├── search/
└── settings/
```

The exact route filenames and nested layouts are defined by the Expo
Router files in `app/`.

### Screen responsibilities

-   **Home:** Provide an entry point into the user's reading activity.
    Adapt the content to first-use, no-current-book, active-reading, and
    completed-library states.
-   **Library:** Show the user's books in a browsable collection.
    Selecting a book opens its details. This page contains book's details at the top and all the notes below it (masonry layout).
-   **Book details:** Act as the central place for a book's metadata,
    reading progress, and associated notes.
-   **Notes:** Show notes across all books in a compact, masonry-style
    collection. Selecting a note opens its detail view.
-   **Search:** Support finding books and notes with relevant text and
    tag filters.
-   **Settings:** Hold essential preferences and application
    information.

### Key interaction expectations

-   Make adding a book and capturing a note straightforward.
-   Preserve a note's book association and optional page/reference
    context.
-   Allow users to reach a book's notes from Book Details and all notes
    from Notes.
-   Provide useful empty states and clear next actions for first-time
    and empty screens.
-   Confirm destructive actions and provide visible validation/error
    feedback.
-   Do not make users enter information that is not essential to the
    action.

## 5. UI & Design System

### Visual direction

-   Minimal, editorial, calm, and content-first.
-   Balanced information density: useful at a glance without feeling
    crowded.
-   Readable typography and clear hierarchy.
-   Support light and dark themes.
-   Use subtle glass effects selectively; avoid decorative effects that
    reduce legibility. It is somewhat like frosted glass style for elements like floating tab bar, buttons, search bar.

### Typography

-   **Newsreader:** Editorial/display typography.
-   **Inter:** Interface and supporting text.

### Layout and components

Use consistent design tokens for color, typography, spacing, radius, and
elevation. Prefer reusable components and shared patterns over
screen-specific styling.

Expected patterns include:

-   Book tiles/cards and book-cover presentation.
-   Masonry-style note cards.
-   Tag chips.
-   Search and filter controls.
-   Progress indicators.
-   App headers and contextual actions.
-   Empty, loading, and error states.
-   Sheets/dialogs for focused actions where appropriate.

Use React Native `StyleSheet` and the project's custom theme/token
system. Use animation, gestures, blur, and haptics purposefully---not by
default.

## 6. Application Architecture

The app is **local-first**. SQLite is the source of truth for structured
data; images are stored as local files with their relative paths and
metadata recorded in SQLite. Normal use must not depend on internet
access, a backend, or an account.

Use a lightweight, feature-oriented architecture with clear boundaries:

``` text
Expo Router (app/)
       |
Feature UI and application logic (src/features/)
       |
Domain models and repository contracts (src/domain/)
       |
Infrastructure implementations (src/infrastructure/)
       |
SQLite database / local file storage
```

Responsibilities:

-   **`app/`:** Route definitions, layouts, and navigation only.
-   **`features/`:** Feature-specific screens, components, hooks,
    services, repositories, and types.
-   **`domain/`:** Core entities, value objects, repository contracts,
    and domain errors.
-   **`application/`:** Use cases and orchestration of domain
    operations.
-   **`infrastructure/`:** SQLite, repository implementations, file
    storage, external metadata providers, and platform integrations.
-   **`shared/`:** Reusable UI, hooks, utilities, and types.
-   **`store/`:** Zustand state where shared client state is needed.
-   **`theme/`:** Design tokens and theme definitions.

Keep UI components focused on presentation and interaction. Keep
business rules out of screens and database access behind
repository/infrastructure boundaries.

Future backend, AI, OCR, or synchronization integrations should be
isolated behind replaceable interfaces. Do not add those services to the
MVP merely to anticipate them.

## 7. Database Architecture

Use SQLite through `expo-sqlite`, with Drizzle ORM for schema and typed
queries. Use migrations for all schema changes. SQLite remains the local
source of truth.

### Core entities

  -----------------------------------------------------------------------
  Table                               Responsibility
  ----------------------------------- -----------------------------------
  `books`                             Book metadata, cover reference,
                                      reading status, and progress

  `notes`                             Note content, optional
                                      page/reference, and owning book

  `tags`                              Reusable user-defined tags

  `note_tags`                         Join table for the many-to-many
                                      note/tag relationship

  `note_images`                       Image references and metadata for
                                      note attachments

  `app_settings`                      Persisted application preferences
  -----------------------------------------------------------------------

### Schema

1. Books: 

### Relationships

``` text
books 1 ───── N notes
notes N ───── M tags       (through note_tags)
notes 1 ───── N note_images
```

`app_settings` stores application-level preferences and is not part of
the book/note relationship graph.

Reading progress
Reading progress is managed directly through the books table. No separate reading session tracking is required in the MVP.
- current_page: Current page the user has reached.
- total_pages: Total number of pages in the book.
- Both values can be edited by the user.
- Completion percentage is calculated as:
    Progress = (current_page/total_pages) * 100
- Display simple visual progress on book cards and Book Details.
- When a book is marked completed, its reading status is updated accordingly.

### Data rules

-   Use UUIDs stored as text for primary identifiers.
-   Store timestamps as integer Unix milliseconds (store as UTC, show in user selected timestamp on UI, we will store user's location preference in settings)
-   Enforce relationships with foreign keys and appropriate delete
    behavior.
-   Use cascading deletion where child records should not outlive their
    parent.
-   Store image files in app-managed local storage; keep relative paths
    and metadata in `note_images`, not image binaries in the database.
-   Add indexes for frequently queried relationships and fields.
-   Enforce ISBN uniqueness when an ISBN is present.
-   Validate that current_page is non-negative and does not exceed total_pages when the latter is available.
-   Use database transactions for multi-step operations that must
    succeed or fail together.
-   Treat migrations as versioned, incremental changes; do not modify an
    already-released migration to represent a new schema change.

The schema implementation and migrations are authoritative for exact
columns, defaults, checks, and index definitions.

## 8. Technology Stack

  -----------------------------------------------------------------------
  Technology                          Responsibility
  ----------------------------------- -----------------------------------
  React Native + Expo                 Cross-platform mobile application

  TypeScript                          Type safety

  Expo Router                         File-based navigation

  `expo-sqlite` + Drizzle ORM         Local relational database and typed
                                      queries

  Zustand                             Shared client state

  React Hook Form + Zod               Form state and validation

  React Native `StyleSheet`           Component styling

  Reanimated + Gesture Handler        Animations and touch interactions

  Bottom-sheet / blur libraries       Focused overlays and selective
                                      visual effects

  Expo Image                          Image rendering

  Expo Camera + Image Picker          Capture and select note images

  Expo Image Manipulator + FileSystem Process and store local images

  Expo Haptics                        Tactile interaction feedback

  date-fns                            Date formatting and manipulation

  Lucide icons                        Consistent interface iconography
  -----------------------------------------------------------------------

Book metadata lookup may use an ISBN provider such as Open Library, with
Google Books as a fallback. Metadata lookup requires connectivity; core
library and note workflows must remain usable offline.

## 9. Project Structure

The following is the intended high-level structure. Keep route files in
`app/` and implementation modules in `src/`. This is a rough model. It doesn't mean we have to create all folders and fill them with unncessary files. We will create only what is required for the application at that momebt.

``` text
reading-companion/
├── app/                         # Expo Router routes and layouts
│   ├── (tabs)/                  # Home, Library, Notes
│   ├── books/                   # Book-related routes
│   ├── notes/                   # Note-related routes
│   ├── search/                  # Search route
│   ├── settings/                # Settings route
│   └── _layout.tsx
│
├── src/
│   ├── features/
│   │   ├── books/
│   │   ├── notes/
│   │   ├── tags/
│   │   ├── search/
│   │   ├── home/
│   │   └── settings/
│   ├── domain/
│   │   ├── entities/
│   │   ├── value-objects/
│   │   ├── repositories/
│   │   └── errors/
│   ├── application/
│   │   ├── books/
│   │   ├── notes/
│   │   ├── search/
│   │   └── interfaces/
│   ├── infrastructure/
│   │   ├── database/
│   │   │   ├── schema/
│   │   │   ├── migrations/
│   │   │   ├── repositories/
│   │   │   └── db.ts
│   │   ├── storage/
│   │   ├── providers/
│   │   │   └── isbn/
│   │   └── logging/
│   ├── shared/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── utils/
│   │   └── types/
│   ├── store/
│   ├── theme/
│   └── config/
│
├── assets/                      # Fonts, images, and static assets
├── README.md
├── package.json
└── app.json
```

### Folder conventions

-   Put feature-specific UI and logic inside its feature module.
-   Put genuinely reusable UI and utilities in `shared/`.
-   Keep route components thin; compose feature screens rather than
    implementing business logic in routes.
-   Keep database schema, migrations, and SQLite repository
    implementations under `infrastructure/database/`.
-   Keep local file operations behind the storage infrastructure.
-   Avoid duplicate types, utilities, or components across features.
-   Add a new top-level module only when it represents a clear
    architectural responsibility.

------------------------------------------------------------------------

**Status note:** This README records the current product and
architecture direction. Where labels or implementation details remain
undecided, confirm them against the source code and project decisions
before treating them as fixed requirements.
