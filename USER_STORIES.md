# RxFlow — Product Analysis, User Stories & Structured Backlog

> **Document Type:** Product Backlog & User Story Specification  
> **Scope:** Full analysis of the actual RxFlow repository (`G:\rx_flow`) as of December 2026  
> **Target Product:** RxFlow — Study Hub, Schedule, Covered-Topic Tracker, MCQ Practice & Updates PWA for MUST Medicine students (Semesters `101`–`502`)

---

## Table of Contents

1. [Product Overview & System Snapshot](#1-product-overview--system-snapshot)
2. [User Personas & Goals](#2-user-personas--goals)
3. [Epic & Feature Map](#3-epic--feature-map)
4. [Backlog Summary & Prioritization Key](#4-backlog-summary--prioritization-key)
5. [Detailed User Stories (Product Backlog)](#5-detailed-user-stories-product-backlog)
   - [EP-01: Landing, Discovery & Creator Showcase](#ep-01-landing-discovery--creator-showcase)
   - [EP-02: Authentication, Session Lifecycle & Onboarding](#ep-02-authentication-session-lifecycle--onboarding)
   - [EP-03: Global Navigation, Search & Semester Context](#ep-03-global-navigation-search--semester-context)
   - [EP-04: Library & Covered-Topic Progress Tracking](#ep-04-library--covered-topic-progress-tracking)
   - [EP-05: Lecture Reader, Media & External Resources](#ep-05-lecture-reader-media--external-resources)
   - [EP-06: MCQ & Exam Practice](#ep-06-mcq--exam-practice)
   - [EP-07: Weekly Schedule & Exam Dates](#ep-07-weekly-schedule--exam-dates)
   - [EP-08: Updates — Assignments & Announcements](#ep-08-updates--assignments--announcements)
   - [EP-09: Profile, Preferences & Legacy Progress Migration](#ep-09-profile-preferences--legacy-progress-migration)
   - [EP-10: PWA Installation, Updates & Web Push Notifications](#ep-10-pwa-installation-updates--web-push-notifications)
   - [EP-11: Content Administration & Role-Based Governance](#ep-11-content-administration--role-based-governance)
   - [EP-12: Error Handling, Resilience & Responsive / Accessible UX](#ep-12-error-handling-resilience--responsive--accessible-ux)
   - [EP-13: Security, Authorization & Data Integrity](#ep-13-security-authorization--data-integrity)
   - [EP-14: Proposed & Missing-Gap Backlog Items](#ep-14-proposed--missing-gap-backlog-items)
6. [Missing Requirements, Technical Debt & UX Gaps](#6-missing-requirements-technical-debt--ux-gaps)
7. [End-to-End Content Coverage Matrix by Semester](#7-end-to-end-content-coverage-matrix-by-semester)

---

## 1. Product Overview & System Snapshot

RxFlow is a static multi-page web application (vanilla HTML/CSS/JS + lightweight vendored React used solely for tab switchers and schedule controls) backed by **Supabase** (Google OAuth, PostgreSQL with Row-Level Security, RPC functions, `pg_cron` + `pg_net` + Edge Function `send-push`) and deployable as a **Progressive Web App (PWA)** via Vercel (`stamp-release.mjs` stamps `release.json` on deployment).

### Pages in Application

| Route | Auth Required | Primary Purpose |
| :--- | :--- | :--- |
| `index.html` | Public | Landing page, Google sign-in entry point, PWA auto-resume |
| `ahmed.html` | Public | Creator bio, story, 45s demo video, classmate reviews, YouTube Shorts |
| `auth-callback.html` | OAuth callback | Resolves session and redirects to onboarding, study app, or `next` destination |
| `onboarding.html` | Authenticated (no semester yet) | One-step semester picker (`101`–`502`) |
| `library.html` | Authenticated | Main study hub: covered-topic progress, subject news, infographics, lectures, YouTube playlists, MCQs, exam countdowns |
| `lecture.html` | Authenticated | Lecture reader (structured blocks, figures, tables, audio embed) + lecture-linked MCQs/written Qs |
| `exam-practice.html` | Authenticated | Exam-stage (`Midterm` / `Final` / `By topic`) practice & high-priority filter |
| `home.html` | Authenticated | Weekly lecture/practical timetable (with group selector & live now-line) + Exams tab |
| `exams.html` | Authenticated | Standalone exam schedule page (exists but not linked from primary navigation) |
| `news.html` | Authenticated | Assignments tracker + General announcements feed |
| `profile.html` | Authenticated | Identity summary, change semester, night mode, push toggle, manual update check, legacy progress import, sign out |

### Status Classification Used in This Document

- **`Existing`** — Fully implemented and active in the repository.
- **`Existing (Partial)`** — Implemented in code, but has a notable gap, mismatch, or limitation (e.g., backend supports it, UI does not; or only seeded for certain semesters).
- **`Missing`** — Required behavior implied by the app's existing architecture or user journey that is currently absent.
- **`Proposed`** — Recommended net-new enhancement grounded in observed UX gaps or product value (not currently in the repo).

---

## 2. User Personas & Goals

| Persona ID | Persona Name | Access / Identity | Primary Goals | Key Pain Points Addressed |
| :--- | :--- | :--- | :--- | :--- |
| **P1** | **Prospective / Signed-Out Student** | Unauthenticated visitor on `index.html` or `ahmed.html` | Understand what RxFlow offers, see proof from classmates, install the app if desired, and sign in quickly with Google | Tired of scrolling WhatsApp/Telegram chats and Google Drive folders to track lectures and deadlines |
| **P2** | **New Student (Onboarding)** | Authenticated Google user with `profiles.semester = null` | Pick their current semester (`101`–`502`) once so the app opens directly to their relevant content | Wants minimal friction — a single step before studying |
| **P3** | **Medical Student (Core Daily User)** | Authenticated user with a saved semester (`profiles.semester`) | Track covered topics, access lecture notes/slides/recordings/infographics, practice MCQs & written questions, check weekly classes & exam countdowns, stay on top of assignments & announcements, search across lectures/MCQs, receive timely push alerts | Fragmented resources across drives/chats, losing study progress across devices, missing newly announced topics or deadlines |
| **P4** | **Semester Admin (Class Representative / Moderator)** | Authenticated user whose lowercase email exists in `public.site_admins` with scoped `semesters text[]` (or `null` for all semesters) | Publish, update, reorder, and remove covered topics; publish subject/general news; manage assignments; manage exam dates — strictly for their assigned semester(s) | Manually notifying classmates in chat every time a lecture is taken or an exam date shifts |
| **P5** | **Site Owner (Super-Admin)** | Authenticated user matching `public.rx_owner_email()` (`is_site_owner() = true`) | Everything a Semester Admin can do across all 10 semesters, plus manage the admin allowlist and switch semesters rapidly via the header dropdown to QA all cohorts | Needs centralized governance without granting unrestricted access to semester helpers |
| **P6** | **Automated Notification Worker / Platform Operator** | `service_role` + `pg_cron` + `send-push` Edge Function (operator-configured VAPID/Vault secrets) | Reliably batch, sign, deliver, retry, expire, and badge Web Push notifications without leaking secrets or spamming students | Ensures alerts stay fast, private, and bounded when devices change accounts or go stale |

---

## 3. Epic & Feature Map

| Epic ID | Epic Name | Features Included | Primary Status |
| :--- | :--- | :--- | :--- |
| **EP-01** | Landing, Discovery & Creator Showcase | Hero value prop & interactive visuals, Creator profile & story, Demo video & Shorts viewer, Reviews carousel | Existing |
| **EP-02** | Authentication, Session Lifecycle & Onboarding | Google OAuth sign-in, Post-login redirect routing, First-time semester selection, Session enforcement & sign-out, Back-forward cache revalidation | Existing |
| **EP-03** | Global Navigation, Search & Semester Context | Responsive shell (desktop header / mobile bottom dock), Navigation profile caching & updates badge, On-demand BM25 search with passage snippets & cross-semester toggle, Owner-only quick semester switcher | Existing |
| **EP-04** | Library & Covered-Topic Progress Tracking | Semester progress banner, Module accordion list & exam countdowns, Module tab switcher (`Covered in uni` / `News` / `Images` / `Lectures` / `MCQs`), Covered-topic checklist & clinical sections, Milestone celebrations, In-page Drive preview & inline audio player, YouTube playlist tracking, Infographics tab | Existing |
| **EP-05** | Lecture Reader, Media & External Resources | Structured block rendering (headings, lists, tables, callouts, figures, citations), Symbol-font glyph cleanup, Collapsed extraction source note, Lecture audio recording embed, Lecture completion toggle, Search block highlighting & embedded passage viewer | Existing |
| **EP-06** | MCQ & Exam Practice | Lecture-linked MCQs & written Qs, Module MCQ sets (auto-named & chipped), Mixed practice builder, Instant-feedback quiz feed with lazy chunking & summary, Exam-stage practice (`Midterm`/`Final`/`By topic`) & high-priority filter, Citation deep-linking, Option deduplication, Placement resolution | Existing |
| **EP-07** | Weekly Schedule & Exam Dates | Weekly timetable grid & group selector, Live current-time indicator, Event detail dialog & Library link, Exam schedule view (Midterm/Final/Practical), Static exam halls table | Existing / Partial |
| **EP-08** | Updates — Assignments & Announcements | Segmented filter (`All`/`Assignments`/`News`), Assignments list with Cairo deadline states & completed drawer, General announcements feed with Cairo timestamps & read drawer, Notification deep-link highlighting | Existing |
| **EP-09** | Profile, Preferences & Legacy Progress Migration | Identity display & avatar, Change semester dialog, Night mode (with pre-paint flash prevention), Check for updates reload, Legacy browser progress import | Existing |
| **EP-10** | PWA Installation, Updates & Web Push Notifications | Install CTA & OS-specific install guide, Standalone app launch & last-page resume, Release update banner, Push opt-in prompt & Profile toggle, Batched push delivery & deep-links, App icon badging, Account-change push cleanup | Existing / Partial |
| **EP-11** | Content Administration & Role-Based Governance | One-time static bulletin import (`seed_news`), Covered-topic CRUD & dual-source (Telegram/Drive) form, Drag-and-drop & keyboard topic reordering, Subject news & general announcement CRUD, Assignment CRUD, Exam schedule CRUD, Owner-only Admins allowlist panel | Existing |
| **EP-12** | Error Handling, Resilience & Responsive / Accessible UX | Loading skeletons & retry actions, Offline/sync failure banners & pending queues, Reduced motion & forced-colors support, Keyboard navigation & ARIA semantics, Mobile/small-screen layouts | Existing |
| **EP-13** | Security, Authorization & Data Integrity | Row-Level Security across all tables, Semester-scoped admin enforcement, Protected semester mutation RPC, Private audit log (`private.news_edits`), Safe external link handling & iframe cleanup, Push endpoint validation & HMAC worker auth, Restricted browser DB grants | Existing |
| **EP-14** | Proposed & Missing-Gap Backlog Items | Cloud-synced MCQ progress, Per-category push preferences UI, Rich exam metadata (time/hall in DB), Global student semester/link fixes, Self-service account/data management, Offline caching strategy, Automated QA & ops gaps | Missing / Proposed |

---

## 4. Backlog Summary & Prioritization Key

### Priority Definitions
- **P0 (Critical):** Core value, authentication, security, or data integrity; app is unusable or unsafe without it.
- **P1 (High):** Essential daily student/admin workflows and key reliability requirements.
- **P2 (Medium):** Important usability, discovery, engagement, or operational enhancements.
- **P3 (Low):** Polish, showcase, edge enhancements, or longer-term proposed features.

### Story Count by Status
| Status | Count | Notes |
| :--- | :---: | :--- |
| `Existing` | 73 | Verified directly in HTML, JS, CSS, SQL, and Edge Functions |
| `Existing (Partial)` | 7 | Implemented with concrete functional/UI/data gaps noted in AC |
| `Missing` | 6 | Concrete missing functionality implied by current code/data |
| `Proposed` | 10 | Grounded product enhancements clearly separated in EP-14 |
| **Total** | **96** | Covers US-001 through US-096 |

---

## 5. Detailed User Stories (Product Backlog)

---

### EP-01: Landing, Discovery & Creator Showcase

#### US-001 — Understand RxFlow Value & Initiate Sign-In from Landing Page
- **Epic / Feature:** EP-01 / Hero Landing Page
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** prospective student (P1),  
  **I want** to see a clear explanation of what RxFlow does and a prominent sign-in button on the home page,  
  **So that** I understand the app's value and can immediately access it with my Google account.
- **Acceptance Criteria:**
  - `index.html` displays the hero description ("Your lectures, schedules, assignments, and updates in one place. Less scrolling. More studying.") and the RxFlow SVG illustration.
  - `#start-btn` initially renders disabled with label `Checking sign-in…` while `rxAuthReady` resolves.
  - Once resolved for a signed-out user, `#start-btn` updates to `Log in`, receives the `google-sign-in` style, is enabled, and initiates Google OAuth on click.
  - For an already signed-in browser user with a saved semester, `#start-btn` reads `Open RxFlow`; without a saved semester, it reads `Finish setting up`.
  - If auth initialization fails, `#start-btn` reads `Retry sign-in` and reloads the page on click; `#hero-session` displays a connection error message.
  - A link to `ahmed.html` ("Meet the student behind RxFlow") is visible and navigable without authentication.
- **Dependencies:** US-005 (Google OAuth Sign-In), `js/core/auth.js`, `js/landing/landing.js`.
- **Edge Cases:**
  - Slow network on launch: button remains disabled until session resolution completes (no double-click OAuth launches).
  - Signed-in user visiting `index.html` inside an installed PWA skips the landing UI (covered in US-058).
  - `prefers-reduced-motion: reduce` disables SVG stroke/word/steam animations and WebGL cursor glow.

#### US-002 — Interact with Landing Page Hero Visuals
- **Epic / Feature:** EP-01 / Interactive Hero Illustration
- **Status:** `Existing`
- **Priority:** P3
- **User Story:**  
  **As a** prospective student (P1),  
  **I want** the landing page illustration to respond smoothly to pointer movement and icon dragging when motion is enabled,  
  **So that** the product feels polished and engaging without interfering with navigation.
- **Acceptance Criteria:**
  - On fine-pointer devices with `prefers-reduced-motion: no-preference`, `landing-flow.js` initializes a WebGL2 fluid/particle canvas (if `EXT_color_buffer_float` is supported) that fades out after 2 seconds of inactivity and disables itself when the tab is hidden or pointer leaves.
  - On devices with GSAP loaded and motion enabled, study icons (`#doodles > g`) can be dragged via pointer capture and spring back smoothly (`power3.out`, `0.65s`) on release; their connected wisp path updates dynamically.
  - If frame times stay slow, particle/canvas quality automatically steps down to `0.68` and disables the SVG edge-light mask.
  - Touch devices skip the WebGL fluid trail entirely; reduced-motion users see the static illustration and instant snap-back (`0s`).
- **Dependencies:** External CDN GSAP 3.13.0 (with SRI hash), WebGL2 browser support.
- **Edge Cases:**
  - GSAP CDN blocked or offline: illustration remains legible and static; sign-in still works.
  - Browser lacks WebGL2 or float color buffer extension: `landing-flow.js` exits silently with no console error or visual breakage.

#### US-003 — Explore the Creator Story & Student Reviews
- **Epic / Feature:** EP-01 / Creator Page (`ahmed.html`)
- **Status:** `Existing`
- **Priority:** P3
- **User Story:**  
  **As a** prospective or current student (P1/P3),  
  **I want** to read why RxFlow was built, browse classmate feedback screenshots, watch a 45-second Arabic demo, and watch related YouTube Shorts,  
  **So that** I can trust the tool and understand how it helps my cohort.
- **Acceptance Criteria:**
  - `ahmed.html` loads publicly without requiring authentication or Supabase scripts.
  - Section links (`#about`, `#rxflow`, `#reviews`, `#videos`) smooth-scroll to their sections, move focus for accessibility, and update `aria-current="location"` on scroll.
  - Clicking a review screenshot opens it inside `#viewer` `<dialog>` with its full quote caption; clicking outside, pressing `Escape`, or clicking `#close-btn` closes and clears the modal.
  - Previous/next buttons and horizontal scroll update the review carousel progress bar and disable at scroll bounds.
  - Clicking the demo button opens the `<video>` player (`assets/creator/rxflow.mp4`) with Egyptian Arabic captions (`assets/creator/ar.vtt`) inside `#viewer`.
  - Clicking any of the four YouTube Shorts cards embeds `youtube-nocookie.com/embed/<id>?autoplay=1&playsinline=1&rel=0` inside `#viewer` with a "Watch on YouTube" external link.
  - Navigating to `ahmed.html?from=library` changes the return link to `Back to Library`, preserving the referrer's query string and using `history.back()` when same-origin history exists.
  - A WhatsApp group invite link opens externally with `rel="noopener noreferrer"`.
- **Dependencies:** Static media assets under `assets/creator/`.
- **Edge Cases:**
  - YouTube thumbnail fails to load: `onerror` hides the broken `<img>` cleanly.
  - Mobile viewport: hamburger menu toggles `#nav`, closes on outside click, `Escape`, or window resize.
  - Video autoplay blocked by browser: `.play().catch(() => {})` prevents unhandled promise rejection; native controls remain visible.

---

### EP-02: Authentication, Session Lifecycle & Onboarding

#### US-004 — Redirect Unauthenticated Users & Preserve Intended Destination
- **Epic / Feature:** EP-02 / Route Protection & Deep-Link Return
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** returning student (P3),  
  **I want** to be sent to the sign-in screen when my session is missing and returned to the exact study page I clicked after signing in,  
  **So that** links shared in class chats or notifications still take me to the right place.
- **Acceptance Criteria:**
  - Opening any protected page (`home.html`, `library.html`, `lecture.html`, `news.html`, `exams.html`, `exam-practice.html`, `profile.html`, `onboarding.html`) without a valid Supabase session redirects via `location.replace` to `index.html?next=<encoded path+search+hash>`.
  - `studyDestination()` strictly whitelists local study pages matching `/^(home|library|lecture|news|exams|exam-practice|profile)(\.html)?([?#]|$)/`; external URLs, protocol-relative URLs, or unknown paths are rejected and replaced with `""`.
  - Prior to starting OAuth, `landingDestination()` is persisted in `sessionStorage["rxflow:next"]`.
  - After callback completes in `auth-callback.html`, `routeAfterSignIn()` reads and deletes `sessionStorage["rxflow:next"]` and routes to it (or onboarding first if `profiles.semester` is unset, forwarding `?next=`).
- **Dependencies:** US-005, US-006.
- **Edge Cases:**
  - Malicious `?next=https://evil.com` or `?next=javascript:...` is ignored and falls back to the student's default Library dashboard.
  - `sessionStorage` blocked (private browsing / strict storage): sign-in still succeeds and falls back to default dashboard.
  - When unauthenticated on a page, any stale device push subscription is cleaned up (`reconcileDevicePush()`).

#### US-005 — Sign In with Google OAuth
- **Epic / Feature:** EP-02 / Google Authentication
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P1/P3),  
  **I want** to sign in using my Google account without creating a separate password,  
  **So that** I can start using RxFlow quickly and sync my progress securely across devices.
- **Acceptance Criteria:**
  - Clicking `#start-btn` calls `supabaseClient.auth.signInWithOAuth({ provider: "google", options: { redirectTo: <origin>/auth-callback.html } })`.
  - On first sign-in, the database trigger `on_auth_user_created` (`public.handle_new_user()`) creates a `profiles` row copying `full_name` and `avatar_url` from Google metadata.
  - If the trigger has not yet created a row when the client reads `profiles`, `loadProfile()` creates it via `upsert({ id, full_name, avatar_url })` with `semester` left `null` (permitted by RLS).
  - If `auth-callback.html` loads without a valid session after `rxAuthReady`, `#callback-status` displays: `Sign-in did not complete. Go back and try again.`
  - If `signInWithOAuth` returns an error, `#start-btn` re-enables and `showRetry("Could not start Google sign-in.")` renders an alert with a Retry button.
- **Dependencies:** Supabase Google OAuth provider configuration, `profiles` table & RLS.
- **Edge Cases:**
  - User cancels Google consent screen and lands back on `auth-callback.html` without tokens.
  - Supabase client fails to load (CDN blocked): `authFailed = true` triggers the retry error UI.
  - Google account provides `name`/`picture` instead of `full_name`/`avatar_url`: client fallback reads both keys.

#### US-006 — Complete First-Time Semester Onboarding
- **Epic / Feature:** EP-02 / Semester Selection Onboarding
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** new student (P2),  
  **I want** to choose my current semester in a single step after signing in for the first time,  
  **So that** my Library, Schedule, and Updates immediately show the courses relevant to me.
- **Acceptance Criteria:**
  - Users with `profiles.semester === null` are routed to `onboarding.html` (preserving any `?next=` query parameter).
  - `onboarding.html` displays 10 buttons for all supported semesters: `101`, `102`, `201`, `202`, `301`, `302`, `401`, `402`, `501`, `502`.
  - Clicking a semester disables all 10 buttons, shows `Saving Semester <value>…` in `#onboarding-status`, and invokes RPC `set_my_semester(p_semester)`.
  - On success (`data === value`), `rxProfile.semester` and the navigation cache update, and the user is redirected to `dashboardUrl(landingDestination())`.
  - On failure, all buttons re-enable and `#onboarding-status` reads `Could not save that. Try again.`
  - If an authenticated user who *already* has a saved semester visits `onboarding.html`, they are automatically redirected to `dashboardUrl(landingDestination())`.
- **Dependencies:** `set_my_semester()` RPC (`supabase/owner-only-semester.sql`), US-005.
- **Edge Cases:**
  - Rapid double-click on a semester button: `savingSemester` guard prevents concurrent RPC calls.
  - Network drop during onboarding: user stays on `onboarding.html` and can retry without losing session.

#### US-007 — Detect Account Switches, Sign Out & Revalidate Restored Pages
- **Epic / Feature:** EP-02 / Session Integrity & Sign-Out
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student on a shared device (P3),  
  **I want** signing out or switching accounts in another tab to cleanly clear my session, cached navigation data, and push binding,  
  **So that** the next person using the browser never sees my account data or receives my notifications.
- **Acceptance Criteria:**
  - Clicking `#sign-out` on `profile.html` disables the button, attempts `clearDevicePush(null, true)` (unsubscribes locally, clears badge, closes visible notifications, calls `remove_push_subscription` RPC), calls `supabaseClient.auth.signOut()`, verifies `getSession()` returns no session, clears `rxSession`/`rxProfile`, and redirects to `index.html`.
  - Browser storage errors during push cleanup never block sign-out.
  - If sign-out fails or session remains active, `#profile-status` shows `Sign-out failed. Please try again.` and re-enables the button.
  - `onAuthStateChange` listens for `SIGNED_OUT` or a different `session.user.id`: clears navigation cache, nulls session state, clears device push, and redirects to `index.html`.
  - On `pageshow` with `event.persisted === true` (bfcache restore), the app re-checks `getSession()` and redirects to `index.html` if the user changed or logged out.
- **Dependencies:** US-061 (Push Cleanup), `js/core/auth.js`.
- **Edge Cases:**
  - Offline during sign-out: remote `remove_push_subscription` may fail, but local unsubscribe still retires the endpoint (or logs warning) and surfaces failure if `auth.signOut()` itself fails.
  - User logs out in Tab A while Tab B is open on `library.html`: Tab B reacts via `onAuthStateChange` and redirects to `index.html`.

---

### EP-03: Global Navigation, Search & Semester Context

#### US-008 — Navigate Core App Sections via Persistent Shell
- **Epic / Feature:** EP-03 / App Shell & Navigation
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** consistent navigation between Library, Schedule, Updates, and Profile from every app page (with a bottom tab bar on mobile and a top bar on desktop),  
  **So that** I can switch between studying, checking my timetable, and reading announcements effortlessly on any screen size.
- **Acceptance Criteria:**
  - `renderShell(page)` injects a skip-to-content link, `<header class="app-header">` with brand link (`RxFlow`), 4 nav links (`Library`, `Schedule`, `Updates`, `Profile`), search input, owner-only semester dropdown, and night mode button.
  - Active page link receives class `active` and `aria-current="page"`.
  - All 4 nav links preserve the active `?semester=<value>` query parameter via `setNavigationSemester()`.
  - On viewports `<= 1039px`, `.page-navigation` renders as a fixed labelled bottom dock respecting `env(safe-area-inset-bottom)`.
  - Clicking a nav link marks `#main` with `aria-busy="true"` and sets `data-navigation-loading` after `300ms` if navigation is still in flight; cleared on `pageshow`/`pagehide`.
  - Navigation displays the user's Google avatar inside the Profile nav icon (with `referrerPolicy="no-referrer"`), falling back silently to the SVG icon if missing or errored.
  - Navigation caches only `{ id, semester, avatar_url, expires }` in `sessionStorage` for 5 minutes (never permissions or session tokens).
- **Dependencies:** US-005, US-009 (Updates badge).
- **Edge Cases:**
  - Opening a page with `?embed` hides shell chrome (`.embedded` body class) for iframe lecture previews.
  - Avatar URL returns 403/404 or times out: `onerror` keeps image hidden so SVG fallback remains clean.

#### US-009 — See Pending Updates Badge on Navigation
- **Epic / Feature:** EP-03 / Updates Indicator
- **Status:** `Existing`
- **Priority:** P2
- **User Story:**  
  **As a** student (P3),  
  **I want** a visual indicator on the Updates navigation icon when I have unread announcements or incomplete assignments in my current semester,  
  **So that** I notice important class updates without opening the Updates page repeatedly.
- **Acceptance Criteria:**
  - `showUpdatesBadge(kind, count)` stores counts for `news` and `assignments` per `{userId}:{semester}` in `sessionStorage`.
  - When `news + assignments > 0`, the Updates nav link gets class `has-updates` (dot indicator) and `title="<total> pending updates"`; otherwise `title="Updates"`.
  - Entering any app page immediately reads the last cached count for that user+semester without refetching the entire bulletin.
- **Dependencies:** US-049 (Assignments), US-050 (Announcements).
- **Edge Cases:**
  - First visit in a new browser session before visiting Updates: dot stays hidden until Updates is loaded at least once (see Gap G-04 in Section 6).
  - Switching semesters shows counts scoped to the newly selected semester.

#### US-010 — Search Lectures, Topics & MCQs with Passage Snippets
- **Epic / Feature:** EP-03 / Global On-Demand Search
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student (P3),  
  **I want** to search across lectures, topics, and MCQs from the header search bar and jump straight to the matching passage or question,  
  **So that** I can find a medical concept quickly during revision without manually browsing every module.
- **Acceptance Criteria:**
  - `#header-search-input` enables once signed in and warms the current semester's `search-index.js?v=3` on `focus` (not on page load, keeping initial loads fast).
  - Input is debounced by `180ms` and tokenized (lowercased, >= 3 chars, stop words removed, supports Latin, Arabic `\u0600-\u06ff`, and Greek `\u0370-\u03ff`).
  - Prefix binary search (`termIndexes`, up to 10 terms per prefix) + BM25 scoring (`K1=1.2, B=0.75`) ranks up to 8 lectures (with a `1.8x` title match boost) and up to 4 MCQs, returning top combined list (up to 8 lectures + 2 MCQs sorted by score).
  - Results show kind chip (`Passage`, `Topic`, `Audio`, `MCQ`, `Written`), location breadcrumb (`[semester ·] subject · branch` or topic), title, and snippet with `<mark>` highlights.
  - Up to 5 top passage results asynchronously fetch their lecture JSON/JS (skipping lectures with `> 1500` blocks) to replace the placeholder with the highest-scoring passage block snippet and deep link (`lecture.html?semester=...&id=...&block=...&q=...`).
  - MCQ results link to `lecture.html?semester=...&id=...&mcq=...` or, for written/unlinked MCQs, `exam-practice.html?semester=...&module=...&mcq=...`.
  - Keyboard support: `ArrowDown` / `ArrowUp` cycle active result with screen reader announcements (`#search-status`), `Enter` opens the active (or first) result, `Escape` closes the dropdown and returns focus to input.
  - Clicking outside closes the dropdown.
- **Dependencies:** `content/<semester>/search-index.js` built by `scripts/build-search-index.mjs`, US-024 (Search highlighting in reader).
- **Edge Cases:**
  - Lecture snippet fetch fails or is aborted by newer typing: result keeps its clickable lecture title link without throwing an error.
  - Query contains only stop words or < 3-char tokens: search closes cleanly with no request.
  - Extraction noise lines (`Slide N · Original PowerPoint`, `Page N`, etc.) are filtered out from snippets.

#### US-011 — Expand Search Across All Semesters
- **Epic / Feature:** EP-03 / Cross-Semester Search
- **Status:** `Existing`
- **Priority:** P2
- **User Story:**  
  **As a** student revising foundational material from earlier years (P3),  
  **I want** to toggle search between my current semester and all 10 semesters,  
  **So that** I can review prerequisite topics from previous semesters without changing my profile semester.
- **Acceptance Criteria:**
  - Search results panel includes a toggle button: `Search all semesters` when scoped to current semester, or `Search only <semester>` when scoped to all.
  - Cross-semester search loads indexes across `websiteSemesters` with concurrency capped at 3 workers.
  - Results from other semesters prefix their location breadcrumb with `<semester> · `.
  - If one or more semester indexes fail to load, a warning banner lists the failed semesters (`Could not search <list>.`) with a `Retry` button while still displaying successful matches.
  - Closing search resets scope back to `"semester"`.
- **Dependencies:** US-010.
- **Edge Cases:**
  - User switches query mid-flight: `SEARCH.run` counter + `AbortController` discards stale index/snippet responses.
  - Zero matches across all loaded semesters: displays `No matches in the semesters searched.`

#### US-012 — Switch Active Semester Quickly from Header (Owner Only)
- **Epic / Feature:** EP-03 / Owner Quick Semester Switcher
- **Status:** `Existing`
- **Priority:** P2
- **User Story:**  
  **As the** site owner (P5),  
  **I want** a semester dropdown directly in the header,  
  **So that** I can jump between semesters `101`–`502` to inspect content and admin permissions without opening Profile each time.
- **Acceptance Criteria:**
  - `.header-semester` stays hidden (`display: none`) and disabled for all non-owner accounts; it is revealed only when `rxOwnerReady` (`is_site_owner()` RPC) returns `true`, setting `data-semester-owner` on `<html>`.
  - Selecting a new semester calls `set_my_semester(value)` and navigates to `profile.html?semester=<value>` (if on Profile) or `library.html?semester=<value>` (otherwise).
  - If saving fails, the dropdown reverts to the previous semester, re-enables, and alerts `Your semester could not be saved. Please try again.`
  - `sessionStorage` caches the layout flag (`semester-picker`) to prevent header layout shift, while the live RPC still gates `select.disabled`.
- **Dependencies:** `is_site_owner()` RPC, `set_my_semester()` RPC.
- **Edge Cases:**
  - A regular student edits DOM/CSS to unhide `#header-semester` or enables the `<select>`: `set_my_semester()` still validates only valid semesters for their own profile (see Note in Section 6 on owner-only UX vs DB intent).

---

### EP-04: Library & Covered-Topic Progress Tracking

#### US-013 — View Overall Semester Covered-Topic Progress
- **Epic / Feature:** EP-04 / Semester Progress Panorama
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** to see a single summary bar at the top of the Library showing how many covered topics I have completed across my semester,  
  **So that** I immediately know how caught up I am with my class.
- **Acceptance Criteria:**
  - `#library-progress` displays `<done> of <total> covered topics done`, an animated `<progress>` bar, and rounded percentage (`#library-percent`).
  - Coverage is computed exclusively by `module-progress.js` + `coverage.js` so semester totals, module percentages, subject counters, and branch counters never disagree.
  - Distinct non-zero states are displayed clearly (never misleadingly rendered as `0%`):
    - Loading: `Loading covered topics…` with `aria-busy="true"`
    - Empty: `No covered topics yet` (progress bar hidden)
    - Error: `Covered topics could not be loaded` with visible `Retry` button (`moduleProgress.retry()`)
  - If a semester has neither lectures nor subjects in its catalog, progress panel hides and `#library-status` reads `No lectures for Semester <semester> yet.`
  - While loading, row-shaped skeletons preserve layout geometry.
- **Dependencies:** `content/<semester>/catalog.js`, `news_topics` (or static `news.js` fallback), `topic_progress`.
- **Edge Cases:**
  - A cached `bulletin` preview shows immediately while fresh data fetches; once fresh data arrives, all counters re-paint seamlessly.
  - Catalog aliases remap topics filed against replaced/merged lecture IDs so counts stay accurate.

#### US-014 — Browse Modules with Progress Badges & Exam Countdowns
- **Epic / Feature:** EP-04 / Module Accordion & Exam Countdowns
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** to see all modules/subjects in my semester as expandable rows displaying completion percentage, topic count, unread subject-news count, and days until the next exam,  
  **So that** I can prioritize what to study next at a glance.
- **Acceptance Criteria:**
  - Modules are built from `catalog.lectures` grouped by `module` (or `subject` if no module) plus any `catalog.subjects` that have zero lectures yet (so their Covered in uni tracker is still accessible).
  - Module accordion uses exclusive disclosure grouping (`details.name = "modules"`).
  - Each module header displays: completion percentage (`%`, `…`, `none`, or `—`), description (`N subjects · M lectures`), `X of Y topics complete`, unread bell badge button (hidden when `0`; clicking opens the module directly on the `News` tab), and an exam countdown badge (`<time>`).
  - Exam countdown shows the soonest upcoming exam (`days >= 0`) matching the module or any of its subjects, formatted as `<Type> · <Mon D>` and `Today` / `1 day` / `<N> days`.
  - Urgency attribute `data-urgency` maps days remaining: `<= 3` (`urgent`), `<= 7` (`soon`), `<= 14` (`near`), `> 14` (`later`).
  - Library heading `#upcoming-count` displays total upcoming exams in the semester (`N upcoming exams`).
  - Countdown automatically recalculates at local midnight and refreshes on tab visibility return.
  - If exam dates fail to load, the Library continues to work silently without countdown badges.
- **Dependencies:** `exam_schedule` table (US-044), `module-progress.js`, `exam-countdowns.js`.
- **Edge Cases:**
  - Daylight saving time transitions: countdown computes using `Date.UTC(y, m, d)` calendar-day difference so counts never skew by ±1 hour.
  - Opening a module URL with `?semester=<S>&module=<M>&view=<V>` or returning from a lecture with `?from=<lectureId>` auto-expands the matching module (and updates URL state with `history.replaceState` when switching tabs).

#### US-015 — Switch Between Module Views with Animated Tab Indicator
- **Epic / Feature:** EP-04 / Module Tab Switcher
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student (P3),  
  **I want** each expanded module to organize its content into `Covered in uni`, `News`, `Images`, `Lectures`, and `MCQs` tabs,  
  **So that** everything related to one course lives in one organized view without endless scrolling.
- **Acceptance Criteria:**
  - Every expanded module renders 5 tabs in order: `Covered in uni` (default), `News`, `Images` (aria-label: `Infographics, N files`), `Lectures`, and `MCQs` (aria-label updated with count once loaded).
  - Tab switching uses a sliding pill/underline indicator (`mountTabs(..., { pill: true })`) that glides on user click and snaps cleanly on initial open/resize.
  - Switching tabs updates the URL query string via `history.replaceState` (`?semester=...&module=...&view=...`) without reloading the page.
  - Switching away from `Covered in uni` (or collapsing the module) pauses any playing inline audio recording inside that panel.
  - Content for `Lectures` (including YouTube playlists) and `MCQs` loads lazily on first tab visit to keep initial Library load fast.
  - When the module has `examModules[semester]` entry and module-tagged lectures, an `Exam practice` button appears in the `MCQs` tab linking to `exam-practice.html?semester=...&module=...`.
- **Dependencies:** `js/shared/view-tabs.js`, `content/exam-modules.js`.
- **Edge Cases:**
  - Closing and reopening a module recalculates the pill position via `ResizeObserver` / `toggle` listener (never stuck at width `0`).

#### US-016 — Track Covered Topics by Subject, Branch & Clinical Rounds
- **Epic / Feature:** EP-04 / Covered-Topic Checklist & Milestones
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** to check off each topic covered at university—organized by subject, branch, and clinical rounds—and see my progress sync to my account,  
  **So that** I always know which lectures I have studied and which are still pending.
- **Acceptance Criteria:**
  - Topics inside a module are grouped into sections: branches (if subject has branches), subjects (if module has multiple subjects), followed by `Clinical` rounds (`Clinical · <Subject>` if multi-subject).
  - Desktop shows a sidebar switcher with `done/total` counters; mobile (`<select>` section picker) swaps the active section cleanly.
  - Each topic row shows a checkbox (`data-topic-id`), title, optional exam scope label (`Midterm`, `Final`, `Midterm & final` — lifted to section header if every topic in the section shares the same scope), cleaned note/description, and resource chips (Drive/Telegram/external lecture & audio links).
  - Toggling a checkbox updates the UI optimistically, persists pending state in `localStorage`, syncs via `topic_progress` upsert/delete, refreshes semester/module/subject/branch counters immediately, and triggers `RxPush.refreshBadge()`.
  - Completing a topic that crosses a 25%/50%/75% milestone, finishes a subject section, or finishes the whole module displays a `.tracker-reward` toast (`25% milestone reached!`, `Subject complete!`, or `Module complete!`) and particle celebration (respecting `prefers-reduced-motion`).
  - Unchecking a topic immediately removes any active celebration toast/particles.
  - Empty sections display `No covered topics yet.`
- **Dependencies:** `topic_progress` table, `js/progress/progress.js`, `js/progress/coverage.js`, `js/progress/tracker-effects.js`.
- **Edge Cases:**
  - Offline toggle: checkbox stays in its desired state, saved under `:pending:` key in `localStorage`, displays sync-failure alert with `Retry`, and automatically flushes when `online` event fires or tab regains visibility.
  - Duplicate/rapid toggle while an older request is in flight: `flush()` loops until the latest pending value matches server state.

#### US-017 — Preview Drive Files & Play Direct Audio Recordings Inline
- **Epic / Feature:** EP-04 / In-Page Resource Preview & Audio Player
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student (P3),  
  **I want** lecture PDFs/sheets from Google Drive to preview inside RxFlow and direct audio recordings to play inline on the topic row,  
  **So that** I can inspect study materials without juggling dozens of browser tabs.
- **Acceptance Criteria:**
  - Clicking a Google Drive file link (matching `/file/d/<id>` or `?id=<id>`) with a normal left-click opens the `#source-preview` modal dialog containing an `<iframe>` pointed at `https://drive.google.com/file/d/<id>/preview` and an `Open in Drive` link.
  - Cmd/Ctrl/Shift/Alt-click keeps standard new-tab browser behavior.
  - Closing the modal (`×`, `Escape`, or backdrop click) resets `iframe.src = "about:blank"` so background media stops immediately.
  - Non-file links (Google Drive folders, Telegram posts `t.me`/`telegram.me`/`telegram.org`, generic HTTPS links) open in a new tab with `rel="noopener"` and appropriate inline SVG icon.
  - Non-HTTPS URLs are rendered as plain text (never clickable `href`).
  - Clicking a direct audio link ending in `.mp3`, `.m4a`, `.wav`, `.ogg`, `.aac`, `.opus`, or `.webm` inserts an inline `<audio controls>` player under that topic row with close button; starting another recording replaces the previous player.
  - If inline audio playback fails (`onerror`), the `<audio>` element is replaced with an `Open recording in a new tab` fallback link.
- **Dependencies:** `js/shared/source-preview.js`, `js/news/bulletin.js`, `js/progress/tracker-effects.js`.
- **Edge Cases:**
  - Only one audio player exists per module panel at a time.
  - Closing the audio player returns keyboard focus to the triggering link.

#### US-018 — Read Subject-Specific News inside a Module
- **Epic / Feature:** EP-04 / Module Subject News Tab
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student (P3),  
  **I want** to view and mark-as-read announcements tagged to a specific module/subject right inside that module's `News` tab,  
  **So that** I never miss course-specific notices buried in general feeds.
- **Acceptance Criteria:**
  - Shows all `news_items` where `subjectIds` intersects the module's subjects.
  - Checking an item persists to `news_progress`, updates the module's unread bell badge and `News` tab unread dot, and triggers `RxPush.refreshBadge()`.
  - If there are no items, displays `No subject news yet.`
  - Deep links like `library.html?semester=<S>&subject=<subj>&section=subject-news&item=<id>` open the module on the `News` tab, scroll to the item, and pulse a 3-second amber highlight animation.
- **Dependencies:** `news_items`, `news_progress`, US-014.
- **Edge Cases:**
  - An announcement tagged to multiple subjects appears in every matching module; marking it read in one marks it read everywhere (same `news_id`).

#### US-019 — Browse Module Infographics
- **Epic / Feature:** EP-04 / Infographics Tab
- **Status:** `Existing (Partial)`
- **Priority:** P2
- **User Story:**  
  **As a** student (P3),  
  **I want** to view infographics linked to each lecture inside a module's `Images` tab,  
  **So that** I can revise visual summaries quickly before exams.
- **Acceptance Criteria:**
  - Loads `content/<semester>/infographics.js` and lists files whose `lectureId` belongs to the module, sorted by lecture order.
  - Deduplicates redundant set names when the infographic set name matches or is contained within the lecture title.
  - Uses the shared `sourceLink()` chip (opens Drive files in `#source-preview` modal, or Telegram URLs in a new tab).
  - Updates the tab's `aria-label` with the file count (`Infographics, N file(s)`).
  - Shows `No infographics for this module yet.` when empty or when the semester has no `infographics.js` file.
- **Dependencies:** `content/<semester>/infographics.js`.
- **Edge Cases:**
  - Currently only **Semester `402`** has an `infographics.js` file; all other 9 semesters (`101`–`401`, `501`, `502`) always show the empty state (see Gap G-03).

#### US-020 — Browse Lectures & Track Lecture Completion
- **Epic / Feature:** EP-04 / Module Lectures List
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** to see every lecture in a module grouped by subject and branch, open its reader page, and check it off as completed,  
  **So that** I can navigate my syllabus and track reading progress across devices.
- **Acceptance Criteria:**
  - Lectures sort by `order` within their subject/branch; uncategorized lectures appear below branches if present.
  - Each row has a completion checkbox (`lecture_progress` store) and link to `lecture.html?id=<id>&semester=<semester>`.
  - Checking/unchecking syncs optimistically to `lecture_progress` and mirrors immediately inside `lecture.html`.
  - If a subject has no lectures in the catalog, displays `No lectures in the library for this subject yet.`
- **Dependencies:** `lecture_progress` table, `content/<semester>/catalog.js`, US-022.
- **Edge Cases:**
  - Module lecture checkboxes track `lecture_progress`, whereas the module percentage ring tracks `topic_progress` — intentional separation in code, though potentially confusing to users (see UX Gap U-02).

#### US-021 — Watch & Track Embedded YouTube Playlists
- **Epic / Feature:** EP-04 / YouTube Playlists in Lectures Tab
- **Status:** `Existing (Partial)`
- **Priority:** P2
- **User Story:**  
  **As a** student (P3),  
  **I want** to watch curated YouTube playlists inline inside a module and track which videos I've watched (individually or all at once),  
  **So that** I stay focused inside RxFlow without YouTube distractions or losing track of where I stopped.
- **Acceptance Criteria:**
  - Loads `content/<semester>/youtube.js` lazily when opening a module's `Lectures` tab.
  - Renders a collapsible YouTube branch showing total watched/total count and progress bar.
  - Each playlist supports a master checkbox (with `indeterminate` partial state) that toggles all videos in the playlist in one click without toggling the accordion.
  - Playlist progress persists in `lecture_progress` using the namespaced ID `yt:<playlistId>:<videoId>`, so it syncs per account without inflating lecture counts.
  - Uses `youtube-nocookie.com/embed/...` only when the user clicks play (zero YouTube cookies/requests on Library load).
  - If all videos allow embedding (`embed !== false`), offers `Play these N videos here`; if any video blocks embedding, links the whole series to YouTube and opens blocked videos in a new tab.
  - Individual embeddable videos play inline on click (also supports `Space` key).
- **Dependencies:** `content/<semester>/youtube.js`, `lecture_progress`.
- **Edge Cases:**
  - Only **Semesters `101`, `102`, `201`, `202`, `301`** currently have `youtube.js`; Semesters `302`, `401`, `402`, `501`, `502` have none (see Gap G-03).
  - Clicking a second video removes the first iframe so only one video plays at a time.

---

### EP-05: Lecture Reader, Media & External Resources

#### US-022 — Read Structured Lecture Notes with Clean Typography & Media
- **Epic / Feature:** EP-05 / Lecture Reader (`lecture.html`)
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** to read formatted lecture notes with headings, lists, tables, callouts, diagrams, and audio recordings cleanly rendered without extraction garbage,  
  **So that** I can study effectively on desktop or mobile directly inside the app.
- **Acceptance Criteria:**
  - Loads `content/<semester>/lectures/<folder>/<id>.js` and renders block types: `heading` (`h2`–`h6`), `paragraph`, `citation`, `list` (ordered with custom `itemNumbers`, unordered, nested, two-column layout), `table` (with `scope="col"` headers), `callout` (variant styling, title, text, items), and `figure` (lazy-loaded image, optional wide horizontal-scroll wrapper, clickable `detailAssetPath`, caption, credit link).
  - Private-use symbol-font glyphs (`U+F000`–`U+F0FF`) are automatically repaired into proper math signs (`±`, `≥`, `≤`, `×`, `→`, etc.), Greek letters inside words (`α`, `β`, `μ`, etc.), or real bullets (`•`).
  - Provenance/extraction blocks (`details`, `source`, slide/page placeholders) are moved into a collapsed `<details class="lecture-source-note">` at the end of the article; if fewer than 3 readable body blocks exist, the source note opens automatically so the user understands what is missing.
  - If `lecture.audioDriveId` is valid, embeds a Google Drive preview iframe (`Lecture recording`) plus an `Open in Drive` link at the top.
  - Status badges notify users for `audioOnly` lectures (`Audio recording only. No written notes.`) or `reviewStatus === "needs-review"` (`Content needs review.`).
  - Header displays a completion checkbox (`Completed` / `Mark as complete`) synced with `lecture_progress` (hidden in `?embed=1` mode).
  - Back link routes to `library.html?from=<lectureId>` so the originating module/branch auto-expands.
- **Dependencies:** `content/<semester>/catalog.js`, lecture content files, `lecture_progress`.
- **Edge Cases:**
  - Lecture ID missing from URL: redirects to `library.html?semester=<selected>`.
  - Lecture ID moved/merged (present in `catalog.aliases`): redirects via `location.replace` to the canonical ID preserving all other query params.
  - Lecture ID not in requested semester catalog: tries fresh uncached catalog, then scans all other semesters before showing `This lecture link is out of date.` with the offending ID shown.
  - Lecture file fails to load: displays `Lecture content could not be loaded.`

#### US-023 — Switch Between Reading a Lecture and Its Practice Questions
- **Epic / Feature:** EP-05 / Lecture Reader View Switch
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student (P3),  
  **I want** to toggle directly between a lecture's notes and the MCQs/written questions linked to that lecture,  
  **So that** I can immediately test my recall after finishing a reading.
- **Acceptance Criteria:**
  - Renders a segmented switch (`Lecture` / `MCQs`) that toggles `#reading-panel` and `#mcq-panel`.
  - MCQs load lazily from `content/<semester>/mcqs.js` on first tab switch, deduplicating near-identical options (`withUniqueOptionLists`).
  - Displays both MCQ cards (`renderQuestion`) and written flashcard-style questions (`renderWrittenQuestion`).
  - If no questions are tagged to `lectureId`, displays `No MCQs for this lecture yet.`
  - If switching while the tab bar is sticky-pinned (`top <= 0`), scrolls smoothly back to `#lecture-title`.
- **Dependencies:** US-027, US-028, `content/<semester>/mcqs.js`.
- **Edge Cases:**
  - Loading MCQs fails: resets `request = null` so switching back allows retry, and displays `MCQs could not be loaded.`

#### US-024 — Jump to Highlighted Search Passages or Specific MCQs
- **Epic / Feature:** EP-05 / Deep-Link Highlighting & Embedded Passage Viewer
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student (P3),  
  **I want** clicking a search result or MCQ lecture citation to scroll directly to and highlight the relevant paragraph or question,  
  **So that** I can verify the exact source sentence without hunting through a long lecture.
- **Acceptance Criteria:**
  - `?block=<index>&q=<terms>` scrolls the target block into center view, adds `.lecture-block-highlight`, and wraps matching query words in `<mark>` tags using a DOM text-node walker (safe against XSS). If the block was folded into the Source Note, the `<details>` auto-opens.
  - `?mcq=<questionId>` auto-switches to the `MCQs` tab, awaits load, highlights the matching `[data-question-id]` card, and scrolls it to center.
  - When opened with `?embed=1` (from an MCQ citation panel), pressing `Escape` inside the iframe posts `{ lecturePanel: "close" }` to the parent window so the dialog closes cleanly.
- **Dependencies:** US-010 (Search), US-031 (Citations).
- **Edge Cases:**
  - Out-of-range `block` index or removed `mcq` ID: lecture still renders normally without crashing.

---

### EP-06: MCQ & Exam Practice

#### US-025 — Browse Auto-Organized MCQ Sets Inside a Module
- **Epic / Feature:** EP-06 / Module MCQ Set List
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** my module's MCQs organized by subject and cleanly named sets (e.g., `High-yield`, `Past exam 2025`, `Practice`, `Bank`, `Training`),  
  **So that** I can pick the most exam-relevant question set without decrypting raw PDF filenames.
- **Acceptance Criteria:**
  - `groupModuleQuestions()` matches questions by `moduleId` (or `lectureIds` if no `moduleId`), removes duplicate options, and excludes written-only or single-option items from MCQ quiz sessions.
  - Unplaced questions appear in a separate `Other questions` group (or module title if it is the only group).
  - `mcq-sets.js` parses English and Arabic source/subtopic names, strips noise/doctor names/file extensions, assigns kind chips (`High-yield`, `Past exam <year>`, `Practice`, `Bank`, `Training`), and sorts sets: High-yield → Past exams (newest first) → Practice (A–Z) → Bank → Training → Other.
  - Displays `No MCQs have been posted for this module.` when empty, or `Practice could not be loaded.` with a `Retry` button on error.
- **Dependencies:** `content/<semester>/mcqs.js`, `js/practice/mcq-sets.js`, `js/practice/module-practice.js`.
- **Edge Cases:**
  - Questions carrying `sameQuestionAs` (repeated across exams with reordered options) are resolved via `resolvePlacements()` before filtering, preserving each placement's ID, explanation, and citations.
  - Duplicate options differing only by trailing punctuation/case/whitespace are collapsed while keeping the copy referenced by `correctOptionId`.

#### US-026 — Build a Custom Mixed Practice Session
- **Epic / Feature:** EP-06 / Mixed Practice Builder
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student (P3),  
  **I want** to tick multiple MCQ sets across subjects in a module and launch a shuffled mixed quiz,  
  **So that** I can simulate real exam conditions across everything I've studied.
- **Acceptance Criteria:**
  - A collapsible `Mixed practice` row appears at the top of the module `MCQs` tab showing total unique question count.
  - Submitting with zero ticked topics shows inline hint `Tick at least one topic first.` and does not start a session.
  - Selected sets are deduplicated by `questionKey()`, shuffled using Fisher-Yates, and tagged with their source topic label below each question prompt.
  - A deterministic hash key (`mixed|<moduleTitle>|<count>|<hash>`) persists answers for the exact same selection in `localStorage` (with legacy key migration fallback for Semester 402).
- **Dependencies:** US-025, US-027.
- **Edge Cases:**
  - Identical question appearing in two selected sets is included only once in the shuffled session.

#### US-027 — Answer MCQs with Instant Feedback, Chunked Feed & Summary
- **Epic / Feature:** EP-06 / Quiz Feed & Results Summary
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** immediate feedback, explanations, progress tracking, a results summary, and a way to retry only the questions I got wrong,  
  **So that** I actively learn from mistakes and can finish long question banks smoothly on mobile.
- **Acceptance Criteria:**
  - Opening a set or mixed quiz hides the Library progress banner and module list, pushes `#practice` history state (so browser `Back` exits the quiz cleanly), and focuses the heading.
  - Questions load in lazy chunks of `20` via `IntersectionObserver` (`rootMargin: "800px 0px"`), falling back to full render if `IntersectionObserver` is unavailable.
  - Selecting an option locks the question, highlights correct/incorrect choices, shows `Correct.`/`Incorrect.` + explanation, reveals lecture citations if present, updates `<progress>` and `X of Y answered`, and saves answers to `localStorage` scoped by `userId` and `semester` (storing both option `id` and `text` so saved answers survive future duplicate-option cleanup).
  - If `localStorage` write fails, displays an alert banner: `Answers could not be saved on this device. Leaving this page may lose your changes.`
  - Clicking `See results` shows a score ring computed **only over scored answered questions** (avoiding misleading 0% on unfinished attempts; displays `—` if zero scored questions answered), breakdown (`Correct`, `Incorrect`, `Skipped`, and `Unscored` if > 0), `Retry missed questions` (when missed > 0), and `Practice again`.
  - `Retry missed questions` runs as a separate drill (`retrying = true`) without overwriting the main set's saved answers.
  - `Practice again` clears saved answers for that set and restarts from question 1.
  - Unscored questions (missing `correctOptionId`) show their explanation without marking correct/incorrect.
- **Dependencies:** `js/practice/practice.js`, `js/practice/module-practice.js`.
- **Edge Cases:**
  - Browser `localStorage` full/quota exceeded: warning banner appears without crashing quiz interaction.
  - Answering MCQs on Device A does NOT sync to Device B (see Missing Requirement EP-14 / US-081 and Gap G-01).

#### US-028 — Study Written / Short-Answer Questions
- **Epic / Feature:** EP-06 / Written Question Cards
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student (P3),  
  **I want** to self-test with written questions where the answer stays hidden until I reveal it,  
  **So that** I can practice essay/short-answer exams using active recall.
- **Acceptance Criteria:**
  - Questions flagged `showAsWritten` (or missing options when deep-linked) render via `renderWrittenQuestion()` as an `<article class="written-question">`.
  - Displays question prompt, optional exam badge, and a collapsed `<details>` control (`Show answer` / toggles to `Hide answer` when open).
  - Answer text resolves from `writtenAnswer`, falling back to the matching `correctOptionId` text, then `Answer unavailable.`
- **Dependencies:** US-023, US-029.
- **Edge Cases:**
  - Deep-linking directly to a written question from Search opens `exam-practice.html?semester=...&module=...&mcq=<id>` and renders the single card.

#### US-029 — Practice by Exam Stage (`Midterm`, `Final`, `By topic`) & Priority
- **Epic / Feature:** EP-06 / Exam Practice Page (`exam-practice.html`)
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student preparing for an upcoming exam (P3),  
  **I want** to filter a module's questions by exam stage (`Midterm`, `Final`, or `By topic`) and optionally show only high-priority questions,  
  **So that** I focus my limited revision time on the highest-yield exam questions.
- **Acceptance Criteria:**
  - Validates `?semester` and `?module` query params; if invalid/missing, displays `Choose a module in the Library to open Exam Practice.` or `This module could not be found in the selected semester.`
  - Displays a `Lectures` / `Exam practice` view switcher header linking back to `library.html?semester=...&module=...`.
  - Supports stage tabs (`Midterm`, `Final`, and `By topic` when configured or applicable).
  - Checking `High priority only` hides non-high-priority questions (`priority === "high"`), hiding the checkbox on the `By topic` tab.
  - Supports nested configured topic/subtopic panels (`practiceExamPanels`) and separate bank files (`separateQuestionFile`), with accessible focus management (`← Back to topics` / `← Back to subtopics`).
  - Displays importance badges (`imp⭐`–`imp⭐⭐⭐`), `past exam👑`, or custom `examBadge` labels with screen reader descriptions.
  - If no questions match, displays `No matching questions for this exam.` or `No [high-priority] <stage> questions for this module yet.`
- **Dependencies:** `content/exam-modules.js`, `content/<semester>/mcqs.js`.
- **Edge Cases:**
  - Modules with topic practice only (no `examStages` and no configured `stages`) bypass the stage switcher and render topic panels directly.

#### US-030 — Verify Question Answers with In-Page Lecture Citations
- **Epic / Feature:** EP-06 / Lecture Citation Side Panel
- **Status:** `Existing`
- **Priority:** P2
- **User Story:**  
  **As a** student reviewing an MCQ explanation (P3),  
  **I want** to click a related lecture passage citation to preview that exact spot in the lecture without leaving my quiz,  
  **So that** I can double-check the source context while keeping my place in the quiz.
- **Acceptance Criteria:**
  - Citations remain hidden until the student answers the question (revealing feedback).
  - Clicking `Open in lecture: <lectureTitle>` opens a modal `<dialog id="lecture-panel">` containing an iframe of `lecture.html?id=<lectureId>&block=<blockIndex>&embed=1`.
  - Locks body scroll (`overflow: hidden`) while open and pushes history state so browser `Back` closes the citation panel before exiting the quiz.
  - Closing via `X`, `Escape` (even when focus is inside the iframe via `postMessage`), or `Back` clears the iframe to `about:blank` and restores scroll.
- **Dependencies:** US-024 (Embedded lecture highlighting).
- **Edge Cases:**
  - Page reload while citation panel history state is active restores the citation panel from `history.state.citation`.

---

### EP-07: Weekly Schedule & Exam Dates

#### US-031 — View Weekly Timetable Filtered by Type & Student Group
- **Epic / Feature:** EP-07 / Weekly Timetable (`home.html`)
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** to view my semester's weekly schedule from Saturday through Friday, switch between Lectures, Practicals/Clinical rounds, and Exams, and filter by my student group,  
  **So that** I always know where and when my next class is.
- **Acceptance Criteria:**
  - Displays a 7-day grid (`Saturday`–`Friday`) scaled proportionally (`0.75px/min`, `9 AM`–`6 PM` default, expanding to fit early/late classes and the current-time line).
  - Segmented tabs switch between `Lectures`, the semester's custom `practicalLabel` (e.g., `Practicals` / `Clinical rounds`), and `Exams`.
  - When a schedule kind has groups, renders a group `<select>` (`Lecture group` / `Student group`), shows entries matching the selected group plus `"common"` entries, and persists the preferred group in `localStorage` per `{userId}:{semester}:{kind}`.
  - Overlapping classes automatically lay out into side-by-side lanes (`getDayLayout`) with dynamic column widths so no class card hides another.
  - Short cards (`<= 60 min`) that still overflow drop their time line cleanly (`.tight`).
  - Displays `No schedule for Semester <semester> yet.` if empty, or `No classes in this selection.` if the selected kind/group has none.
  - Clicking `schedule-loader.js` validates and normalizes entries, dropping malformed rows with a console warning rather than crashing the grid.
- **Dependencies:** `content/<semester>/schedule.js`, `js/schedule/schedule-loader.js`, `js/schedule/schedule.js`.
- **Edge Cases:**
  - Rapid semester/tab switch discards stale async loads via `loadRequest` counter and `active` flag.
  - Horizontal scroll on narrow viewports auto-scrolls to today's column when showing the current week.

#### US-032 — See Live Current-Time Indicator on Timetable
- **Epic / Feature:** EP-07 / Now-Line Indicator
- **Status:** `Existing (Partial)`
- **Priority:** P2
- **User Story:**  
  **As a** student checking my schedule during the day (P3),  
  **I want** a visual line showing the current day and time on the timetable,  
  **So that** I can immediately spot what class is happening now or starting next.
- **Acceptance Criteria:**
  - Highlights today's column header with `aria-current="date"` and renders `.now-line` at the current minute offset.
  - Updates every 60 seconds and on tab `visibilitychange`; redraws the whole grid if midnight has passed and the day column changed.
  - Only renders when `currentSchedule.semester === defaultSemester` (`"402"`).
- **Dependencies:** US-031.
- **Edge Cases:**
  - Hardcoded to `defaultSemester` (`"402"`): students in **all other 9 semesters** (`101`–`401`, `501`, `502`) never see the live current-time line even when viewing their own current week (see Gap G-05).

#### US-033 — Inspect Class Event Details & Jump to Module
- **Epic / Feature:** EP-07 / Schedule Event Detail Dialog
- **Status:** `Existing`
- **Priority:** P2
- **User Story:**  
  **As a** student (P3),  
  **I want** to tap any class block on my timetable to see full time, room location, and a direct link to that module in the Library,  
  **So that** I can quickly prepare for the upcoming lecture.
- **Acceptance Criteria:**
  - Clicking a calendar event button opens `<dialog id="schedule-event-details">` showing subject title, `<Day>, <Start>–<End>`, optional location (hidden if blank), and optional link `Open this module in the library` (`library.html?semester=<S>&module=<subjectId>`).
  - Closes cleanly with the autofocused `Close` button or `Escape`.
- **Dependencies:** US-031, US-014.
- **Edge Cases:**
  - Entries without `subjectId` hide the Library link gracefully.

#### US-034 — View Exam Schedule by Type & Exam Halls Table
- **Epic / Feature:** EP-07 / Exam Dates & Halls (`home.html` Exams Tab & `exams.html`)
- **Status:** `Existing (Partial)`
- **Priority:** P1
- **User Story:**  
  **As a** student (P3),  
  **I want** to view dated Midterm, Final, and Practical exams grouped by day—plus assigned exam halls when available—without sideways scrolling on my phone,  
  **So that** I can plan my exam revision schedule confidently.
- **Acceptance Criteria:**
  - Queries `public.exam_schedule` for the active semester ordered by `exam_date`, `id`, mapping `subject_id` to friendly titles via the semester catalog.
  - Segmented tabs switch between `Midterm`, `Final`, and `Practical`, defaulting to the first type that has at least one scheduled entry (or `Midterm` if empty).
  - Renders a two-column table (`Day` formatted like `Sat 16-1-27` with full accessible `aria-label`, and `Papers` as chips allowing multiple exams on the same day).
  - Empty tab displays `No <type> exams listed yet.`
  - Loads static `content/exams.js` to render an `Exam halls` table (`Subject` / `Hall`) beneath the schedule when the semester has hall entries (hidden otherwise).
  - `exams.html` exposes the same component as a standalone page with a `← Schedule` back link.
- **Dependencies:** `public.exam_schedule` table, `content/exams.js`, `js/exams/exams.js`, `js/exams/exam-list.js`.
- **Edge Cases:**
  - `exam-list.js` supports rendering `start`, `end`, and `hall` on individual exam chips, **but** `exam_schedule` DB table and `exam-editor.js` only store `exam_date` (no per-exam time or hall). Exam halls in `content/exams.js` currently exist only for **Semester `301`**. (See Gap G-02.)
  - `exams.html` is not linked from the main navigation or Schedule tab (see UX Gap U-05).

---

### EP-08: Updates — Assignments & Announcements

#### US-035 — Filter Updates Feed (`All`, `Assignments`, `News`)
- **Epic / Feature:** EP-08 / Updates Filter Switch (`news.html`)
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student (P3),  
  **I want** to view all updates together or filter specifically to Assignments or General Announcements with pending counts,  
  **So that** I can quickly check deadlines separately from general notices.
- **Acceptance Criteria:**
  - Renders segmented tabs: `All`, `Assignments` (with live count), and `News` (with live count).
  - Opening `news.html#news-feed` (e.g., from a general news push notification) defaults directly to the `News` tab and hides the assignments panel.
  - Tab switches animate smoothly via `enterView()`.
- **Dependencies:** US-036, US-037.
- **Edge Cases:**
  - Counts update synchronously in both the tab pills and the global nav Updates dot (`showUpdatesBadge`).

#### US-036 — Track Assignments with Cairo-Timezone Deadlines
- **Epic / Feature:** EP-08 / Assignments Tracker
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** to see upcoming, due-soon, and overdue assignments with accurate local deadlines, open attached resources, and check them off as completed,  
  **So that** I never miss a submission deadline.
- **Acceptance Criteria:**
  - Loads visible rows (`hidden = false`) from `public.assignments` for the current semester ordered by `due_date`, `title` (using a short-lived `sessionStorage` cache for instant paint).
  - Computes deadline state against **Africa/Cairo** date: `Overdue` (`date < today`), `Due soon` (`today <= date < today + 48h`), or `Upcoming`.
  - Displays deadline state badge, formatted date (`DD Mon YYYY`), optional subject name, description, and optional HTTPS resource link (`Open resource`).
  - Checking an assignment moves it into the collapsed `Completed (N)` drawer, syncs via `assignment_progress`, and shifts keyboard focus to the next remaining checkbox (or `<summary>` if list is empty).
  - Empty active state shows `All assignments completed.` (if completed items exist) or `No assignments yet.`
  - Tab `visibilitychange` recalculates deadline states (e.g., crossing midnight).
  - Load error displays `Could not load assignments.` with a `Retry` button.
- **Dependencies:** `public.assignments`, `public.assignment_progress`, `js/news/assignments.js`.
- **Edge Cases:**
  - Note: Static files `content/<semester>/assignments.js` exist in all 10 semesters, yet `js/news/assignments.js` reads **only** from Supabase `public.assignments` (see Gap G-06).
  - Assignments have **no push notification trigger** (only `news_topics` and `news_items` trigger Web Push — see Gap G-07).

#### US-037 — Read General Announcements & Mark as Read
- **Epic / Feature:** EP-08 / General Announcements Feed
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** to read general semester announcements sorted by most recently updated and move read items out of my active feed,  
  **So that** new important notices stand out immediately.
- **Acceptance Criteria:**
  - Displays `news_items` where `subjectIds` is empty/null, sorted newest-first by `updatedAt`.
  - Each item displays checkbox, title, formatted Cairo timestamp (`Updated DD Mon YYYY, HH:MM`), optional body text, and optional HTTPS link.
  - Checking an item persists to `news_progress`, moves it to the collapsed `Read announcements (N)` drawer, updates unread count + global badge, and refreshes the app icon badge (`RxPush.refreshBadge()`).
  - Empty unread state shows `All caught up.` (if read items exist) or `No general announcements yet.`
  - Deep links from push notifications (`news.html?semester=<S>&item=<id>#news-feed`) scroll to and pulse-highlight the item without auto-checking it.
  - If the DB bulletin has not been imported yet for that semester, falls back cleanly to static `content/<semester>/news.js` showing `Showing the original semester bulletin.`
- **Dependencies:** `public.news_items`, `public.news_progress`, `js/news/news.js`, `js/news/news-store.js`.
- **Edge Cases:**
  - Older databases missing `subject_ids`, `exam_scope`, `branch`, or `telegram_sheet_url` trigger graceful fallback queries without crashing (`42703` handling).
  - Load error keeps `Could not refresh news.` with inline `Retry` button.

---

### EP-09: Profile, Preferences & Legacy Progress Migration

#### US-038 — View Account Identity & Change Saved Semester
- **Epic / Feature:** EP-09 / Profile & Semester Change (`profile.html`)
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student advancing to a new semester (P3),  
  **I want** to see my profile name, photo, and current semester, and switch my default semester from a confirmation dialog,  
  **So that** RxFlow moves forward with me each term without losing my previous semester's progress.
- **Acceptance Criteria:**
  - Displays Google profile photo (with SVG fallback), `full_name` (falling back to email, then `Your profile`), and `Semester <value>` (or `not selected`).
  - Clicking `Change semester` opens `<dialog id="semester-dialog">` pre-selected with current semester and all 10 supported options.
  - Saving disables Cancel/Save/Select while calling `set_my_semester()`, preventing `Escape` cancel while in flight; on success, redirects to `dashboardUrl()`.
  - On failure, re-enables controls and shows `Your semester could not be saved. Please try again.` inside `#semester-error`.
  - Previous progress rows in Supabase remain keyed by their original `semester`, so switching back restores earlier ticks intact.
- **Dependencies:** `set_my_semester()` RPC, `js/profile.js`.
- **Edge Cases:**
  - Fresh profile fetch always runs on `profile.html` (never relies solely on the 5-minute navigation cache).

#### US-039 — Toggle Night Mode Without Flash of Light Theme
- **Epic / Feature:** EP-09 / Theme Preference
- **Status:** `Existing`
- **Priority:** P2
- **User Story:**  
  **As a** student studying late at night (P3),  
  **I want** to switch between paper (light) and night (dark) themes from either the header or Profile and have my choice stick without a bright flash on reload,  
  **So that** studying is comfortable on my eyes.
- **Acceptance Criteria:**
  - `js/core/theme-init.js` executes synchronously in `<head>` on every page to set `data-theme="night"` before first paint when `localStorage["rxflow-night-mode"] === "true"`.
  - Header toggle button (`#night-toggle`) and Profile switch (`#profile-night`) stay synchronized, updating `aria-pressed`, `aria-label`, icon (moon/sun), and `localStorage`.
  - If `localStorage` is disabled, theme still toggles smoothly for the current page session.
- **Dependencies:** `css/theme.css`, `js/core/theme-init.js`.
- **Edge Cases:**
  - Theme is device-local (`localStorage`), not synced across devices via Supabase (see Proposed US-089).

#### US-040 — Manually Check for Latest App Version
- **Epic / Feature:** EP-09 / Manual Update Check
- **Status:** `Existing`
- **Priority:** P2
- **User Story:**  
  **As a** student using an installed PWA (P3),  
  **I want** a "Check for updates" button on my Profile that reloads only when the app is reachable,  
  **So that** I can pull the latest release safely without breaking a working offline session.
- **Acceptance Criteria:**
  - Clicking `#check-updates` disables the button, displays `Checking for updates…`, and fetches `location.href` with `cache: "no-cache"` and a 10-second timeout.
  - On HTTP OK, reloads the page.
  - On network/HTTP error or timeout, does **not** reload; displays `Could not reach RxFlow. Check your connection and try again.` and re-enables the button.
- **Dependencies:** `js/profile.js`.
- **Edge Cases:**
  - Double-tap prevented by immediate `button.disabled = true`.

#### US-041 — Import Legacy Browser-Wide Study Progress
- **Epic / Feature:** EP-09 / Legacy Progress Migration
- **Status:** `Existing`
- **Priority:** P2
- **User Story:**  
  **As a** longtime student upgrading from an older version of RxFlow (P3),  
  **I want** to claim and import my old browser-stored lecture ticks, assignments, news ticks, and MCQ answers into my Google account,  
  **So that** I don't lose my prior study history.
- **Acceptance Criteria:**
  - `Import earlier browser progress` button stays hidden unless legacy keys exist (`rxflow-lectures`, `completed-assignments-NNN`, `completed-news-NNN`, `rxflow-mcq-answers:*`) and `rxflow-import-owner` is unset or matches the current user ID.
  - Clicking requires explicit `confirm()` naming `rxSession.user.email`.
  - Translates older standalone topic IDs found in static bulletins into `topic_progress`, imports remaining IDs into `lecture_progress`/`assignment_progress`/`news_progress` (`ignoreDuplicates: true`), merges legacy MCQ answers under `accountKey()`, stamps `profiles.migrated_at`, and deletes only unchanged legacy keys.
  - If any step fails, legacy keys remain intact, button re-enables, and status reads `Import incomplete. Your earlier data is still available. Try again.`
- **Dependencies:** `profiles.migrated_at`, progress tables, `js/profile.js`.
- **Edge Cases:**
  - Shared browser previously claimed by Account A: Account B never sees the import button (prevents cross-user claiming).
  - Unknown/corrupted semester ID in legacy payload aborts cleanly before deleting local data.

---

### EP-10: PWA Installation, Updates & Web Push Notifications

#### US-042 — Install RxFlow as an App with Platform-Specific Guidance
- **Epic / Feature:** EP-10 / PWA Install Prompt & Guide
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student visiting RxFlow in a mobile or desktop browser (P1/P3),  
  **I want** an Install button that triggers the native install prompt when supported or shows clear step-by-step instructions for my OS/browser,  
  **So that** I can launch RxFlow from my Home Screen or Dock like a native app.
- **Acceptance Criteria:**
  - `js/pwa/install.js` injects the `Install` button before `#start-btn` (landing) or `#night-toggle` (app pages) only when **not** already running in standalone mode.
  - Captures `beforeinstallprompt`; clicking triggers native prompt if available, falling back to `<dialog class="install-guide">` otherwise.
  - Shows tailored visual steps for **iOS/iPadOS Safari** (Share → Add to Home Screen → Open as Web App), **Android Chrome**, **macOS Safari** (Add to Dock), and **Desktop Chrome/Edge**.
  - On `appinstalled`, removes the Install button and closes any open install guide dialog.
  - `manifest.webmanifest` specifies `name: "RxFlow"`, `display: "standalone"`, `theme_color: "#087565"`, `192x192` and `512x512` maskable icons.
- **Dependencies:** `manifest.webmanifest`, `assets/rxflow-180.png`, `assets/rxflow-192.png`, `assets/rxflow-512.png`.
- **Edge Cases:**
  - iPadOS 13+ reporting `MacIntel` with `maxTouchPoints > 1` is correctly detected as iOS for Safari instructions.

#### US-043 — Auto-Resume Last Study Page & Notify on New Release (PWA)
- **Epic / Feature:** EP-10 / Standalone App Launch & Release Banner
- **Status:** `Existing`
- **Priority:** P2
- **User Story:**  
  **As a** student using the installed RxFlow PWA (P3),  
  **I want** reopening the app to take me straight back to the study page I was last on and alert me when a new version is deployed,  
  **So that** I lose zero time navigating on every launch and stay on the latest build.
- **Acceptance Criteria:**
  - On `index.html` inside standalone mode, `.app-starting` hides the landing screen and displays `Opening RxFlow…` (safety timeout `8000ms`).
  - Once signed in, immediately redirects to `landingDestination() || lastStudyPage() || dashboardUrl()`.
  - `trackStudyPage()` records the current whitelisted study URL (`localStorage["rxflow:last-page:<userId>"]`) on load, `pageshow`, `hashchange`, `navigation.currententrychange`, and `visibilitychange` (hidden).
  - Returning to foreground fetches `/release.json` (`cache: "no-store"`, 10s timeout). If `latest.version !== rxRelease` (and not local `__RXFLOW_RELEASE__` dev marker), displays a dismissible toast: `Update available [Refresh] [×]`.
- **Dependencies:** `stamp-release.mjs` (Vercel build), `js/core/auth.js`, `js/landing/landing.js`.
- **Edge Cases:**
  - Offline or fetch timeout during `/release.json` check fails silently without disrupting the active study session.

#### US-044 — Opt In or Out of Web Push Notifications (Prompt & Profile)
- **Epic / Feature:** EP-10 / Push Opt-In & Settings Toggle
- **Status:** `Existing (Partial)`
- **Priority:** P1
- **User Story:**  
  **As a** student (P3),  
  **I want** to enable or disable push alerts for newly covered topics, subject news, and general announcements in my semester,  
  **So that** I know immediately when something new is posted without obsessively checking group chats.
- **Acceptance Criteria:**
  - After onboarding, students without an active push binding see a one-time modal prompt (`Stay up to date` — `Maybe later` / `Enable notifications`). Dismissing snoozes the prompt for 7 days; disabling in Profile sets `"off"` so it stops re-prompting.
  - On iOS non-standalone Safari, the prompt explains `How to enable` (Add to Home Screen first) and suppresses repeats within the same session.
  - In `profile.html`, the `#profile-push` switch checks `RxPush.getState()` and surfaces accurate states/hints: `enabled`, `disabled`, `denied` (`Allow notifications in your device settings.`), `install-required`, `unsupported`, `unconfigured` (`Notifications are currently unavailable.`).
  - Enabling calls `Notification.requestPermission()` directly inside the tap call stack (Safari requirement), registers `/sw.js`, subscribes with the VAPID public key from `push_public_key()`, and calls `save_push_subscription`.
  - Disabling calls `remove_push_subscription`, unsubscribes locally, clears app badge, closes notifications, and persists `"off"`.
  - On RPC/save failure for a *new* subscription, immediately unsubscribes locally and reverts the toggle.
  - Enforces a server limit of **20 devices per account** and validates endpoint hosts strictly (FCM, Apple Web Push, Mozilla Push).
- **Dependencies:** `rx_push` schema (`20261219222641_web_push.sql`), `js/pwa/push.js`, `sw.js`.
- **Edge Cases:**
  - **Gap:** Database and `push.js` support granular category preferences (`topics`, `subject_news`, `general_news`), **but `profile.html` only provides a single all-or-nothing toggle** (see Missing Requirement EP-14 / US-082 and Gap G-08).
  - VAPID key not configured (`rx_push.config` empty): `push_public_key()` returns `null`, toggle stays disabled with `unconfigured` hint, and inserts queue no batches.

#### US-045 — Receive Batched Push Notifications, Deep-Links & App Badges
- **Epic / Feature:** EP-10 / Push Delivery Worker, Service Worker & Badging
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** subscribed student (P3),  
  **I want** multiple rapid topic additions to arrive as a single grouped notification that opens directly to the new items, with an accurate unread count on my app icon badge,  
  **So that** I'm informed promptly without notification spam.
- **Acceptance Criteria:**
  - Only **direct inserts** into `/news_topics` and `/news_items` (never `seed_news` imports or edits) enqueue push batches.
  - Rapid topic inserts in the same semester + subject batch together for **45 seconds of quiet** (capped at **3 minutes** max) before fan-out; announcements trigger immediately via `pg_net` (`instant_announcement` trigger) with `pg_cron` (`* * * * *`) handling retries and topic batches.
  - Worker (`send-push`) leases up to 10 jobs per iteration (up to 20 iterations / 35s deadline, ~200/min), re-checks semester, category preference, and non-hidden status on every lease/retry, retries transient errors with exponential backoff (up to 5 attempts), deletes `404`/`410` expired devices, and cleans batches older than 24 hours.
  - `sw.js` validates click destination URLs to **same-origin** `/library.html` or `/news.html#news-feed` only, updates `navigator.setAppBadge(count)`, reuses an existing app window when unambiguous, and collapses duplicate deliveries via stable tag `rx-<batch>`.
  - Devices registered *after* a batch was created do not receive that historical batch.
  - Client calls `get_push_badge()` on load, visibility restore, `online`, and after checking off news/topics to keep the icon badge accurate.
- **Dependencies:** `20261220000001_push_badges.sql`, `supabase/functions/send-push/`, `supabase/push-schedule.sql`, `sw.js`.
- **Edge Cases:**
  - Long topic batches truncate appended `&item=` params at `1800` chars so encrypted payloads fit mobile limits.
  - Student switches semester after a batch is queued: re-check on lease skips sending that batch to the old semester.
  - Badging API unsupported: errors swallowed silently so notifications always display.

---

### EP-11: Content Administration & Role-Based Governance

#### US-046 — Seed Initial Static Bulletin into Database (One-Time Import)
- **Epic / Feature:** EP-11 / Bulletin Migration (`seed_news`)
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** semester admin or owner (P4/P5),  
  **I want** the existing static semester bulletin imported cleanly into the database the first time I edit or import it, without triggering push spam,  
  **So that** transitioning a semester to live editing preserves all existing topics and news safely.
- **Acceptance Criteria:**
  - `news_imports` tracks which semesters have completed import; `seed_news(p_semester, p_topics, p_items)` is idempotent (second call returns immediately).
  - Enforces `is_semester_admin(p_semester)` inside Postgres (rejecting unauthorized callers with `42501`).
  - Displays an `Import missing bulletin entries` button on `news.html` when static entries haven't been imported yet, and automatically calls `ensureStored()` before any admin save/delete/reorder.
  - Because writes happen inside an RPC (`request.path` is not `/news_topics` or `/news_items`), **zero push notifications** are queued during seeding.
- **Dependencies:** `public.news_imports`, `public.seed_news()` (`admin-semester-scope.sql`).
- **Edge Cases:**
  - Two admins trigger import simultaneously: `on conflict do nothing` ensures only one runs and no duplicates are created.

#### US-047 — Add, Edit & Soft-Delete Covered Topics (Dual-Source Links)
- **Epic / Feature:** EP-11 / Covered-Topic Admin Editor
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** semester admin (P4/P5),  
  **I want** to add, edit, and delete covered topics directly inside each subject/branch/clinical section—attaching Telegram and/or Google Drive lecture and audio links,  
  **So that** my classmates see what was covered in uni immediately without waiting for code deployments.
- **Acceptance Criteria:**
  - Controls (`Add topic`, `⋯` options menu with `Edit` / `Delete` / `Reorder`) render only when `is_semester_admin(semester)` returns `true` and the bulletin table is writable.
  - Form keeps both **Telegram** (`telegramSheetUrl`, `telegramUrl`) and **Google Drive** (`sheetUrl`, `audioUrl`) panels mounted so toggling between source tabs preserves unsaved drafts; reveals invalid URL fields before reporting HTML5 validity errors.
  - Requires a non-empty title and a valid section `subjectId`.
  - Editing preserves hidden metadata (`examScope`, extra links) that the simplified form doesn't expose.
  - Updating an existing topic uses `.update()` without overwriting `position` (preventing clobbering a concurrent reorder); only inserts assign `position`.
  - Deleting asks for `confirm()` and performs a **soft delete** (`hidden = true`) so accidental deletes remain recoverable in the database.
  - Every insert/update records `(entity, entry_id, edited_at, editor)` in `private.news_edits` and clears public `updated_by`.
- **Dependencies:** `public.news_topics`, `private.news_edits`, `js/news/news-admin.js`, `js/news/news-store.js`.
- **Edge Cases:**
  - Popup menu detects container/viewport clipping and flips upward (`menu-up`) when near the bottom edge of a module card.
  - Database missing `telegram_sheet_url` column: saving both Drive and Telegram lecture links throws a clear message keeping form drafts intact.

#### US-048 — Reorder Covered Topics via Drag-and-Drop or Keyboard
- **Epic / Feature:** EP-11 / Accessible Topic Reordering
- **Status:** `Existing`
- **Priority:** P2
- **User Story:**  
  **As a** semester admin (P4/P5),  
  **I want** to drag covered topics—or move them with my keyboard—to match the actual order lectures were delivered,  
  **So that** students follow the syllabus chronologically.
- **Acceptance Criteria:**
  - Available in sections with `>= 2` topics via `Reorder` in the topic `⋯` menu (enables `.reorder-mode` with visible `.topic-grip` handles and a `Done` button).
  - Supports **pointer drag** (with auto-scroll near top/bottom viewport edges) and **keyboard mode** (`Space`/`Enter` to grab, `ArrowUp`/`ArrowDown`/`Home`/`End` to move, `Space`/`Enter` to save, `Escape` to cancel) with live screen reader announcements.
  - Calls RPC `reorder_topics(p_semester, p_original_ids, p_ordered_ids, p_snapshot)` under a `share row exclusive` lock.
  - Validates exact permutation and snapshot match; if another admin edited/added/reordered topics concurrently, returns `PT409`, reverts DOM order, and alerts `Order not saved. Topics changed. Refresh and try again.`
  - Resolves tied `position` slots deterministically in original read order before applying the swap.
- **Dependencies:** `20261221000001_reorder_topics.sql`, `js/news/topic-reorder.js`.
- **Edge Cases:**
  - Window blur, resize, or `pointercancel` cancels an active drag cleanly without committing partial state.
  - Dropping in the same slot makes no RPC request and announces `Order unchanged.`

#### US-049 — Add, Edit & Soft-Delete Subject News & General Announcements
- **Epic / Feature:** EP-11 / News & Announcements Admin Editor
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** semester admin (P4/P5),  
  **I want** to post, edit, and remove both general semester announcements and multi-subject course news,  
  **So that** important updates reach the exact students affected.
- **Acceptance Criteria:**
  - On `news.html`, admins see `+ Add` and `⋯` (`Edit`/`Delete`) for **general announcements** (`subjectIds: []`).
  - Inside a module's `News` tab on `library.html`, admins see `Add subject news` with checkboxes for the module's subjects (requires at least 1 selected).
  - Editing a cross-module announcement displays a notice (`This announcement also appears in other modules. Changes apply everywhere.`) and preserves `otherSubjects` outside the current module so tags are never silently dropped.
  - Deleting confirms and soft-deletes (`hidden = true`).
  - New direct inserts trigger Web Push delivery (US-045); edits and soft deletes do not re-trigger pushes.
- **Dependencies:** `public.news_items`, `js/news/news-admin.js`.
- **Edge Cases:**
  - Database missing `subject_ids` column: disables module subject-news creation with hint `Subject news requires the database update for subject tags.`

#### US-050 — Add, Edit & Soft-Delete Assignments
- **Epic / Feature:** EP-11 / Assignments Admin Editor
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** semester admin (P4/P5),  
  **I want** to create, edit, and remove assignments with Cairo due dates, optional subject tags, descriptions, and HTTPS links,  
  **So that** classmates always have an accurate deadline list.
- **Acceptance Criteria:**
  - Admins see `+ Add` in the Assignments panel heading on `news.html` and `⋯` (`Edit`/`Delete`) per assignment row.
  - Validates required `title` (non-empty trimmed) and `dueDate` (`date` input), plus optional HTTPS-only `link` (`pattern="https://.+"`, mirrored by DB check constraint).
  - Editing an assignment whose `subject_id` is absent from the current catalog preserves that value as a `<select>` option.
  - Deleting asks confirmation (`Remove "<title>" for everyone?`) and sets `hidden = true`.
  - Reloads assignment rows and refreshes the global badge immediately after saving.
- **Dependencies:** `public.assignments`, `js/news/assignments.js`.
- **Edge Cases:**
  - Post-save reload failure still informs admin: `Assignment saved. Reload to refresh the list.`

#### US-051 — Add, Edit & Delete Exam Dates
- **Epic / Feature:** EP-11 / Exam Schedule Admin Editor
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** semester admin (P4/P5),  
  **I want** to add, update, and delete Midterm, Final, and Practical exam dates for modules in my semester,  
  **So that** the exam table and Library countdown badges stay accurate whenever the faculty announces or shifts dates.
- **Acceptance Criteria:**
  - `+ Add exam` button and per-chip `Edit` / `Delete` actions load lazily (`import("./exam-editor.js")`) only when `is_semester_admin(semester)` returns `true`.
  - Modal validates required `course` (top-level modules/subjects, excluding `reference-books`), `examType` (`midterm`/`final`/`practical`), and `date`.
  - Handles PostgreSQL errors explicitly: `23505` duplicate → `This exam is already scheduled for that day.`; `42501` unauthorized → `Admin access is required to change exam dates.`; missing row on update/delete → marks error `stale`, reloads exam list, and displays `This exam was already removed. The list has been refreshed.`
  - Saving switches the active tab to the saved exam's type.
  - Delete requires `confirm()` naming subject, type, and date.
- **Dependencies:** `public.exam_schedule`, `js/exams/exam-editor.js`, `js/exams/exam-data.js`.
- **Edge Cases:**
  - Older subject-based exam entries remain readable in the table via `names` map even though the editor dropdown only offers current top-level courses.

#### US-052 — Manage Semester Admins Allowlist (Owner Only)
- **Epic / Feature:** EP-11 / Admins Management Panel
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As the** site owner (P5),  
  **I want** a dedicated Admins panel to grant or revoke admin access by Google email and scope each admin to a specific semester or every semester,  
  **So that** I can delegate content maintenance safely without exposing other cohorts' data.
- **Acceptance Criteria:**
  - Collapsed `Admins` panel appends to `news.html` only when both `rxOwnerReady` (`is_site_owner()`) and admin editor load.
  - Lists every row from `public.site_admins` with email, scope label (`Every semester` or `Semester <code>`), and `Remove` button (the owner row shows an `Owner` tag and **cannot** be removed in UI or DB RLS).
  - Add form validates email format, normalizes to lowercase, defaults scope `<select>` to the current semester (or `Every semester`), and inserts `{ email, semesters, added_by }`.
  - Duplicate email (`23505`) displays `That email is already an admin.`
  - Removal requires confirmation and deletes immediately.
- **Dependencies:** `public.site_admins`, `is_site_owner()`, `admin-semester-scope.sql`.
- **Edge Cases:**
  - Database `semesters text[]` supports multiple semesters per admin (e.g., `['401', '402']`), **but the UI `<select>` only lets the owner pick either ONE semester or `Every semester`** (see UX Gap U-03).
  - Owner email is hardcoded in SQL (`rx_owner_email()`); changing ownership requires a SQL migration (see Gap G-09).

---

### EP-12: Error Handling, Resilience & Responsive / Accessible UX

#### US-053 — Graceful Loading States & Recoverable Failures
- **Epic / Feature:** EP-12 / Skeletons & Retry Controls
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student on an unstable campus or mobile network (P3),  
  **I want** clear loading placeholders and inline Retry buttons whenever data fails to fetch,  
  **So that** the app never looks broken, blank, or frozen.
- **Acceptance Criteria:**
  - Skeleton placeholders render for Library modules, progress bar, schedule, exam list, lecture reader, news feed, and assignments while loading.
  - `showRetry()` removes stale `.skeleton`/`.module-skeleton` nodes, hides empty module lists, removes `aria-busy`, and displays a `role="alert"` message with a `Retry` button.
  - Failed progress syncs show a dismiss-free `#progress-<kind>` status banner with a `Retry` button at the top of `<main>` while preserving pending ticks locally.
  - Individual module sections (`progress`, `MCQs`, `schedule`, `exams`, `assignments`, `news`, `search`) degrade and offer independent retry without crashing sibling features.
- **Dependencies:** `js/core/auth.js`, `js/shared/page-utils.js`, `js/progress/progress.js`.
- **Edge Cases:**
  - If JavaScript is disabled on `lecture.html`, `<noscript>` shows `Enable JavaScript to read this lecture.` (Note: other pages lack `<noscript>` fallbacks — see Gap G-10.)

#### US-054 — Full Mobile & Responsive Usability
- **Epic / Feature:** EP-12 / Responsive Layouts (`350px` to Desktop)
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** medical student primarily using a smartphone (P3),  
  **I want** every page, navigation bar, timetable, topic list, exam table, and quiz to fit comfortably on small screens with proper touch targets and safe-area spacing,  
  **So that** I can study on the go without pinched text or horizontal overflow.
- **Acceptance Criteria:**
  - `<meta name="viewport" content="width=device-width, initial-scale=1">` is present on all HTML pages (with `viewport-fit=cover` on `ahmed.html`).
  - Navigation shifts from desktop top bar (`>= 1040px`) to a fixed bottom dock (`<= 1039px`) with `env(safe-area-inset-bottom)` clearance on `<main>`.
  - Library module headers reflow grid layout at `<= 760px` (compact `46px` progress ring, stacked exam countdown badge); module tab labels shrink cleanly down to `<= 560px`.
  - Panorama banners scale headings and hide decorative campus SVG on narrow phones (`<= 535px`) so text stays legible.
  - Exam tables remain strictly two columns on phones (no sideways scroll); wide lecture figures scroll horizontally within their own container; the weekly timetable scrolls horizontally while auto-centering today.
  - Covered-topic sidebar collapses into a native `<select>` picker on smaller viewports.
  - Minimum comfortable touch sizes and coarse-pointer CSS adjustments apply (`@media (pointer: coarse)`).
- **Dependencies:** `css/rxflow.css`, `css/tracker.css`, `css/exams.css`, `css/style.css`, `css/landing.css`, `css/install.css`, `css/creator.css`.
- **Edge Cases:**
  - Very narrow phones (`350px`–`380px`): dedicated CSS breakpoints prevent button wrapping overflow on landing, creator, schedule controls, and install dialogs.

#### US-055 — Accessible Keyboard Navigation, ARIA & Reduced Motion
- **Epic / Feature:** EP-12 / Accessibility & Motion Preferences
- **Status:** `Existing`
- **Priority:** P1
- **User Story:**  
  **As a** student using a keyboard, screen reader, or reduced-motion OS setting (P3),  
  **I want** logical focus order, descriptive labels, live status announcements, skip links, and respect for reduced-motion preferences,  
  **So that** RxFlow is usable and comfortable regardless of how I interact with my device.
- **Acceptance Criteria:**
  - Skip links (`Skip to content` / `Skip to profile`) sit at the top of pages.
  - Screen-reader-only live regions (`role="status"`, `aria-live="polite"`) announce search counts/selection, loading states, admin save statuses, quiz feedback, and drag-and-drop reorder positions.
  - Active tabs, pages, and today's calendar column use `aria-current` / `aria-pressed`; disclosures use native `<details>`/`<summary>`; modals use native `<dialog>` with focus trapping and `Escape` close.
  - `@media (prefers-reduced-motion: reduce)` and `matchMedia("(prefers-reduced-motion: no-preference)")` gate tab slides, section transitions, milestone confetti/particles, hero GSAP/WebGL animations, and card bounce animations.
  - `@media (forced-colors: none)` preserves contrast safety in high-contrast OS modes.
- **Dependencies:** All UI modules and CSS stylesheets.
- **Edge Cases:**
  - Topic reorder returns focus to the moved grip button after DOM re-render so keyboard users don't lose place.

---

### EP-13: Security, Authorization & Data Integrity

#### US-056 — Isolate User Data via Row-Level Security (RLS)
- **Epic / Feature:** EP-13 / Database RLS & Restricted Browser Grants
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** my profile, completed lectures, covered topics, assignment ticks, and read announcements strictly isolated to my authenticated account,  
  **So that** no other user can read, modify, or delete my personal study data.
- **Acceptance Criteria:**
  - RLS is enabled on every public table (`profiles`, `lecture_progress`, `assignment_progress`, `topic_progress`, `news_progress`, `news_topics`, `news_items`, `news_imports`, `assignments`, `exam_schedule`, `site_admins`) and all `rx_push` tables.
  - Progress tables enforce `auth.uid() = user_id` for all reads/writes/deletes.
  - `profiles` allows read/insert/update only for `auth.uid() = id`, and initial inserts require `semester is null`.
  - `restrict-browser-access.sql` revokes default privileges and grants minimum required verbs (`anon` may only `SELECT` non-hidden `news_items` and `news_topics`; `assignments`, `exam_schedule`, `profiles`, progress tables, and RPCs require `authenticated`).
  - `rx_push` schema is unexposed from the Data API; internal helper functions (`rx_owner_email`, `handle_new_user`, `guard_profile_semester`) are revoked from `public`, `anon`, and `authenticated`.
- **Dependencies:** `supabase/schema.sql`, `restrict-browser-access.sql`, `topic-progress.sql`, `news-progress.sql`.
- **Edge Cases:**
  - Even though `SUPABASE_ANON_KEY` is public in `supabase-client.js`, unauthorized writes/reads are blocked by Postgres RLS.

#### US-057 — Enforce Semester-Scoped Admin Rights & Protected Mutations
- **Epic / Feature:** EP-13 / Server-Side Admin Scoping & Audit Logging
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As the** site owner (P5),  
  **I want** every admin permission, semester change, and audit record enforced strictly in PostgreSQL—never just in client JS—  
  **So that** a malicious user or a Semester 401 admin cannot tamper with Semester 402 data or spoof edit history.
- **Acceptance Criteria:**
  - `is_semester_admin(p_semester)` governs RLS `using` + `with check` on `news_topics`, `news_items`, `assignments`, `news_imports`, `exam_schedule`, and inside `seed_news()` and `reorder_topics()`. A `401`-scoped admin receives `42501` if attempting to write a `402` row.
  - Legacy `is_site_admin()` ("admin anywhere") function is dropped.
  - Direct REST `UPDATE profiles SET semester = ...` is blocked by trigger `guard_profile_semester` unless executed through `set_my_semester()` (which validates the 10 allowed values and sets transaction-local `rxflow.semester_write = 'on'`).
  - Trigger `private.record_news_editor()` captures editor JWT email into RLS-locked `private.news_edits` and scrubs public `updated_by` to `null`.
  - `site_admins` deletions are restricted to `is_site_owner()` and forbid removing the owner's own email (comparing against signed JWT email claim).
- **Dependencies:** `admin-semester-scope.sql`, `owner-only-semester.sql`, `news-admin.sql`, `restrict-browser-access.sql`.
- **Edge Cases:**
  - `public.exam_schedule` deletes are hard deletes (unlike soft-deleted `news_topics`, `news_items`, `assignments` — see Consistency Note in Section 6).

#### US-058 — Secure External Links, OAuth Redirects & Push Worker Auth
- **Epic / Feature:** EP-13 / Client & Edge Security Controls
- **Status:** `Existing`
- **Priority:** P0
- **User Story:**  
  **As a** student (P3),  
  **I want** links, redirects, notifications, and background push triggers validated against strict allowlists,  
  **So that** I'm protected from phishing links, open redirects, cross-account push leaks, and unauthorized notification blasts.
- **Acceptance Criteria:**
  - `externalLink()` permits only `https:` URLs (invalid or `javascript:`/`http:` URLs degrade to plain text).
  - `studyDestination()` and `sw.js`'s `destination()` strictly restrict redirects and notification click URLs to same-origin allowlisted paths.
  - Push subscriptions validate HTTPS provider host regex (`fcm.googleapis.com`, `web.push.apple.com`, `updates.push.services.mozilla.com`), key shapes (`p256dh`, `auth`), and max length `2048`; one endpoint cannot be overwritten by a different user ID.
  - `send-push` Edge Function rejects any request that is not `POST`, has a timestamp older/newer than `60s`, or fails constant-time `timingSafeEqual` HMAC-SHA256 verification using `PUSH_CRON_TOKEN` (`>= 32` chars).
  - Push worker uses `redirect: "manual"` and `8s` timeout to prevent SSRF/redirect abuse.
  - DOM rendering uses `textContent` / `createTextElement` for all untrusted user/content strings, preventing XSS (only fixed static SVG icons/templates use `innerHTML`).
- **Dependencies:** `js/shared/content-utils.js`, `js/news/bulletin.js`, `sw.js`, `supabase/functions/send-push/index.ts`.
- **Edge Cases:**
  - External images/avatars set `referrerPolicy="no-referrer"` to avoid leaking study URLs to third parties.

---

### EP-14: Proposed & Missing-Gap Backlog Items

> **Important:** The stories below do **NOT** exist in the current codebase. They are strictly separated and tagged **`Missing`** (incomplete wiring or architectural gaps inside existing features) or **`Proposed`** (high-value enhancements derived from product analysis).

#### US-059 — Cloud-Sync MCQ Answers & Quiz History Across Devices
- **Epic / Feature:** EP-14 / Cross-Device Practice Sync
- **Status:** `Missing`
- **Priority:** P1
- **User Story:**  
  **As a** student studying on both phone and laptop (P3),  
  **I want** my MCQ answers and missed questions synced to my Supabase account instead of only `localStorage`,  
  **So that** I can start a question bank on my laptop and finish it on my phone without losing progress.
- **Acceptance Criteria:**
  - New `mcq_progress` (or `quiz_attempts`) table with RLS (`auth.uid() = user_id`), keyed by `(user_id, question_id)`.
  - Uses the same optimistic pending-queue sync architecture as `progress.js` with offline fallback.
  - Existing `localStorage` answers automatically migrate on first online load.
  - Retry-missed drills remain separate or optionally store attempt counts.
- **Dependencies:** Supabase schema migration, `js/practice/module-practice.js`.
- **Edge Cases:**
  - Conflict resolution when two devices answer the same question offline (last-write-wins by `answered_at`).

#### US-060 — Expose Per-Category Push Notification Preferences in Profile
- **Epic / Feature:** EP-14 / Granular Notification Controls
- **Status:** `Missing`
- **Priority:** P1
- **User Story:**  
  **As a** subscribed student (P3),  
  **I want** separate switches in Profile for **Covered topics**, **Subject news**, and **General announcements**,  
  **So that** I can mute routine topic uploads while still getting urgent announcement alerts.
- **Acceptance Criteria:**
  - `profile.html` exposes 3 switches mapped directly to the existing `rx_push.devices.prefs` keys (`topics`, `subject_news`, `general_news`).
  - Updating any switch calls `save_push_subscription` (already supports updating `prefs` in place without exceeding the 20-device limit).
  - Unsubscribing all 3 offers or keeps master off cleanly; badge count immediately recalculates via `get_push_badge()`.
- **Dependencies:** US-044 (backend already implemented in `20261219222641_web_push.sql`).
- **Edge Cases:**
  - Disabled when master push toggle is off or browser permission is `denied`.

#### US-061 — Add Optional Start Time, End Time & Hall to Exam Schedule DB & Editor
- **Epic / Feature:** EP-14 / Rich Exam Metadata
- **Status:** `Missing`
- **Priority:** P1
- **User Story:**  
  **As a** semester admin or student (P3/P4),  
  **I want** exam start/end times and hall/room assignments stored and editable directly in RxFlow's exam schedule (not hardcoded in `content/exams.js`),  
  **So that** students see complete exam details in one place across all 10 semesters.
- **Acceptance Criteria:**
  - Migration adds nullable `start_time`, `end_time`, and `hall` columns to `public.exam_schedule` (note: `exam-list.js` already renders `start`, `end`, and `hall` on chips!).
  - `exam-editor.js` adds optional Time Range and Hall inputs with validation (`end_time > start_time`).
  - Existing exam rows without times/halls continue rendering cleanly.
  - Migrates static Semester `301` halls or retains fallback table until populated.
- **Dependencies:** US-034, US-051.
- **Edge Cases:**
  - Multiple papers on the same day sort chronologically by `start_time` (already supported by `exam-list.js`).

#### US-062 — Support Multi-Semester Scoping in the Owner's Admins Panel UI
- **Epic / Feature:** EP-14 / Multi-Semester Admin Assignment
- **Status:** `Missing`
- **Priority:** P2
- **User Story:**  
  **As the** site owner (P5),  
  **I want** to assign a single admin to multiple specific semesters (e.g., `401` and `402`) and edit an existing admin's scope without deleting and re-adding them,  
  **So that** the UI matches the `semesters text[]` database capability.
- **Acceptance Criteria:**
  - Replaces the single `<select>` in `buildAdminsPanel()` with multi-select checkboxes (plus `Every semester` toggle).
  - Adds an `Edit scope` action on existing admin rows (calling `UPDATE` with RLS policy for `is_site_owner()`).
  - Prevents empty selection (either `Every semester` or `>= 1` semester checkbox).
- **Dependencies:** US-052, new `UPDATE` RLS policy on `public.site_admins` (currently only `SELECT`/`INSERT`/`DELETE` exist!).
- **Edge Cases:**
  - Cannot edit scope to lock out the owner account.

#### US-063 — Determine Current Active Semester Dynamically Instead of Hardcoding `"402"`
- **Epic / Feature:** EP-14 / Dynamic Schedule Current-Week Detection
- **Status:** `Missing`
- **Priority:** P2
- **User Story:**  
  **As a** student in any semester `101`–`502` (P3),  
  **I want** the live current-time line on my weekly timetable to appear for *my* active semester (not just hardcoded Semester `402`),  
  **So that** every cohort gets the same real-time schedule experience.
- **Acceptance Criteria:**
  - Replaces `currentSchedule.semester === defaultSemester` check in `js/schedule/schedule.js` with `currentSchedule.semester === rxProfile?.semester` (or explicit semester active-term date range flag).
  - Updates cleanly after a student changes their semester in Profile.
- **Dependencies:** US-032.
- **Edge Cases:**
  - Viewing a previous archived semester does not display the live now-line if active-term dates are configured.

#### US-064 — Push Notifications for New Assignments & Exam Schedule Changes
- **Epic / Feature:** EP-14 / Assignment & Exam Alerts
- **Status:** `Missing`
- **Priority:** P2
- **User Story:**  
  **As a** student (P3),  
  **I want** optional push notifications when a new assignment is posted or an exam date is added/changed in my semester,  
  **So that** I never miss a newly announced deadline or shifted exam.
- **Acceptance Criteria:**
  - Extends `rx_push` triggers/categories to support `assignments` and `exams` (with deep links to `/news.html` and `/home.html?tab=exams`).
  - Controlled by matching preference toggles in Profile (US-060).
- **Dependencies:** US-045, US-060.
- **Edge Cases:**
  - Minor typo edits to an assignment description should not re-notify unless date or title change is flagged as significant.

#### US-065 — Fetch Pending Updates Count Globally on App Launch
- **Epic / Feature:** EP-14 / Fresh Navigation Updates Badge
- **Status:** `Proposed`
- **Priority:** P2
- **User Story:**  
  **As a** student opening the app directly to `library.html` or `home.html` (P3),  
  **I want** the Updates dot badge to reflect real unread announcements and incomplete assignments immediately without having to visit `news.html` first,  
  **So that** I notice new assignments even on a brand-new browser session.
- **Acceptance Criteria:**
  - Lightweight head/RPC count query returns `{ unread_news, pending_assignments }` for `(user, semester)` once per session/visibility resume (with short TTL cache).
  - Updates `#header`/bottom-dock badge immediately across all pages.
- **Dependencies:** US-009, US-036, US-037.
- **Edge Cases:**
  - Fails silently offline, keeping last cached badge count.

#### US-066 — Add True Offline Reading Cache via Service Worker
- **Epic / Feature:** EP-14 / Offline Study Mode
- **Status:** `Proposed`
- **Priority:** P2
- **User Story:**  
  **As a** medical student studying in areas with poor reception (P3),  
  **I want** the app shell and lectures/MCQs I've recently opened to remain readable offline,  
  **So that** dropped Wi-Fi or cellular signal never interrupts a study session.
- **Acceptance Criteria:**
  - Extends `sw.js` (currently push-only, zero caching!) with versioned static shell caching + opt-in "Save for offline" or stale-while-revalidate caching for opened lecture JS/assets/catalogs.
  - Shows a subtle offline indicator when serving cached content.
  - Preserves push handling and release update detection (`/release.json` stays network-only).
- **Dependencies:** `sw.js`, `stamp-release.mjs`.
- **Edge Cases:**
  - Storage eviction handling on iOS Safari; exclude Supabase auth/private responses from shared caches and clear user-specific caches on sign-out.

#### US-067 — Add In-App Search Inside a Lecture & Filter/Bookmark Controls
- **Epic / Feature:** EP-14 / Lecture Bookmarks & Find-in-Lecture
- **Status:** `Proposed`
- **Priority:** P3
- **User Story:**  
  **As a** student revising dense PDFs/lectures (P3),  
  **I want** to bookmark tricky lectures or flag hard MCQs for later review,  
  **So that** I can build a focused pre-exam weak-spots list.
- **Acceptance Criteria:**
  - New `bookmarks` / `flagged_mcqs` table with RLS per user.
  - Toggle button on lecture header and MCQ cards; quick filter chip in Library / Exam Practice to view only flagged items.
- **Dependencies:** US-022, US-027.
- **Edge Cases:**
  - Preserved across semester switches and device logins.

#### US-068 — Add Admin Trash / Restore UI for Soft-Deleted Content & Audit History
- **Epic / Feature:** EP-14 / Content Recovery & Edit History UI
- **Status:** `Proposed`
- **Priority:** P3
- **User Story:**  
  **As a** semester admin or owner (P4/P5),  
  **I want** an in-app way to view and restore recently deleted (`hidden = true`) topics, news, and assignments—and see who last edited each item,  
  **So that** accidental deletions can be fixed immediately without SQL editor access.
- **Acceptance Criteria:**
  - Collapsed `Recently deleted` / `History` admin section queries `hidden = true` rows (requires RLS update to permit admins to `SELECT` hidden rows) and `private.news_edits` via an owner/admin-scoped RPC.
  - `Restore` button flips `hidden = false` without re-triggering push notifications.
  - Also consider switching `exam_schedule` deletes to soft-delete (`hidden`) for consistency with all other content tables.
- **Dependencies:** US-047, US-049, US-050, US-051, `private.news_edits`.
- **Edge Cases:**
  - Restoring a topic assigns it safely at the end of its section if its original slot collided.

#### US-069 — Self-Service Data Export & Account Deletion
- **Epic / Feature:** EP-14 / Privacy & Account Management
- **Status:** `Proposed`
- **Priority:** P2
- **User Story:**  
  **As a** student (P3),  
  **I want** to export my study progress and delete my RxFlow account from Profile if I choose to stop using it,  
  **So that** I retain control over my personal data.
- **Acceptance Criteria:**
  - Profile adds `Export my progress (JSON)` (downloads `profiles`, `lecture_progress`, `topic_progress`, `assignment_progress`, `news_progress`, plus local MCQ answers).
  - Profile adds `Delete account` with typed confirmation that calls a secure Edge Function to delete `auth.users` (cascading all progress, profile, and `rx_push.devices` rows) and clears local storage.
- **Dependencies:** Supabase Edge Function with service role, `profile.html`.
- **Edge Cases:**
  - Site owner cannot accidentally delete their own account without transferring ownership first.

#### US-070 — Add Unified Navigation Link to Exam Schedule (`home.html?tab=exams` / `exams.html`)
- **Epic / Feature:** EP-14 / Exam Schedule Discoverability
- **Status:** `Proposed`
- **Priority:** P2
- **User Story:**  
  **As a** student seeing an exam countdown badge in Library (P3),  
  **I want** clicking the countdown badge (or a direct URL parameter on Schedule) to take me straight to the full Exam Schedule table,  
  **So that** I can inspect all upcoming dates without extra taps.
- **Acceptance Criteria:**
  - Countdown badges link to `home.html?semester=<S>&tab=exams` (or `exams.html?semester=<S>`).
  - `home.html` reads `?tab=exams` to initialize directly on the Exams tab.
  - Decide whether `exams.html` remains as a canonical redirect/alias or standalone view to eliminate redundant routes.
- **Dependencies:** US-014, US-031, US-034.
- **Edge Cases:**
  - Clicking the countdown badge inside a `<summary>` stops propagation so it doesn't inadvertently toggle the module accordion.

#### US-071 — Add In-App Privacy Policy & Terms Link + Contact/Feedback Mechanism
- **Epic / Feature:** EP-14 / Trust, Support & Bug Reporting
- **Status:** `Proposed`
- **Priority:** P3
- **User Story:**  
  **As a** student (P3),  
  **I want** a quick way to report an incorrect MCQ answer key, broken Drive link, or typo—and view a short privacy notice about Google login and push notifications,  
  **So that** content quality improves continuously and I know how my data is used.
- **Acceptance Criteria:**
  - Subtle `Report issue` link on MCQ cards and lecture reader opening a lightweight dialog (or prefilled form/Supabase `reports` table) capturing `semester`, `lectureId`/`questionId`, and note.
  - Footer/Profile links to a concise Privacy Policy explaining Google metadata stored (`full_name`, `avatar_url`, `email`), progress syncing, and push endpoints.
- **Dependencies:** `profile.html`, `js/practice/practice.js`, `js/library/lecture.js`.
- **Edge Cases:**
  - Rate-limit reports per user to prevent spam.

#### US-072 — Add Automated End-to-End Smoke Tests & Content Integrity Checks
- **Epic / Feature:** EP-14 / Quality & Release Reliability
- **Status:** `Proposed`
- **Priority:** P2
- **User Story:**  
  **As a** product maintainer (P5),  
  **I want** automated verification of broken lecture links, missing MCQ keys, invalid schedule times, and core Playwright smoke flows before deploying,  
  **So that** students never hit dead links or broken releases before an exam.
- **Acceptance Criteria:**
  - Node script validates all 10 semesters' `catalog.js`, `lecture-aliases.json`, `mcqs.js`, `schedule.js`, `news.js`, `infographics.js`, `youtube.js`, and `search-index.js` references (zero dangling IDs, valid HTTPS URLs, valid time ranges).
  - Playwright E2E covers sign-in stub, onboarding, Library progress toggle, lecture reader, MCQ quiz + summary, schedule switching, and mobile viewport layout.
  - Add Deno lint/check CI step for `supabase/functions/send-push`.
- **Dependencies:** `package.json`, `scripts/`.
- **Edge Cases:**
  - Notice `.playwright-mcp/` already exists locally as a scratch folder — formalizing tests removes manual regression risk.

#### US-073 — Unify Static Assignments Seeding vs Live Supabase Table
- **Epic / Feature:** EP-14 / Assignments Data Consistency
- **Status:** `Missing`
- **Priority:** P2
- **User Story:**  
  **As a** student or semester admin (P3/P4),  
  **I want** any static `content/<semester>/assignments.js` entries to either be imported into Supabase `public.assignments` or removed so there isn't a stale dual source of truth,  
  **So that** assignment data never looks missing in semesters that already have static files.
- **Acceptance Criteria:**
  - Audit all 10 `content/<semester>/assignments.js` files vs `public.assignments`.
  - Either extend `seed_news` (or run a one-time import) for non-empty static assignment files, or remove unused static assignment files and document Supabase as the single source of truth.
- **Dependencies:** US-036, US-046.
- **Edge Cases:**
  - Preserves existing `assignment_progress` IDs with `on conflict (id) do nothing`.

#### US-074 — Expand Rich Content Parity (YouTube, Infographics, Exam Practice) Across Semesters
- **Epic / Feature:** EP-14 / Cross-Semester Content Completeness
- **Status:** `Proposed`
- **Priority:** P2
- **User Story:**  
  **As a** student in Semesters `302`, `401`, `402`, `501`, or `502` (P3),  
  **I want** the same level of curated YouTube playlists, infographics, exam practice modules, and exam halls as earlier semesters,  
  **So that** my cohort gets full value from every tab in RxFlow.
- **Acceptance Criteria:**
  - Prioritized content backlog per semester based on the matrix in Section 7.
  - Hide empty `Images` tab (or label it clearly) when a semester has zero infographics files configured, avoiding repeated empty tabs across every module.
- **Dependencies:** Content pipeline, `content/exam-modules.js`, `content/exams.js`.
- **Edge Cases:**
  - Hiding empty tabs must preserve deep-link stability if infographics are added later.

#### US-075 — Reconcile `lecture_progress` vs `topic_progress` UX Clarity
- **Epic / Feature:** EP-14 / Progress Model Clarity
- **Status:** `Proposed`
- **Priority:** P3
- **User Story:**  
  **As a** student checking off a lecture inside the `Lectures` tab or `lecture.html` (P3),  
  **I want** to understand why the module's percentage ring only updates from `Covered in uni` ticks—or have linked lecture/topic checkboxes clearly connected,  
  **So that** checking off a lecture never feels like "my progress didn't save."
- **Acceptance Criteria:**
  - Either clearly label the module ring & Library banner (`Covered topics progress`) with distinct tooltip/copy from reading checkmarks (`Read`), **or** offer an explicit linked-sync toggle when a topic references a `lectureId`.
- **Dependencies:** US-016, US-020, US-022.
- **Edge Cases:**
  - Preserve standalone topics (no `lectureId`) and YouTube video IDs (`yt:*`) unaffected.

---

## 6. Missing Requirements, Technical Debt & UX Gaps

The following gaps were discovered directly by inspecting the codebase, SQL migrations, and static content across all 10 semesters:

### Critical / High-Impact Functional Gaps

| ID | Gap | Evidence in Codebase | Impact | Linked Story |
| :--- | :--- | :--- | :--- | :--- |
| **G-01** | **MCQ answers are NOT synced to the cloud** | `js/practice/module-practice.js` stores all quiz answers solely in `localStorage` (`rxflow:<uid>:<sem>:answers:<key>`). | Students switching between phone and laptop lose all quiz progress; clearing browser data wipes answers. | US-059 |
| **G-02** | **Exam times & halls cannot be stored or edited in DB** | `exam-list.js` renders `exam.start`, `exam.end`, `exam.hall`, yet `20261221000002_exam_schedule.sql` & `exam-editor.js` only support `(semester, subject_id, exam_type, exam_date)`. Static `examHalls` exists only for `301`. | Students can't see exam times or rooms in the app for 9/10 semesters; admins can't maintain them. | US-061 |
| **G-03** | **Uneven semester content parity** | `infographics.js` exists only in `402`. `youtube.js` exists only in `101`–`301`. `examModules` is empty for `401` and `502`. | Students in several semesters open tabs (`Images`, etc.) that are permanently empty across every module. | US-074 |
| **G-04** | **No live global fetch for Updates nav badge** | `showUpdatesBadge()` only reads `sessionStorage`; counts refresh only after visiting `news.html`. | Returning users opening `library.html` or `home.html` directly won't see a fresh dot for new announcements/assignments. | US-065 |
| **G-05** | **Timetable "now-line" hardcoded to Semester `402`** | `js/schedule/schedule.js` line 62: `return Boolean(currentSchedule) && currentSchedule.semester === defaultSemester;` | Live current-time line never appears for Semesters `101`–`401`, `501`, or `502`. | US-063 |
| **G-06** | **Unused static `assignments.js` files across all 10 semesters** | `content/<sem>/assignments.js` exist in `101`–`502`, while `js/news/assignments.js` queries only Supabase `public.assignments`. | Risk of confusion or silently stale static data never reaching students. | US-073 |
| **G-07** | **No push notifications for Assignments or Exam dates** | `rx_push.enqueue()` triggers only on `public.news_topics` and `public.news_items`. | New deadlines and changed exam dates do not notify subscribed students. | US-064 |
| **G-08** | **Per-category push preferences missing in Profile UI** | `rx_push.devices.prefs` & `push.js` support `topics`, `subject_news`, `general_news`, but `profile.html` exposes only one on/off checkbox. | Users cannot mute high-frequency topic updates while keeping urgent announcements on. | US-060 |
| **G-09** | **Hardcoded owner & initial admin emails in SQL** | `news-admin.sql` hardcodes owner email `'01030469634ee@gmail.com'`; `admin-semester-scope.sql` hardcodes `'harhashm43@gmail.com'`. | Changing owner requires manual SQL edits across migrations; committing personal emails in repo increases privacy exposure. | — |
| **G-10** | **No Service Worker offline caching** | `sw.js` line 1: *"Push only. Leave page and data requests to the network."* | Installed PWA does not load pages, lectures, or MCQs offline; also lacks `<noscript>` fallbacks outside `lecture.html`. | US-066 |
| **G-11** | **Inconsistent delete semantics on `exam_schedule`** | `news_topics`, `news_items`, and `assignments` soft-delete (`hidden = true`), whereas `exam_schedule` performs a hard `DELETE` and has no edit audit log (`private.news_edits`). | Accidental exam deletion is permanent and unattributed. | US-068 |
| **G-12** | **No account deletion, data export, privacy policy, or issue-report flow** | Absent from `profile.html`, `index.html`, and study views. | Basic privacy/GDPR hygiene and student MCQ error-reporting loop are missing. | US-069, US-071 |

### UX & Consistency Gaps

| ID | UX Gap | Where Observed | Recommended Action |
| :--- | :--- | :--- | :--- |
| **U-01** | **Header semester switcher hidden from students but `set_my_semester()` allows any student** | `semester-navigation.js` + `owner-only-semester.sql` | Intentional to keep students focused, but worth documenting clearly; consider allowing a quick read-only "Peek another semester" link or clearer copy in Profile. |
| **U-02** | **Dual checkbox progress confusion (`lecture_progress` vs `topic_progress`)** | `library.html`, `lecture.html` | Checking a lecture in the `Lectures` tab does **not** move the module `%` ring (which counts only `Covered in uni` topics). Add subtle clarifying microcopy or optional linked check. |
| **U-03** | **Admins panel UI cannot assign multiple specific semesters or edit an existing admin** | `js/news/news-admin.js` (`buildAdminsPanel`) | Replace single `<select>` with multi-checkboxes + `Edit scope` button and add `UPDATE` RLS policy on `site_admins`. |
| **U-04** | **Native `alert()` / `confirm()` dialogs used for destructive & error flows** | `auth.js`, `profile.js`, `news-admin.js`, `exam-editor.js`, `assignments.js`, `semester-navigation.js` | Replace with consistent in-app `<dialog>` modals/toasts for mobile polish and night-mode consistency (native OS alerts clash with night theme). |
| **U-05** | **Unlinked `exams.html` standalone route** | `exams.html` has zero incoming `<a href>` links anywhere in the app. | Either wire countdown badges directly to it, or remove duplication in favor of `home.html?tab=exams`. |
| **U-06** | **No active-quiz confirmation before leaving / tab switch in `news.html`** | `module-practice.js` saves answers so progress is safe, but `Practice again` resets all saved answers with **no confirmation dialog**. | Add a confirmation step on `Practice again` when saved answers exist. |
| **U-07** | **No written/essay search filter or MCQ filter (e.g., unanswered / wrong / past-exam only)** | `module-practice.js`, `exam-practice.js` | Students preparing before finals commonly want "Only unanswered" or "Only past exams" inside a module. |
| **U-08** | **Search returns max 8 lectures + 2 MCQs with no "Show more" pagination** | `js/search.js` line 397 | Broad searches (e.g., `"hypertension"`) silently cap results at 10 items. |
| **U-09** | **No visual indicator of quiz progress on MCQ set rows before opening them** | `module-practice.js` (`createCollectionRow`) | Rows show `"45 questions"`, not `"12/45 answered · 83%"`, even though answers are already saved in `localStorage`. |
| **U-10** | **Update banner (`release.json`) runs only in standalone PWA mode** | `js/core/auth.js` line 151 | Browser tabs left open across deployments don't receive the update toast. |
| **U-11** | **Hardcoded `402-news-incision` patch in `news-store.js` & SQL** | `news-store.js` line 55, `news-admin.sql` line 111 | One-off ID fallback left in runtime client code; clean up once DB migration is confirmed everywhere. |

### Minor Architectural / Security Observations

- **`public.news_topics` & `public.news_items` allow `anon` SELECT**, while HTML pages redirect unauthenticated users to `index.html`. If curriculum/bulletin content is intended to be strictly login-gated, `anon` SELECT should be reviewed and tightened (keep `anon` only if public read is intentional).
- **No Content Security Policy (CSP) header** configured in `vercel.json` (only CDN script SRI is set on GSAP, while Supabase JS CDN in every HTML page lacks an `integrity` SRI hash).
- **Hardcoded Supabase URL & publishable key** in `js/core/supabase-client.js` (safe by design with RLS, documented clearly in file comments).
- **Manual release test checklist in `WEB-PUSH.md`** requires `deno lint`/`deno check` and SQL test execution — adding automated CI reduces drift.
- **No automated rate-limiting or abuse checks** mentioned beyond DB constraints (e.g., 20 push devices/account, `pg_advisory_xact_lock`, 1800-char payload cap).

---

## 7. End-to-End Content Coverage Matrix by Semester

Based directly on `G:\rx_flow\content\` and `content/exam-modules.js` / `content/exams.js`:

| Semester | Catalog & Lectures | MCQs | Search Index | Schedule | Static Bulletin (`news.js`) | Static `assignments.js` *(Unused by UI)* | YouTube Playlists | Infographics | Exam Practice Modules | Static Exam Halls | Lecture Aliases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **101** | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No | 6 modules | No | Yes |
| **102** | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No | 5 modules | No | Yes |
| **201** | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No | 4 modules | No | Yes |
| **202** | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No | 3 modules | No | Yes |
| **301** | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No | 3 modules | **Yes** | Yes |
| **302** | Yes | Yes | Yes | Yes | Yes | Yes | No | No | 3 modules | No | Yes |
| **401** | Yes | Yes | Yes | Yes | Yes | Yes | No | No | **0 modules** | No | Yes |
| **402** | Yes | Yes | Yes | Yes | Yes | Yes | No | **Yes** | 2 modules | No | Yes |
| **501** | Yes | Yes | Yes | Yes | Yes | Yes | No | No | 1 module | No | No |
| **502** | Yes | Yes | Yes | Yes | Yes | Yes | No | No | **0 modules** | No | No |

---

*Recommended next step: Prioritize **EP-14 `Missing` items (US-059 through US-064)** first—starting with cloud-synced MCQ answers (US-059), per-category push preferences UI (US-060), and exam times/halls in Supabase (US-061)—alongside fixing the hardcoded `defaultSemester` now-line check (US-063) and replacing native `alert()`/`confirm()` dialogs (U-04).*
