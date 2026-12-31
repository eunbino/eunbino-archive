# eunbino.archive

Personal web archive that runs as a small desktop in the browser.
Draggable icons on a holographic liquid-chrome wallpaper, plain paper windows,
a dock, a CD player for four official streams, and a small display lab.

Pure HTML + CSS + vanilla JS. No framework, no build step, no audio files hosted.

**Live:** https://eunbino.github.io/eunbino-archive/

![eunbino.archive preview](docs/preview.jpg)

## What's on the desktop

| Icon | What it is |
| --- | --- |
| `Work` | Public projects — grid / list view, tags, live & source links |
| `Archive` | Contact sheet of images and icons + a motion strip of the eight signals |
| `CD 01` | Four-track stream player — official YouTube embeds (Apple Music / Spotify fallback) |
| `Info` | Spec sheet, notes, reset-layout button |
| `@` | Contact card — copy the handle, the GitHub URL or the email |
| `Lab` | Display lab: scanlines / tint / bloom / contrast sliders, Phosphor Green preset, signal feed |
| `orb` | The pixel eye; it sways quietly, and a poke opens the viewer on the halftone eye |
| `CRT 01` | Game CRT monitor — opens the signal viewer on the wireframe tunnel |
| `SKY` | Cloud-screen CRT — opens the viewer on the escape? slide |
| `CALL` | Flip phone — opens the viewer on the enter-the-matrix slide |
| `???` | Red question marks — opens the viewer on the password slide |

Also included:

- **Signal viewer** — every icon opens a CRT window that plays the eight signals: two real GIF loops and six stills running under scanlines, a tracking band and a slow drift. `◀ ▶` step, the middle button pauses (a GIF holds its first frame), the dots jump, and it auto-advances every 4.4 s
- **Menu bar** — `File`, `View`, `Archive`, `Reset Layout`, live KST clock, sound toggle (off by default)
- **Windows** — close / minimize / zoom buttons, click-to-focus, drag by the title bar, double-click the title bar to zoom
- **Dock** — quick launch, active & minimized marks, hover magnification
- **Freeform icon layout** — drag any icon; positions are saved to `localStorage`
- **Keyboard** — `⌘/Ctrl + 1…4` open About / Work / Archive / CD 01 · `⌘/Ctrl + W` close · `⌘/Ctrl + M` minimize · `Esc` closes menus & previews
- **Mobile (≤ 768 px)** — icons snap to a 2-column grid (ten icons, the orb centred across the last row); a tap opens a bottom sheet
- **Phosphor Green mode** — switch from `Lab → Phosphor Green` (or `View → Toggle Phosphor Green`)

## Edit everything in one file

All copy, links, projects, archive items and icon positions live in **`js/data.js`**:

| Key | What it controls |
| --- | --- |
| `site` | Handle, location, links, About lines, About tip |
| `desk.icons` | Desktop icons and positions (`x`/`y` = 0–1 fractions of the desktop; `pixel: true` keeps a sprite crisp) |
| `gallery` | The eight motion signals — `kind` `gif` or `still`, `src`, optional `poster`, `title`, `note` |
| `works` | Work cards — `title`, `year`, `blurb`, `tags`, `accent`, `preview`, `links.live`, `links.source` |
| `archive` | Contact sheet entries — `title` (file name), `kind`, `year`, `image`, `blurb`, optional `action` + `cta` |
| `tracks` | CD 01 playlist — 4 songs with `youtubeId` plus `appleId` / `spotifyId` fallback embeds and external links |
| `info` | Info window spec rows and notes |
| `contact` | Contact heading, blurb and note |
| `orbQuotes` | Short lines the orb says when poked |

Example — swap in your own project:

```js
{
  title: "My New Project",
  year: "2026",
  blurb: "One line about what it does.",
  tags: ["JS", "Canvas"],
  accent: "#1f6b34",
  preview: { type: "code", url: "github.com/you/repo", code: ["hello()"] },
  links: { live: "https://example.com/", source: "https://github.com/you/repo" }
}
```

`preview.type` accepts `"web"`, `"table"` or `"code"` (each draws a small mock window on the card).

## Run locally

No dependencies — just serve the folder:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## File map

```
index.html            page shell, meta tags, wallpaper <picture>
css/style.css         raw acid skin: paper windows, 1px rules, dock, viewer, mobile grid
js/data.js            ← editable content (everything on the desktop)
js/app.js             desktop OS: icons, windows, dock, menus, lightbox, viewer, lab
js/audio.js           Web Audio UI chimes only (window open/close/tick/bubble)
assets/art/thermal-chrome.webp      holographic liquid-chrome wallpaper (desktop + mobile, 1280×800)
assets/wallpaper-thermal.jpg        JPEG fallback for the wallpaper (og:image, legacy <img>)
assets/wallpaper-acid*.{webp,jpg}   previous acid-green wallpaper (used by Archive 01_mercury)
assets/art/           abstract acid / dither / VHS / thermal artwork files for the Archive
assets/icons/         11 hand-cut 256 px PNG icons (cut out from photos/sprites)
assets/gallery/       the eight motion signals — 2 GIF loops (+ posters), 6 webp stills
docs/preview.jpg      README preview
```

## Notes

- **CD 01** plays only official streams: each track loads its official YouTube video through the IFrame Player API (youtube-nocookie.com). If YouTube refuses to embed, the player switches to the track's official Apple Music or Spotify embed. No MP3s or other audio files are hosted in this repository.
- The two signal GIFs are resized, recoloured and re-timed copies of the source loops so a page load stays light; the six stills are webp at ≤ 760 px. All of it lives in `assets/gallery/`.
- All artwork in `assets/` is original — no third-party photos or copyrighted characters.
- Icon positions, the CRT settings and the Work grid/list choice are remembered per browser in `localStorage`. **Reset Layout** restores everything.
- Everything runs client-side; there is no backend and no analytics.

## Links

- GitHub: https://github.com/eunbino
- Live site: https://eunbino.github.io/eunbino-archive/
