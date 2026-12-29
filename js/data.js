/* ══════════════════════════════════════════════════════════════════
   eunbino.archive — data.js
   ──────────────────────────────────────────────────────────────────
   Everything on the desktop is controlled from this single file.
   Edit the text below, save, refresh — there is no build step.

   • site      → name, handle, links, About window lines
   • desk.icons→ the desktop icons and where they sit (0–1 fractions)
   • works     → the Work folder (projects: blurb, tags, links, preview)
   • archive   → the Archive folder (visual notes / experiments)
   • tracks    → the 3 loops listed in the CD 01 player (audio lives in audio.js)
   • info      → the "About This Archive" spec sheet + update log
   • contact   → the Contact card
   • dolphinQuotes → lines the pixel dolphin may say
   ══════════════════════════════════════════════════════════════════ */

window.ARCHIVE_DATA = {

  site: {
    handle: "eunbino",
    domain: "eunbino.archive",
    version: "2.0",
    edition: "Silver Edition",
    location: "Republic of Korea",
    github: "https://github.com/eunbino",
    email: "bidscope.kr@gmail.com",      /* public contact listed on the GitHub profile — change freely */
    title: "eunbino — Portfolio & Web Archive v2.0",
    role: "Software & Interactive Web Archive",
    years: "Selected Works 2024–2026",
    topics: "[ Tools · Interfaces · Web Experiments · Sound ]",
    taglineKo: "작고 단단한 도구와 실험을 모아 둔 개인 아카이브.",
    quote: "Small, deterministic, and quietly made.",
    aboutTip: "Double-click an icon to open · drag to rearrange"
  },

  /* ── Desktop icons ───────────────────────────────────────────
     x / y are CENTRE positions as fractions of the desktop area
     (0 = left/top edge, 1 = right/bottom). Drag an icon on the
     desktop to move it; the layout is remembered in localStorage. */
  desk: {
    icons: [
      { id: "work",    label: "Work",      icon: "assets/icons/folder.png",         app: "work",    x: 0.070, y: 0.105 },
      { id: "archive", label: "Archive",   icon: "assets/icons/folder-archive.png", app: "archive", x: 0.070, y: 0.375 },
      { id: "cd",      label: "CD 01",     icon: "assets/icons/cd.png",             app: "cd",      x: 0.650, y: 0.185 },
      { id: "info",    label: "Info",      icon: "assets/icons/hdd.png",            app: "info",    x: 0.905, y: 0.115 },
      { id: "contact", label: "@",         icon: "assets/icons/at.png",             app: "contact", x: 0.150, y: 0.705 },
      { id: "dolphin", label: "dolphin",   icon: "assets/icons/dolphin.png",        app: "dolphin", x: 0.340, y: 0.700 },
      { id: "lab",     label: "Lab",       icon: "assets/icons/crt.png",            app: "lab",     x: 0.495, y: 0.760 }
    ]
  },

  /* ── Work folder ─────────────────────────────────────────────
     Swap these for anything you like. Each entry:
       title, year, blurb, tags[], accent (hex), preview.url,
       preview.type: "web" | "table" | "code"
       links: { live, source }  (either may be omitted)
     preview.code is a few mono lines shown in the card thumbnail. */
  works: [
    {
      title: "BidScope RFP Radar",
      year: "2026",
      blurb: "Korean public-procurement RFP radar. Reads a KONEPS bid notice and lays it out as a one-sheet brief — summary, eligibility checks, price range. Bilingual KR / EN.",
      tags: ["Vanilla JS", "HTML", "CSS"],
      accent: "#3b7ddd",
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
      blurb: "Order & outbound dashboard for food B2B: lots, shelf life, margin and an iCount CSV export, all in one calm table.",
      tags: ["HTML", "CSS", "JS"],
      accent: "#2e8b6a",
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
      blurb: "Rule-based Python parser for Korean bid notice text (KONEPS / G2B). Regex and fixed rules only — no model, no network. Same input, same JSON, every time.",
      tags: ["Python", "CLI", "Parser"],
      accent: "#4c63d2",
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
      blurb: "Korean B2B validation helpers: business-registration-number checksum, company-name normalisation & dedupe, VAT splitting, and business-day D-day maths. Standard library only.",
      tags: ["Python", "Library"],
      accent: "#6a5bc9",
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
      blurb: "Reads a sales CSV / JSON export and writes a readable Markdown or single-file HTML report: KPIs, store & category splits, weekday profile and weekday-adjusted anomaly detection. No pandas.",
      tags: ["Python", "CLI", "Reports"],
      accent: "#c26a3a",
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
      blurb: "Plans confirmation, day-before, same-day, no-show follow-up and review-request messages for small appointment shops — and queues them in an outbox ready for any SMS gateway.",
      tags: ["Python", "Automation"],
      accent: "#b3568c",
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

  /* ── Archive folder ──────────────────────────────────────────
     Curated visual notes & experiments. `image` can be any path,
     `action` opens an app on the desktop (cd, lab, contact, dolphin). */
  archive: [
    {
      title: "Liquid Chrome Ribbon",
      year: "2026",
      kind: "Wallpaper",
      image: "assets/wallpaper.jpg",
      blurb: "One continuous wave of mercury stretched across soft silver — the centrepiece the desktop is arranged around. Studio-lit, cool grey-blue, edge to edge."
    },
    {
      title: "CD 01 — Ambient Synth",
      year: "2026",
      kind: "Sound",
      image: "assets/icons/cd.png",
      blurb: "Three chill chord loops generated live with the Web Audio API — oscillators, a convolution reverb and a dot of delay. No audio files, nothing downloaded.",
      action: "cd",
      cta: "Open CD 01"
    },
    {
      title: "CRT Lab",
      year: "2026",
      kind: "Experiment",
      image: "assets/icons/crt.png",
      blurb: "A tiny control room for the whole desktop: scanlines, chrome tint, bloom and contrast — plus a bubble machine for good measure.",
      action: "lab",
      cta: "Open Lab"
    },
    {
      title: "Dolphin Sprite",
      year: "2026",
      kind: "Sprite",
      image: "assets/icons/dolphin.png",
      blurb: "A leaping 16-bit dolphin that lives on the desktop. Click it once — it hops and usually has a line ready.",
      action: "dolphin",
      cta: "Say hi to dolphin"
    },
    {
      title: "Silver Folders",
      year: "2026",
      kind: "Icons",
      image: "assets/icons/folder.png",
      blurb: "Two glassy Aqua folders: sky blue for Work, cool periwinkle for Archive. Every icon on the desk is a single 256 px PNG."
    },
    {
      title: "Liquid @",
      year: "2026",
      kind: "Icons",
      image: "assets/icons/at.png",
      blurb: "A mirror-chrome at-sign with a cool blue highlight. It opens the contact card — copy the handle or drop a mail.",
      action: "contact",
      cta: "Open Contact"
    }
  ],

  /* ── CD 01 tracks (synth definitions live in audio.js by id) ── */
  tracks: [
    { id: "silver-tide",   title: "Silver Tide",   bpm: 72, key: "F major", mood: "Warm pads · glass arpeggio" },
    { id: "midnight-aqua", title: "Midnight Aqua", bpm: 66, key: "A minor", mood: "Night pad · sine bells" },
    { id: "chrome-sunset", title: "Chrome Sunset", bpm: 80, key: "D major", mood: "Lo-fi tape · soft pulse" }
  ],

  /* ── Info window ───────────────────────────────────────────── */
  info: {
    name: "Archive OS",
    specs: [
      ["System",     "Archive OS 2.0 “Silver”"],
      ["Machine",    "eunbino.archive"],
      ["Display",    "Liquid Chrome · fluid / responsive"],
      ["Chip",       "Vanilla JS — no framework, no build step"],
      ["Memory",     "localStorage · icon layout, sound, CRT"],
      ["Audio",      "Web Audio API · 3 live synth loops"],
      ["Graphics",   "7 keyed PNG icons · CSS Aqua chrome"],
      ["Storage",    "js/data.js — one editable file"],
      ["Network",    "github.com/eunbino"]
    ],
    changelog: [
      ["v2.0", "Dec 2026", "Silver rebuild — liquid chrome wallpaper, custom icon set, Web Audio CD player, CRT Lab."],
      ["v1.0", "2026", "First archive desk — draggable icons, Aqua windows, dock."]
    ]
  },

  /* ── Contact window ────────────────────────────────────────── */
  contact: {
    heading: "Say hello.",
    blurb: "Open to small, interesting web builds and quiet collaborations. Drop a line any time — usually replies within a couple of days.",
    note: "The cleanest way to reach me is GitHub or email."
  },

  /* ── Dolphin lines ─────────────────────────────────────────── */
  dolphinQuotes: [
    "hello from the silver sea.",
    "one bubble at a time.",
    "did you try dragging me? i don't mind.",
    "72 bpm keeps the tide calm.",
    "everything here is editable — even this line.",
    "remember to stretch. and save your work.",
    "the chrome wave never breaks.",
    "double-click is for humans. one tap works too."
  ]
};
