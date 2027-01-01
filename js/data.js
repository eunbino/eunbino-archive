/* ══════════════════════════════════════════════════════════════════
   eunbino.archive — data.js
   ──────────────────────────────────────────────────────────────────
   All content lives here. Edit, save, refresh. No build step.

   • site      → handle, links, About lines
   • desk.icons→ desktop icons and their positions (0–1 fractions)
   • games     → Game folder cards (the three mini-games)
   • archive   → Archive contact sheet
   • tracks    → CD 01: 4 songs, official YouTube embeds with an
                  Apple Music / Spotify fallback (no audio hosted)
   • info      → Info window spec sheet + notes
   • contact   → Contact card
   • orbQuotes → short lines the orb says when poked
   ══════════════════════════════════════════════════════════════════ */

window.ARCHIVE_DATA = {

  site: {
    handle: "eunbino",
    domain: "eunbino.archive",
    location: "KR",
    github: "https://github.com/eunbino",
    email: "bidscope.kr@gmail.com",
    about: [
      "small web tools and notes.",
      "mostly built for myself."
    ],
    aboutTip: "double-click opens · drag moves"
  },

  /* ── Desktop icons ───────────────────────────────────────────
     Eleven classic Windows 2000 icons, lined up in two straight
     columns on the left (col 1 = items 1–6, col 2 = items 7–11).
     x / y   are CENTRE positions as fractions of the desktop area
             (1440×837 desktop → 70 px / 166 px columns, 6 rows).
     mx / my are unused on phones (the 3-column grid is CSS).
     size  → icon box on desktop (60 px) · msize → on phones (56 px).
             Classic small icons, straight, still — no float.
     Dragging saves the desktop layout to localStorage.
     pixel = true keeps the cut-out sprite crisp (image-rendering).
     app → the program that opens:
             orb     one of three gallery signals, at random
             crt01 → BSOD_TETRIS.EXE
             call  → CIPHER.EXE
             unknown → GYEOLHAP.EXE
             rules   → RULES.TXT (??? / CALL rules, ko · en) */
  desk: {
    icons: [
      { id: "work",    label: "Game",    icon: "assets/icons/work.png",    app: "work",     x: 0.04583, y: 0.07126, mx: 0.17, my: 0.07, size: 60, msize: 56, pixel: true },
      { id: "unknown", label: "???",     icon: "assets/icons/unknown.png", app: "gyeolhap", x: 0.04583, y: 0.18161, mx: 0.17, my: 0.18, size: 60, msize: 56 },
      { id: "cd",      label: "CD 01",   icon: "assets/icons/cd.png?v=20270101",      app: "cd",       x: 0.04583, y: 0.29196, mx: 0.17, my: 0.29, size: 60, msize: 56, pixel: true },
      { id: "info",    label: "Info",    icon: "assets/icons/info.png?v=20270101",    app: "info",     x: 0.04583, y: 0.40231, mx: 0.17, my: 0.40, size: 60, msize: 56, pixel: true },
      { id: "lab",     label: "Lab",     icon: "assets/icons/lab.png",     app: "lab",      x: 0.04583, y: 0.51266, mx: 0.17, my: 0.51, size: 60, msize: 56, pixel: true },
      { id: "rules",   label: "Rules",   icon: "assets/icons/rules.png?v=20270101e", app: "rules",   x: 0.04583, y: 0.62301, mx: 0.17, my: 0.62, size: 60, msize: 56 },
      { id: "contact", label: "@",       icon: "assets/icons/at.png",      app: "contact",  x: 0.11389, y: 0.07126, mx: 0.50, my: 0.07, size: 60, msize: 56, pixel: true },
      { id: "orb",     label: "orb",     icon: "assets/icons/orb.png",     app: "orb",      x: 0.11389, y: 0.18161, mx: 0.50, my: 0.18, size: 60, msize: 56, pixel: true },
      { id: "crt01",   label: "CRT 01",  icon: "assets/icons/crt01.png",  app: "tetris",   x: 0.11389, y: 0.29196, mx: 0.50, my: 0.29, size: 60, msize: 56 },
      { id: "call",    label: "CALL",    icon: "assets/icons/call.png",   app: "cipher",   x: 0.11389, y: 0.40231, mx: 0.50, my: 0.40, size: 60, msize: 56 },
      { id: "archive", label: "Archive", icon: "assets/icons/archive.gif?v=20270101e", app: "archive", x: 0.11389, y: 0.51266, mx: 0.50, my: 0.51, size: 60, msize: 56, pixel: true }
    ]
  },

  /* ── Signals (orb + gallery) ─────────────────────────────────
     Three looping gifs. `orb` rolls one at random on every open and
     loops just that one until the window is closed; the Signals
     window (Start ▸ Signals, Lab feed) pages through all three.
       src    → the animated gif
       poster → still frame shown while paused / as a thumbnail */
  gallery: [
    { id: "glitch-figure",  title: "glitch figure",  kind: "gif", src: "assets/gallery/glitch-figure.gif",  poster: "assets/gallery/glitch-figure-poster.jpg",  note: "green scan glitch · 3 s loop" },
    { id: "color-bars",     title: "color bars",     kind: "gif", src: "assets/gallery/color-bars.gif",     poster: "assets/gallery/color-bars-poster.jpg",     note: "face · bars · black · 3 s loop" },
    { id: "noise-portrait", title: "noise portrait", kind: "gif", src: "assets/gallery/noise-portrait.gif", poster: "assets/gallery/noise-portrait-poster.jpg", note: "static face · 0.24 s loop" }
  ],

  /* ── Game folder ─────────────────────────────────────────────
     The three mini-games only. Each card launches its game window.
       run   → app id opened by the card (tetris / gyeolhap / cipher)
       icon  → game icon (same sprite as the desktop shortcut)
       blurb → one-line description shown under the EXE name */
  games: [
    {
      title: "BSOD_TETRIS.EXE",
      run: "tetris",
      icon: "assets/icons/crt01.png",
      accent: "#0000E8",
      blurb: "Blue-screen binary tetris. Stack the 0s and 1s, clear lines before the system halts.",
      tags: ["keyboard", "touch", "arcade"]
    },
    {
      title: "GYEOLHAP.EXE",
      run: "gyeolhap",
      icon: "assets/icons/unknown.png",
      accent: "#008000",
      blurb: "3×3 attribute match puzzle. Find the three cards that are all-same or all-different.",
      tags: ["logic", "3×3", "brain"]
    },
    {
      title: "CIPHER.EXE",
      run: "cipher",
      icon: "assets/icons/call.png",
      accent: "#A00000",
      blurb: "4-digit security code deduction. Strike and ball clues, ten tries.",
      tags: ["deduction", "4-digit", "terminal"]
    }
  ],

  /* ── Archive contact sheet ───────────────────────────────────
     The Archive window shows the desktop icons only — the same 11
     sprites that sit on the desktop, in the desktop's row order.
     title = file name shown under the thumbnail
     kind  = png | gif · year = sprite size
     action (optional) opens the app the icon stands for. */
  archive: [
    { title: "01_game.png",    kind: "png", year: "256px", image: "assets/icons/work.png",    blurb: "controller · opens Game",        action: "work",     cta: "open Game" },
    { title: "02_at.png",      kind: "png", year: "256px", image: "assets/icons/at.png",      blurb: "smiley · opens Contact",         action: "contact",  cta: "open Contact" },
    { title: "03_unknown.png", kind: "png", year: "256px", image: "assets/icons/unknown.png", blurb: "red ??? · runs GYEOLHAP.EXE",    action: "gyeolhap", cta: "run GYEOLHAP.EXE" },
    { title: "04_orb.png",     kind: "png", year: "256px", image: "assets/icons/orb.png",     blurb: "pixel eye · opens orb",          action: "orb",      cta: "open orb" },
    { title: "05_cd.png",      kind: "png", year: "256px", image: "assets/icons/cd.png?v=20270101",      blurb: "chrome disc · opens CD 01",      action: "cd",       cta: "open CD 01" },
    { title: "06_crt01.png",   kind: "png", year: "256px", image: "assets/icons/crt01.png",   blurb: "crt monitor · BSOD_TETRIS.EXE",  action: "tetris",   cta: "run BSOD_TETRIS.EXE" },
    { title: "07_info.png",    kind: "png", year: "256px", image: "assets/icons/info.png?v=20270101",    blurb: "pixel brain · system info",      action: "info",     cta: "open Info" },
    { title: "08_call.png",    kind: "png", year: "256px", image: "assets/icons/call.png",    blurb: "flip phone · runs CIPHER.EXE",   action: "cipher",   cta: "run CIPHER.EXE" },
    { title: "09_lab.png",     kind: "png", year: "256px", image: "assets/icons/lab.png",     blurb: "crt desktop · display lab",      action: "lab",      cta: "open Lab" },
    { title: "10_archive.gif", kind: "gif", year: "192px", image: "assets/icons/archive.gif?v=20270101e", blurb: "head loop · opens Archive",   action: "archive",  cta: "open Archive" },
    { title: "11_rules.png",   kind: "png", year: "256px", image: "assets/icons/rules.png?v=20270101e",  blurb: "scientist · opens Rules",     action: "rules",    cta: "open Rules" }
  ],

  /* ── CD 01 tracks ─────────────────────────────────────────────
     Official streams only — nothing is hosted here.
       youtubeId → official YouTube video (IFrame API)
       appleId / spotifyId → fallback embeds */
  tracks: [
    {
      id: "jaakko-who-put-the-bomb",
      title: "Jaakko Eino Kalevi — Who Put the Bomb",
      meta: "Official Audio",
      sub: "Official Audio · Modern Life · 2010 · 3:52",
      youtubeId: "s0-MbFY0RG0",
      spotifyId: "6KjOnWGPQyQtNY1U8tG34u",
      links: {
        youtube: "https://www.youtube.com/watch?v=s0-MbFY0RG0",
        spotify: "https://open.spotify.com/track/6KjOnWGPQyQtNY1U8tG34u"
      }
    },
    {
      id: "daniel-caesar-shot-my-baby",
      title: "Daniel Caesar — Shot My Baby",
      meta: "Official Audio",
      sub: "Official Audio · NEVER ENOUGH · 2023 · 4:29",
      youtubeId: "N9YRjjOJeJw",
      spotifyId: "2I1ufYLNqCnkh3KetU1W4u",
      links: {
        youtube: "https://www.youtube.com/watch?v=N9YRjjOJeJw",
        spotify: "https://open.spotify.com/track/2I1ufYLNqCnkh3KetU1W4u"
      }
    },
    {
      id: "youra-poetry-book",
      title: "youra (유라) — 시집 (Poetry Book)",
      meta: "Official Audio",
      sub: "Official Audio · A side · 2025 · 3:22",
      youtubeId: "otr--Nn7cEA",
      appleId: "1802835830",
      links: {
        youtube: "https://www.youtube.com/watch?v=otr--Nn7cEA",
        apple: "https://music.apple.com/kr/album/%EC%8B%9C%EC%A7%91/1802835495?i=1802835830"
      }
    },
    {
      id: "adoy-swim",
      title: "ADOY — Swim",
      meta: "Official Audio",
      sub: "Official Audio · [VIVID] · 2019 · 3:10",
      youtubeId: "DrNfeMSr3Xg",
      appleId: "1487778081",
      links: {
        youtube: "https://www.youtube.com/watch?v=DrNfeMSr3Xg",
        apple: "https://music.apple.com/kr/album/swim/1487777724?i=1487778081"
      }
    }
  ],

  /* ── Info window ───────────────────────────────────────────── */
  info: {
    name: "eunbino.archive",
    specs: [
      ["what",   "personal web archive"],
      ["stack",  "html · css · js — no build step"],
      ["content","js/data.js"],
      ["icons",  "11 desktop icons · 256px png + 1 gif"],
      ["host",   "github pages"],
      ["source", "github.com/eunbino"]
    ],
    notes: [
      ["dec 2026", "icons cut out of photos — controller, smiley, bomb, brain, lab, crt, phone, red ???, pixel eye"],
      ["dec 2026", "cd 01: four tracks, official embeds only"],
      ["jan 2027", "archive icon → animated low-poly head loop · new rules icon (scientist) → ??? / CALL guide in ko · en"],
      ["jan 2027", "orb → one of three signals at random per open · archive → the eleven icons only"]
    ]
  },

  /* ── Contact window ────────────────────────────────────────── */
  contact: {
    heading: "Contact",
    blurb: "Email or GitHub. I check both most days.",
    note: "No form. Copy whichever address you want."
  },

  /* ── Orb lines ─────────────────────────────────────────────── */
  orbQuotes: [
    "ok",
    "still loading",
    "don't stare",
    "no signal",
    "3:14 am",
    "test",
    "hi",
    "zzz",
    "click again",
    "..."
  ]
};
