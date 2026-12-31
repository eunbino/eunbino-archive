# eunbino.archive

Personal web archive that runs as a small Windows 2000 desktop in the browser:
a teal `#008080` desktop, a bottom taskbar with a Start menu, `#C0C0C0` beveled
windows with navy gradient title bars, a Notepad-style About/Info page, Explorer
bodies for Work and Archive, a classic CD Player panel for four official streams,
a display lab, and a BSOD binary tetris that runs inside its own Win2K window.

Pure HTML + CSS + vanilla JS. No framework, no build step, no audio files hosted.

**Live:** https://eunbino.github.io/eunbino-archive/

![eunbino.archive preview](docs/preview.jpg)

## What's on the desktop

| Icon | What it is |
| --- | --- |
| `Work` | Explorer-style project list — grid / list view, tags, live & source links, pinned `tetris.exe` launcher |
| `Archive` | Contact sheet of images and icons + a motion strip of the six signals (01–06) |
| `CD 01` | Classic CD Player — Artist / Track dropdowns, seek slider, volume, transport buttons, 4 official streams (Apple Music / Spotify fallback) |
| `Info` | Notepad-style spec sheet and notes |
| `@` | Contact card — copy the handle, the GitHub URL or the email |
| `Lab` | System message + loading bar, `LAUNCH BSOD_TETRIS.EXE`, display presets (`Win2K Teal` / `CRT Phosphor`), sliders, signal feed |
| `orb` | The pixel eye; it sways quietly, and a poke opens the viewer on the halftone eye |
| `CRT 01` | Game CRT monitor — opens the signal viewer on the wireframe tunnel |
| `CALL` | Flip phone — opens the viewer on the enter-the-matrix slide |
| `???` | Red question marks — opens the viewer on the password slide |

Also included:

- **Taskbar & Start menu** — `Start` with flag mark (About, Work, Archive, CD 01, Info, Lab, BSOD Tetris.exe, Programs ▸, Signals, Contact, Reset Desktop, Shut Down…), open-window tabs, sunken tray with sound toggle and live KST clock
- **Windows** — classic 2px bevel frames, navy gradient title bars, right-hand `_ □ ×` buttons, a `File Edit View Help` strip in every window, click-to-focus, drag by the title bar, double-click the title bar to zoom, status bars
- **BSOD_TETRIS.EXE** — binary tetris on a `#0000FF` blue screen: white `0`/`1` blocks, ghost pieces, 7 tetrominoes with wall kicks, `SCORE / LINES / LEVEL / NEXT / BEST` (best saved in `localStorage`), `11111111 → 00000000` line-clear flash, BSOD game-over screen with `[R] REBOOT / RETRY`, 8-bit square blips (respects the sound toggle), keyboard (`← → ↑ Z X ↓ Space P R`) and big touch buttons on phones; pauses when the window loses focus
- **Signal viewer** — every viewer icon opens a Win2K window with a black CRT screen that plays the six signals: two real GIF loops and four stills running under scanlines, a tracking band and a slow drift. `◀ ▶` step, the middle button pauses (a GIF holds its first frame), the dots jump, and it auto-advances every 4.4 s
- **Freeform icon layout** — ten icons, one visual size (~140 px silhouette, the Work / Archive class); straight (no tilt), scattered asymmetrically on a loose collage; drag any icon on desktop and the positions are saved to `localStorage`
- **Keyboard** — `Ctrl/⌘ + 1…4` open About / Work / Archive / CD 01 · `Ctrl/⌘ + W` close · `Ctrl/⌘ + M` minimize · `Esc` closes menus & previews
- **Mobile (≤ 768 px)** — the same collage on a taller scroll canvas (~1360 px), one-line taskbar at the bottom, a tap opens a bottom sheet
- **Display presets** — `Lab → Win2K Teal / CRT Phosphor` (the phosphor wallpaper from the previous skin is kept as a background preset)

## Edit everything in one file

All copy, links, projects, archive items and icon positions live in **`js/data.js`**:

| Key | What it controls |
| --- | --- |
| `site` | Handle, location, links, About lines, About tip |
| `desk.icons` | Desktop icons: `x`/`y` (desktop centre, 0–1), `mx`/`my` (phone centre on the scroll canvas), `size`/`msize` (icon box px — ~146 px everywhere so each silhouette reads at ~140 px), `dur`/`delay`/`sway` (drift), `pixel: true` keeps a sprite crisp |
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
  accent: "#000080",
  preview: { type: "code", url: "github.com/you/repo", code: ["hello()"] },
  links: { live: "https://example.com/", source: "https://github.com/you/repo" }
}
```

`preview.type` accepts `"web"`, `"table"`, `"code"` or `"tetris"`.

## Run locally

No dependencies — just serve the folder:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## File map

```
index.html            page shell, meta tags, wallpaper <picture>, Win2K taskbar
css/style.css         Windows 2000 skin: teal desktop, bevel chrome, taskbar/Start menu, CD Player, BSOD_TETRIS
js/data.js            ← editable content (everything on the desktop)
js/app.js             desktop OS: icons, taskbar, windows, menus, lightbox, viewer, CD player, lab, tetris
js/audio.js           Web Audio UI chimes + 8-bit tetris blips (no files)
assets/art/crt-phosphor-bg.webp     CRT phosphor wallpaper (CRT Phosphor preset, 1920×1080)
assets/wallpaper-crt-phosphor.jpg   JPEG fallback (og:image, legacy <img>)
assets/art/thermal-chrome.webp      previous holographic chrome wallpaper (kept in Archive 04_thermal)
assets/wallpaper-acid*.{webp,jpg}   previous acid-green wallpaper (used by Archive 01_mercury)
assets/art/           abstract acid / dither / VHS / thermal artwork files for the Archive
assets/icons/         10 hand-cut 256 px PNG icons (cut out from photos/sprites)
assets/gallery/       the six motion signals — 2 GIF loops (+ posters), 4 webp stills
docs/preview.jpg      README preview
```

## Notes

- **CD 01** plays only official streams: each track loads its official YouTube video through the IFrame Player API (youtube-nocookie.com). If YouTube refuses to embed, the player switches to the track's official Apple Music or Spotify embed. No MP3s or other audio files are hosted in this repository.
- **BSOD_TETRIS.EXE** is self-contained canvas code in `js/app.js`; the best score is stored in `localStorage` (`eunbino.archive.tetris.best.v1`).
- The two signal GIFs are resized, recoloured and re-timed copies of the source loops so a page load stays light; the four stills are webp at ≤ 760 px. All of it lives in `assets/gallery/`.
- All artwork in `assets/` is original — no third-party photos or copyrighted characters.
- Icon positions, the display settings, the tetris best score and the Work grid/list choice are remembered per browser in `localStorage`. **Reset Desktop** restores everything.
- Everything runs client-side; there is no backend and no analytics.

## Links

- GitHub: https://github.com/eunbino
- Live site: https://eunbino.github.io/eunbino-archive/
