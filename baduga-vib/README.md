# BADUGA VIB 🎧

An offline-first music player web app built with plain **HTML, CSS, and JavaScript**.
No backend, no build step — every MP3 is stored locally in the browser (IndexedDB) so
playback and downloads work fully offline once a track has been added.

## How to run

1. Unzip the folder.
2. Open `index.html` in a browser (double-click it, or use a local server like
   `npx serve .` / VS Code "Live Server" for the best experience with file inputs).
3. That's it — no npm install, no server required.

> Some browsers restrict `<input type="file">` and IndexedDB on the `file://`
> protocol. If uploads don't work, serve the folder locally, e.g.:
> `python3 -m http.server 8080` then open `http://localhost:8080`.

## Demo login

| Role  | Username | Password  |
|-------|----------|-----------|
| Admin | admin    | admin123  |
| User  | — Create your own account or tap **Continue as Guest** — |

## Folder structure

```
baduga-vib/
├── index.html          → Loading / splash screen ("BADUGA VIB")
├── login.html          → Sign in as Admin or Listener, register, or guest
├── admin.html          → Admin dashboard (add / edit / delete MP3s)
├── user.html           → Listener dashboard (browse / play / like / download)
├── settings.html       → Theme, account, playback & storage settings
├── library.html        → Colorful, color-coded master song list (admin + user)
├── css/
│   └── style.css       → Design tokens, animations, and all shared component styles
├── js/
│   ├── db.js             → IndexedDB wrapper + auth + settings helpers
│   ├── animations.js      → Per-track color hashing, stagger-in, login/logout transition overlay
│   ├── login.js           → Login / register / guest logic
│   ├── admin.js           → Add / edit / delete track logic
│   ├── user.js            → Browse, search, like, download, player logic
│   ├── library.js         → Colorful master list logic (role-aware: admin + user)
│   └── settings.js        → Theme, account, playback settings logic
├── assets/
│   └── logo.svg         → BADUGA VIB animated waveform logo
└── README.md
```

## Features

### Loading screen
- Animated "BADUGA VIB" splash with logo and progress bar.
- Auto-routes to the right dashboard if a session already exists, otherwise to login.

### Authentication
- Two roles: **Admin** and **User (Listener)**.
- Listener accounts can register, sign in, or continue as **Guest**.
- Default demo admin account is seeded automatically on first load.

### Fully responsive — PC & mobile
- The layout automatically adapts: full sidebar navigation on desktop, and on
  phones/tablets it collapses into a **hamburger menu** that slides in as an
  off-canvas drawer (tap outside or a link to close it).
- Song grids, library rows, the player bar, and settings cards all reflow and
  shrink gracefully down to small phone widths — nothing gets cut off or
  requires horizontal scrolling.

### Auto-generated cover art
- Any track added **without** a cover image automatically gets one: a
  colorful gradient tile (color-matched to that song) with its initials and a
  subtle waveform motif — the same way streaming apps auto-generate artwork
  for singles.
- Works for both the drag-and-drop batch uploader and the manual single-track
  form. You can always override it by dragging/choosing your own image.
- The **Edit track** modal (in Admin and the Library page) has a
  "✨ Auto-generate cover from title" button to regenerate fresh art any time.

### Admin panel
- **Drag & drop MP3 upload**: drag one or many files onto the drop zone — each
  is auto-named from its filename (`Artist - Title.mp3` is parsed correctly;
  otherwise the filename itself is cleaned up and title-cased), then uploaded
  one after another automatically with a live progress queue.
- **Delete MP3**: remove any track permanently, with a confirmation modal.
- **Edit track**: rename, change artist, or replace the cover — like editing a
  playlist entry on Spotify.
- Drag a cover image onto its own drop zone to attach it to a single-file upload.
- Live search/filter and one-click preview of any track before publishing.

### Listener experience
- Browse **All Songs** or **Liked Songs** in a responsive grid.
- Spotify-style bottom player bar: play/pause, next/prev, seek bar, volume,
  like button, and download button.
- **Download** any track as an actual `.mp3` file to the device.
- Everything keeps working with no internet connection once tracks are loaded.

### Library page
- A dedicated **Library** view (linked from every sidebar) lists every song as a
  single colorful row — each track gets its own deterministic accent color
  (generated from its ID, so it's always the same color for that song), shown
  as a swatch, a left accent stripe, and a subtle glow.
- Same color-coded row is used for both roles: admins get **Edit/Delete**
  actions inline, listeners get **Like/Download** — everything else (search,
  playback, queue) works exactly like the grid view.

### Animation & motion
- Branded full-screen transition overlay (matching the splash screen) plays on
  **login success** and **logout**, with a short "Welcome back…" / "See you
  soon…" message before navigating.
- Login/register card animates in with a pop + fade, and the background has a
  slow, subtle moving gradient.
- Song cards, rows, and sidebars fade/slide in with a staggered cascade instead
  of popping in all at once.
- Buttons have a soft press animation; the currently-playing track pulses its
  swatch/play icon.
- **3D effects** across every page: song cards/rows tilt in 3D toward the
  cursor, the logo does a full 3D spin on hover, and the splash/login logos
  gently float in 3D. The login card itself tilts subtly as you move the mouse.

### Settings page
- Switch **theme** (dark/light).
- Switch **accent color** (amber / teal / rose).
- Toggle **autoplay** for the queue and set a **default volume**.
- Update display name and password (for registered accounts).
- View how many tracks are stored offline; admins can clear the whole library.

## Notes for customization

- Swap `assets/logo.svg` for your own logo — it's referenced from every page.
- All colors/fonts are CSS variables in `css/style.css` under `:root`,
  `[data-theme="light"]`, and `[data-accent="..."]` — edit them to restyle instantly.
- To connect a real backend later, replace the functions in `js/db.js`
  (`BVDB`, `BVAuth`) with API calls — the rest of the app already calls through
  this single module, so no other file needs to change.
