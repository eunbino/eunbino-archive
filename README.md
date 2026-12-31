# eunbino.archive

Personal web archive that runs as a small desktop in the browser.
An uneven collage of big and small icons on a black phosphor-CRT wallpaper
(liquid chrome, acid green glow, wireframe sphere), every window and menu in the
same black / phosphor green / cold cyan skin — plus a dock, a CD player for
four official streams, and a small display lab.

Pure HTML + CSS + vanilla JS. No framework, no build step, no audio files hosted.

**Live:** https://eunbino.github.io/eunbino-archive/

![eunbino.archive preview](docs/preview.jpg)

## What's on the desktop

| Icon | What it is |
| --- | --- |
| `Work` | Public projects — grid / list view, tags, live & source links |
| `Archive` | Contact sheet of images and icons + a motion strip of the six signals |
| `CD 01` | Four-track stream player — official YouTube embeds (Apple Music / Spotify fallback) |
| `Info` | Spec sheet, notes, reset-layout button |
| `@` | Contact card — copy the handle, the GitHub URL or the email |
| `Lab` | Display lab: scanlines / tint / bloom / contrast sliders, Phosphor CRT / Quiet preset, signal feed |
| `orb` | The pixel eye; it sways quietly, and a poke opens the viewer on the halftone eye |
| `CRT 01` | Game CRT monitor — opens the signal viewer on the wireframe tunnel |
| `SKY` | Cloud-screen CRT — opens the viewer on the escape? slide |
| `CALL` | Flip phone — opens the viewer on the enter-the-matrix slide |
| `???` | Red question marks — opens the viewer on the password slide |

Also included:

- **Signal viewer** — every icon opens a CRT window that plays the six signals: two real GIF loops and four stills running under scanlines, a tracking band and a slow drift. `◀ ▶` step, the middle button pauses (a GIF holds its first frame), the dots jump, and it auto-advances every 4.4 s
- **Menu bar** — `File`, `View`, `Archive`, `Reset Layout`, live KST clock, sound toggle (off by default)
- **Windows** — close / minimize / zoom buttons, click-to-focus, drag by the title bar, double-click the title bar to zoom
- **Dock** — quick launch, active & minimized marks, hover magnification
- **Freeform icon layout** — icons come in deliberately uneven sizes (small 94–104 px, mid 134–158 px, hero 186–205 px), straight (no tilt), scattered asymmetrically on a loose collage; drag any icon on desktop and the positions are saved to `localStorage`
- **Keyboard** — `⌘/Ctrl + 1…4` open About / Work / Archive / CD 01 · `⌘/Ctrl + W` close · `⌘/Ctrl + M` minimize · `Esc` closes menus & previews
- **Mobile (≤ 768 px)** — the same uneven collage on a taller scroll canvas (~1360 px): big hero icons (188–205 px) mix with mid and small ones, a tap opens a bottom sheet
- **Phosphor CRT / Quiet mode** — switch from `Lab → Phosphor CRT / Quiet` (or `View → Phosphor Green`)

## Edit everything in one file

All copy, links, projects, archive items and icon positions live in **`js/data.js`**:

| Key | What it controls |
| --- | --- |
| `site` | Handle, location, links, About lines, About tip |
| `desk.icons` | Desktop icons: `x`/`y` (desktop centre, 0–1), `mx`/`my` (phone centre on the scroll canvas), `size`/`msize` (icon px, deliberately uneven), `dur`/`delay`/`sway` (drift), `pixel: true` keeps a sprite crisp |
| `gallery` | The six motion signals — `kind` `gif` or `still`, `src`, optional `poster`, `title`, `note` |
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
  accent: "#39FF14",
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
css/style.css         phosphor CRT skin: black glass, 1px green hairlines, square corners, dock, viewer, irregular collage
js/data.js            ← editable content (everything on the desktop)
js/app.js             desktop OS: icons, windows, dock, menus, lightbox, viewer, lab
js/audio.js           Web Audio UI chimes only (window open/close/tick/bubble)
assets/art/crt-phosphor-bg.webp     phosphor CRT wallpaper — liquid chrome, green glow, wireframe sphere (1920×1080)
assets/wallpaper-crt-phosphor.jpg   JPEG fallback for the wallpaper (og:image, legacy <img>)
assets/art/thermal-chrome.webp      previous holographic chrome wallpaper (kept in Archive 04_thermal)
assets/wallpaper-acid*.{webp,jpg}   previous acid-green wallpaper (used by Archive 01_mercury)
assets/art/           abstract acid / dither / VHS / thermal artwork files for the Archive
assets/icons/         11 hand-cut 256 px PNG icons (cut out from photos/sprites)
assets/gallery/       the six motion signals — 2 GIF loops (+ posters), 4 webp stills
docs/preview.jpg      README preview
```

## Notes

- **CD 01** plays only official streams: each track loads its official YouTube video through the IFrame Player API (youtube-nocookie.com). If YouTube refuses to embed, the player switches to the track's official Apple Music or Spotify embed. No MP3s or other audio files are hosted in this repository.
- The two signal GIFs are resized, recoloured and re-timed copies of the source loops so a page load stays light; the four stills are webp at ≤ 760 px. All of it lives in `assets/gallery/`.
- All artwork in `assets/` is original — no third-party photos or copyrighted characters.
- Icon positions, the CRT settings and the Work grid/list choice are remembered per browser in `localStorage`. **Reset Layout** restores everything.
- Everything runs client-side; there is no backend and no analytics.

## Links

- GitHub: https://github.com/eunbino
- Live site: https://eunbino.github.io/eunbino-archive/
