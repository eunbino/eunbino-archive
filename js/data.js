/* ══════════════════════════════════════════════════════════════════
   eunbino.archive — data.js
   ──────────────────────────────────────────────────────────────────
   All content lives here. Edit, save, refresh. No build step.

   • site      → handle, links, About lines
   • desk.icons→ desktop icons and their positions (0–1 fractions)
   • works     → Work folder cards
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
     x / y   are CENTRE positions as fractions of the desktop area
             (loose, uneven collage, straight — no tilt).
     mx / my are the phone positions as fractions of the scroll
             canvas (canvas height set in app.js: M_CANVAS).
     size  → icon pixel size on desktop · msize → on phones.
             Deliberately uneven: small 94–104 / mid 134–158 / hero 186–205.
     dur / delay / sway → each icon drifts on its own clock.
     Dragging saves the desktop layout to localStorage.
     pixel = true keeps the cut-out sprite crisp (image-rendering). */
  desk: {
    icons: [
      { id: "work",    label: "Work",    icon: "assets/icons/work.png",    app: "work",    x: 0.0833, y: 0.1487, mx: 0.269, my: 0.0750, size: 142, msize: 142, dur: 7.2, delay: 0.0, sway: 1.3, pixel: true },
      { id: "archive", label: "Archive", icon: "assets/icons/archive.png", app: "archive", x: 0.1146, y: 0.5034, mx: 0.721, my: 0.0618, size: 136, msize: 134, dur: 8.4, delay: 0.9, sway: 1.1, pixel: true },
      { id: "contact", label: "@",       icon: "assets/icons/at.png",      app: "contact", x: 0.0764, y: 0.8581, mx: 0.800, my: 0.1897, size: 104, msize: 100, dur: 6.6, delay: 1.6, sway: 1.0, pixel: true },
      { id: "orb",     label: "orb",     icon: "assets/icons/orb.png",     app: "orb",     x: 0.2500, y: 0.6980, mx: 0.621, my: 0.4449, size: 200, msize: 205, dur: 5.6, delay: 0.5, sway: 1.2, pixel: true },
      { id: "unknown", label: "???",     icon: "assets/icons/unknown.png", app: "unknown", x: 0.3333, y: 0.2174, mx: 0.154, my: 0.3853, size: 100, msize: 96,  dur: 9.1, delay: 0.4, sway: 1.5, pixel: true },
      { id: "cd",      label: "CD 01",   icon: "assets/icons/cd.png",      app: "cd",      x: 0.5833, y: 0.1602, mx: 0.264, my: 0.2353, size: 186, msize: 188, dur: 7.8, delay: 1.2, sway: 1.2, pixel: true },
      { id: "info",    label: "Info",    icon: "assets/icons/info.png",    app: "info",    x: 0.9097, y: 0.1316, mx: 0.754, my: 0.7000, size: 148, msize: 140, dur: 8.8, delay: 0.6, sway: 1.0, pixel: true },
      { id: "lab",     label: "Lab",     icon: "assets/icons/lab.png",     app: "lab",     x: 0.7778, y: 0.4577, mx: 0.305, my: 0.8000, size: 154, msize: 150, dur: 6.9, delay: 2.0, sway: 1.4, pixel: true },
      { id: "crt01",   label: "CRT 01",  icon: "assets/icons/crt01.png",  app: "crt01",   x: 0.5556, y: 0.6407, mx: 0.264, my: 0.6250, size: 158, msize: 196, dur: 8.1, delay: 1.1, sway: 1.2 },
      { id: "sky",     label: "SKY",     icon: "assets/icons/sky.png",    app: "sky",     x: 0.9300, y: 0.4200, mx: 0.746, my: 0.8551, size: 196, msize: 152, dur: 7.5, delay: 0.3, sway: 1.1 },
      { id: "call",    label: "CALL",    icon: "assets/icons/call.png",   app: "call",    x: 0.3889, y: 0.8170, mx: 0.300, my: 0.9551, size: 98,  msize: 94,  dur: 9.4, delay: 1.7, sway: 1.3 }
    ]
  },

  /* ── Motion gallery ──────────────────────────────────────────
     Played inside the viewer windows (CRT 01 · SKY · CALL · ??? · orb
     · Gallery). kind "gif" loops for real; kind "still" gets CRT
     motion (scan, tracking band, flicker) and auto-advances. */
  gallery: [
    { id: "tunnel",     title: "wireframe tunnel", kind: "gif",   src: "assets/gallery/wireframe-tunnel.gif", poster: "assets/gallery/wireframe-tunnel-poster.jpg", note: "green grid tunnel loop" },
    { id: "eye",        title: "halftone eye",     kind: "gif",   src: "assets/gallery/halftone-eye.gif",     poster: "assets/gallery/halftone-eye-poster.jpg",     note: "neon halftone eye loop" },
    { id: "escape",     title: "escape?",          kind: "still", src: "assets/gallery/escape.webp",         note: "do you want to escape?" },
    { id: "password",   title: "password",         kind: "still", src: "assets/gallery/password.webp",       note: "binary silhouette" },
    { id: "enter",      title: "enter the matrix?", kind: "still", src: "assets/gallery/enter.webp",         note: "y / n prompt" },
    { id: "dither",     title: "dither tone",      kind: "still", src: "assets/gallery/dither-tone.webp",    note: "green matrix face" }
  ],

  /* ── Work folder ─────────────────────────────────────────────
     title, year, blurb, tags[], accent, preview, links{live, source} */
  works: [
    {
      title: "BidScope RFP Radar",
      year: "2026",
      blurb: "Turns a KONEPS bid notice into a one-page brief: summary, eligibility, price range. KR / EN.",
      tags: ["JS", "HTML", "CSS"],
      accent: "#39FF14",
      preview: {
        type: "web",
        url: "eunbino.github.io/bidscope-rfp-radar",
        leftLines: ["Read the RFP before", "you bid on it."],
        pill: "Open the notice",
        rows: ["Summary", "Eligibility — pass", "Price range"]
      },
      links: {
        live: "https://eunbino.github.io/bidscope-rfp-radar/",
        source: "https://github.com/eunbino/bidscope-rfp-radar"
      }
    },
    {
      title: "Coldlink — Food B2B",
      year: "2026",
      blurb: "Order and outbound dashboard for food B2B: lots, shelf life, margin, CSV export.",
      tags: ["HTML", "CSS", "JS"],
      accent: "#5CEBE2",
      preview: {
        type: "table",
        url: "eunbino.github.io/coldlink-food-b2b",
        rows: [
          ["LOT-1198", "240", "62%", "ok"],
          ["LOT-1208", "96", "82%", "ok"],
          ["LOT-1207", "400", "79%", "ok"],
          ["LOT-1210", "150", "75%", "warn"]
        ]
      },
      links: {
        live: "https://eunbino.github.io/coldlink-food-b2b/",
        source: "https://github.com/eunbino/coldlink-food-b2b"
      }
    },
    {
      title: "kr-rfp-parser",
      year: "2026",
      blurb: "Regex parser for Korean bid notice text (KONEPS / G2B). No model, no network.",
      tags: ["Python", "CLI"],
      accent: "#2CE872",
      preview: {
        type: "code",
        url: "github.com/eunbino/kr-rfp-parser",
        code: [
          "from kr_rfp_parser import parse_notice_dict",
          "data = parse_notice_dict(text)",
          "data[\"notice_id\"]   # \"R26BK…\"",
          "data[\"deadline\"]    # ISO-8601"
        ]
      },
      links: {
        source: "https://github.com/eunbino/kr-rfp-parser"
      }
    },
    {
      title: "kr-biz-validator",
      year: "2026",
      blurb: "Korean B2B helpers: business number checksum, name dedupe, VAT split, D-day. stdlib only.",
      tags: ["Python", "Library"],
      accent: "#9CF2ED",
      preview: {
        type: "code",
        url: "github.com/eunbino/kr-biz-validator",
        code: [
          "validate_business_number(\"124-81-00998\")",
          "#  .valid      → True",
          "#  .formatted  → \"124-81-00998\"",
          "kr-biz-check dday 2026-12-29  # D-8"
        ]
      },
      links: {
        source: "https://github.com/eunbino/kr-biz-validator"
      }
    },
    {
      title: "py-report-automation",
      year: "2026",
      blurb: "Sales CSV / JSON in, Markdown or HTML report out: KPIs, splits, weekday anomalies. No pandas.",
      tags: ["Python", "CLI"],
      accent: "#39FF14",
      preview: {
        type: "code",
        url: "eunbino.github.io/py-report-automation",
        code: [
          "$ python3 -m reportkit summary",
          "$ python3 -m reportkit anomalies",
          "  !! [high] revenue spike · 3.2× weekday median",
          "$ python3 -m reportkit report --out report.html"
        ]
      },
      links: {
        live: "https://eunbino.github.io/py-report-automation/",
        source: "https://github.com/eunbino/py-report-automation"
      }
    },
    {
      title: "booking-reminder-automation",
      year: "2026",
      blurb: "Queues confirmation, day-before, no-show and review messages for appointment shops.",
      tags: ["Python", "Automation"],
      accent: "#5CEBE2",
      preview: {
        type: "code",
        url: "eunbino.github.io/booking-reminder-automation",
        code: [
          "$ python3 -m booking_reminder plan --now \"…\"",
          "  31 bookings / 45 queued messages",
          "  now: 5 messages ready to send",
          "$ python3 -m booking_reminder export-dashboard"
        ]
      },
      links: {
        live: "https://eunbino.github.io/booking-reminder-automation/",
        source: "https://github.com/eunbino/booking-reminder-automation"
      }
    }
  ],

  /* ── Archive contact sheet ───────────────────────────────────
     title = file name shown under the thumbnail
     kind  = file type tag · blurb = one short note
     action (optional) opens an app on the desktop. */
  archive: [
    { title: "01_mercury.webp", kind: "webp", year: "2026", image: "assets/wallpaper-acid.webp",      blurb: "desktop wallpaper" },
    { title: "02_rings.webp",   kind: "webp", year: "2026", image: "assets/art/acid-rings.webp",       blurb: "dither test" },
    { title: "03_vhs.webp",     kind: "webp", year: "2026", image: "assets/art/vhs-violet.webp",       blurb: "glitch pass" },
    { title: "04_thermal.webp", kind: "webp", year: "2026", image: "assets/art/thermal-chrome.webp",   blurb: "chrome, heat map" },
    { title: "05_tide.webp",    kind: "webp", year: "2026", image: "assets/art/bayer-tide.webp",       blurb: "halftone wave" },
    { title: "06_work.png",     kind: "png",  year: "2026", image: "assets/icons/work.png",     blurb: "controller · work",             action: "work",    cta: "open Work" },
    { title: "07_archive.png",  kind: "png",  year: "2026", image: "assets/icons/archive.png",  blurb: "e · archive",                   action: "archive", cta: "open Archive" },
    { title: "08_cd.png",       kind: "png",  year: "2026", image: "assets/icons/cd.png",       blurb: "4 tracks · official embeds",    action: "cd",      cta: "open CD 01" },
    { title: "09_info.png",     kind: "png",  year: "2026", image: "assets/icons/info.png",     blurb: "folder · info",                 action: "info",    cta: "open Info" },
    { title: "10_at.png",       kind: "png",  year: "2026", image: "assets/icons/at.png",       blurb: "neon ring · contact",           action: "contact", cta: "open Contact" },
    { title: "11_orb.png",      kind: "png",  year: "2026", image: "assets/icons/orb.png",      blurb: "eye · orb",                     action: "orb",     cta: "open orb" },
    { title: "12_lab.png",      kind: "png",  year: "2026", image: "assets/icons/lab.png",      blurb: "crt desktop · lab",             action: "lab",     cta: "open Lab" },
    { title: "13_crt01.png",    kind: "png",  year: "2026", image: "assets/icons/crt01.png",    blurb: "game crt monitor",              action: "crt01",   cta: "open CRT 01" },
    { title: "14_sky.png",      kind: "png",  year: "2026", image: "assets/icons/sky.png",      blurb: "cloud screen crt",              action: "sky",     cta: "open SKY" },
    { title: "15_call.png",     kind: "png",  year: "2026", image: "assets/icons/call.png",     blurb: "flip phone",                    action: "call",    cta: "open CALL" },
    { title: "16_unknown.png",  kind: "png",  year: "2026", image: "assets/icons/unknown.png",  blurb: "red ???",                        action: "unknown", cta: "open ???" },
    { title: "17_wireframe-tunnel.gif", kind: "gif", year: "2026", image: "assets/gallery/wireframe-tunnel-poster.jpg", blurb: "loop · grid tunnel",     action: "gallery", gi: 0, cta: "open viewer" },
    { title: "18_halftone-eye.gif",     kind: "gif", year: "2026", image: "assets/gallery/halftone-eye-poster.jpg",     blurb: "loop · halftone eye",    action: "gallery", gi: 1, cta: "open viewer" },
    { title: "19_escape.webp",          kind: "webp", year: "2026", image: "assets/gallery/escape.webp",                 blurb: "do you want to escape?", action: "gallery", gi: 2, cta: "open viewer" },
    { title: "20_password.webp",        kind: "webp", year: "2026", image: "assets/gallery/password.webp",               blurb: "binary silhouette",      action: "gallery", gi: 3, cta: "open viewer" },
    { title: "21_enter.webp",           kind: "webp", year: "2026", image: "assets/gallery/enter.webp",                  blurb: "enter the matrix?",      action: "gallery", gi: 4, cta: "open viewer" },
    { title: "22_dither-tone.webp",     kind: "webp", year: "2026", image: "assets/gallery/dither-tone.webp",            blurb: "green matrix face",      action: "gallery", gi: 5, cta: "open viewer" }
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
      ["icons",  "11 hand-cut 256px png"],
      ["host",   "github pages"],
      ["source", "github.com/eunbino"]
    ],
    notes: [
      ["dec 2026", "eleven icons cut out of photos — controller, e, eye, neon ring, cd, folder, crt, phone"],
      ["dec 2026", "six signals: two loops, four stills under crt motion"],
      ["dec 2026", "cd 01: four tracks, official embeds only"],
      ["dec 2026", "site up"]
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
