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
     x / y are CENTRE positions as fractions of the desktop area.
     Dragging saves the layout to localStorage. */
  desk: {
    icons: [
      { id: "work",    label: "Work",    icon: "assets/icons/folder.png",         app: "work",    x: 0.070, y: 0.105 },
      { id: "archive", label: "Archive", icon: "assets/icons/folder-archive.png", app: "archive", x: 0.070, y: 0.375 },
      { id: "cd",      label: "CD 01",   icon: "assets/icons/cd.png",             app: "cd",      x: 0.650, y: 0.185 },
      { id: "info",    label: "Info",    icon: "assets/icons/hdd.png",            app: "info",    x: 0.905, y: 0.115 },
      { id: "contact", label: "@",       icon: "assets/icons/at.png",             app: "contact", x: 0.150, y: 0.705 },
      { id: "orb",     label: "orb",     icon: "assets/icons/orb.png",            app: "orb",     x: 0.340, y: 0.700 },
      { id: "lab",     label: "Lab",     icon: "assets/icons/crt.png",            app: "lab",     x: 0.495, y: 0.760 }
    ]
  },

  /* ── Work folder ─────────────────────────────────────────────
     title, year, blurb, tags[], accent, preview, links{live, source} */
  works: [
    {
      title: "BidScope RFP Radar",
      year: "2026",
      blurb: "Turns a KONEPS bid notice into a one-page brief: summary, eligibility, price range. KR / EN.",
      tags: ["JS", "HTML", "CSS"],
      accent: "#1f6b34",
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
      accent: "#0f6b74",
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
      accent: "#1a1a1a",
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
      accent: "#3f5a12",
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
      accent: "#8a4a12",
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
      accent: "#6b2447",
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
    { title: "06_cd.png",       kind: "png",  year: "2026", image: "assets/icons/cd.png",              blurb: "4 tracks · official embeds", action: "cd",      cta: "open CD 01" },
    { title: "07_crt.png",      kind: "png",  year: "2026", image: "assets/icons/crt.png",             blurb: "scanlines, tint, bloom",       action: "lab",     cta: "open Lab" },
    { title: "08_orb.png",      kind: "png",  year: "2026", image: "assets/icons/orb.png",             blurb: "orb",                          action: "orb",     cta: "poke it" },
    { title: "09_work.png",     kind: "png",  year: "2026", image: "assets/icons/folder.png",          blurb: "work folder",                  action: "work",    cta: "open Work" },
    { title: "10_archive.png",  kind: "png",  year: "2026", image: "assets/icons/folder-archive.png",  blurb: "archive folder",               action: "archive", cta: "open Archive" },
    { title: "11_at.png",       kind: "png",  year: "2026", image: "assets/icons/at.png",              blurb: "contact",                      action: "contact", cta: "open Contact" }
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
      ["icons",  "256px png + 1 svg"],
      ["host",   "github pages"],
      ["source", "github.com/eunbino"]
    ],
    notes: [
      ["dec 2026", "icons redone — obsidian, chrome, acid green"],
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
