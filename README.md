# eunbino.archive — Silver Desktop

A personal portfolio & web archive that behaves like a tiny desktop OS from the silver-metal Y2K era: scattered draggable icons over a liquid-chrome wallpaper, Aqua windows, a glass dock, a synthesized CD player and a CRT lab.

Pure **HTML + CSS + vanilla JS**. No framework, no build step, no audio files.

**Live:** https://eunbino.github.io/eunbino-archive/

![Silver Desktop preview](docs/preview.jpg)

## What's on the desktop

| Icon | What it is |
| --- | --- |
| `Work` | Featured public projects — grid / list view, tags, live & source links |
| `Archive` | Curated visual notes & experiments, each opens a preview card |
| `CD 01` | Ambient loop player — 3 chill chord loops synthesized live with the Web Audio API |
| `Info` | "About this Archive" spec sheet, update log, reset-layout button |
| `@` | Contact card — copy the handle, the GitHub URL or the email |
| `Lab` | CRT Lab: scanlines / chrome tint / bloom / contrast sliders applied to the whole desktop, plus a bubble machine |
| `dolphin` | A pixel dolphin easter egg — click it and it hops with a line |

Also included:

- **Top menu bar** — `File`, `View`, `Archive`, `Reset Layout`, live KST clock, sound toggle (off by default; turns on tiny UI chimes)
- **Aqua windows** — traffic-light buttons (close / minimize to dock / zoom), click-to-focus, drag by title bar, double-click title bar to zoom
- **Glass dock** — quick launch, active & minimized indicator dots, hover magnification
- **Freeform icon layout** — drag any icon; positions are saved to `localStorage`
- **Keyboard** — `⌘/Ctrl + 1…4` open About / Work / Archive / CD 01 · `⌘/Ctrl + W` close · `⌘/Ctrl + M` minimize · `Esc` closes menus & previews
- **Mobile (≤ 768 px)** — icons snap to a tidy touch grid; a single tap opens a bottom sheet

## Edit everything in one file

All copy, links, projects, archive items and icon positions live in **`js/data.js`**:

| Key | What it controls |
| --- | --- |
| `site` | Handle, role lines, Korean tagline, email, GitHub URL, quote, About tip |
| `desk.icons` | The desktop icons and where they sit (`x`/`y` = 0–1 fractions of the desktop) |
| `works` | Work folder cards — `title`, `year`, `blurb`, `tags`, `accent`, `preview`, `links.live`, `links.source` |
| `archive` | Archive folder cards — `title`, `kind`, `image`, `blurb`, optional `action` + `cta` |
| `tracks` | Names shown in the CD 01 playlist (the synth patterns live in `js/audio.js`) |
| `info` | Info window spec rows and update log |
| `contact` | Contact heading, blurb and note |
| `dolphinQuotes` | Lines the dolphin may say |

Example — swap in your own project:

```js
{
  title: "My New Project",
  year: "2026",
  blurb: "One or two lines about what it does.",
  tags: ["JS", "Canvas"],
  accent: "#3b7ddd",
  preview: { type: "code", url: "github.com/you/repo", code: ["hello()"] },
  links: { live: "https://example.com/", source: "https://github.com/you/repo" }
}
```

`preview.type` accepts `"web"`, `"table"` or `"code"` (each draws a tiny mock window on the card thumbnail).

## Run locally

No dependencies — just serve the folder:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## File map

```
index.html            page shell, meta tags, wallpaper <picture>
css/style.css         Aqua chrome, windows, dock, responsive sheet mode
js/data.js            ← editable content (everything on the desktop)
js/app.js             desktop OS: icons, windows, dock, menus, lightbox, CRT lab
js/audio.js           Web Audio synth engine: 3 loops, reverb, delay, UI chimes
assets/               wallpaper (desktop + mobile), OG image, favicons
assets/icons/         7 custom 256 px PNG icons + Aqua doc icon (SVG)
docs/preview.jpg      README preview
```

## Notes & limits

- The CD player is fully synthesized (oscillators + convolution reverb + delay) — no MP3s are loaded or distributed.
- The contact email is the public address listed on the GitHub profile; change `site.email` in `data.js` any time.
- Icon positions, the CRT settings and the Work grid/list choice are remembered per browser in `localStorage`. **Reset Layout** in the menu bar restores everything.
- Everything runs client-side; there is no backend and no analytics.

## Links

- GitHub: https://github.com/eunbino
- Live site: https://eunbino.github.io/eunbino-archive/
