# eunbino.archive

Personal web archive that runs as a small Windows 2000 desktop in the browser:
the Bliss meadow wallpaper (blue sky, clouds and a green hill), eleven classic small
desktop icons, a bottom taskbar with a Start menu, `#C0C0C0` beveled windows with
navy gradient title bars, a Notepad-style About/Info page, Explorer bodies for
Game and Archive, a classic CD Player panel for four official streams, a display
lab, and three brain mini-games (`BSOD_TETRIS.EXE`, `GYEOLHAP.EXE`, `CIPHER.EXE`)
that run in their own Win2K windows.

Pure HTML + CSS + vanilla JS. No framework, no build step, no audio files hosted.

**Live:** https://eunbino.github.io/eunbino-archive/

![eunbino.archive preview](docs/preview.jpg)

## What's on the desktop

| Icon | What it is |
| --- | --- |
| `Game` | Explorer-style mini-game folder — exactly three launcher cards (`BSOD_TETRIS.EXE`, `GYEOLHAP.EXE`, `CIPHER.EXE`); click or tap a card to run the game window |
| `Archive` | The icon sheet — the eleven desktop icon sprites only (the Archive sprite is an animated low-poly head GIF); click a card for its preview |
| `CD 01` | Classic CD Player — Artist / Track dropdowns, seek slider, volume, transport buttons, 4 official streams (Apple Music / Spotify fallback) |
| `Info` | Notepad-style spec sheet and notes |
| `@` | Contact card — copy the handle, the GitHub URL or the email |
| `Lab` | System message + loading bar, launch buttons for all three games, display presets (`Bliss` / `Win2K Teal` / `CRT Phosphor`), sliders, signal feed |
| `orb` | The pixel eye — opens one of the three signal GIFs at random (never the same twice in a row) and loops just that one until closed; close and reopen to roll another |
| `CRT 01` | Game CRT monitor — launches `BSOD_TETRIS.EXE` |
| `CALL` | Flip phone — launches `CIPHER.EXE` (Bulls & Cows) |
| `???` | Red question marks — launches `GYEOLHAP.EXE` (결! 합!) |
| `Rules` | Low-poly scientist — opens `RULES.TXT`: the `???` and `CALL` game rules with a `KO | EN` toggle |

Also included:

- **Taskbar & Start menu** — `Start` with flag mark (About, Game, Archive, CD 01, Info, Lab, Rules, BSOD Tetris.exe, Programs ▸, Signals, Contact, Reset Desktop, Shut Down…), open-window tabs, sunken tray with sound toggle and live KST clock. `Programs ▸` lists the three games: `BSOD Tetris.exe`, `GYEOLHAP.EXE`, `CIPHER.EXE`
- **Windows** — classic 2px bevel frames, navy gradient title bars, right-hand `_ □ ×` buttons, a `File Edit View Help` strip in every window, click-to-focus, drag by the title bar, double-click the title bar to zoom, status bars
- **BSOD_TETRIS.EXE** — binary tetris on a `#0000FF` blue screen: white `0`/`1` blocks, ghost pieces, 7 tetrominoes with wall kicks, `SCORE / LINES / LEVEL / NEXT / BEST` (best saved in `localStorage`), `11111111 → 00000000` line-clear flash, BSOD game-over screen with `[R] REBOOT / RETRY`, 8-bit square blips (respects the sound toggle), keyboard (`← → ↑ Z X ↓ Space P R`) and big touch buttons on phones; pauses when the window loses focus
- **GYEOLHAP.EXE** — The Genius 「결! 합!」 on a 3×3 board: each card carries three attributes — shape (cut-out photo objects: circle = cheeseburger, triangle = potato wedges, square = Big Mac box), ink black / red / blue, ground white `#FFFFFF` / slate gray `#8E949E` / dark `#161A22`. Every object is the same normalised grayscale plate with its ink (`#15171C` / `#F02222` / `#1E5EFF`) `multiply`-blended over the silhouette on all three grounds, so the same colour reads identically wherever it sits — black stays charcoal and only gains a thin neutral rim on the dark ground. Every round is dealt so the board holds 2–6 valid HAPs (all-same or all-different on every attribute). `HAP!` judges three selected cards — picked cards get a thick `#FFE600` frame, a black outer outline, a raised shadow and a numbered yellow badge `1 / 2 / 3`, while the rest of the board dims (+1, logged under FOUND HAPs; wrong or repeat −1), `GYEOL!` pays +3 and clears the round only when no HAP is left (−1 and a plain `NOT GYEOL!` otherwise, no count spoiler), `HINT` blinks one card of an unfound HAP (3 per board), `NEW` re-deals; SCORE · FOUND x/y · ROUND · BEST (`localStorage`)
- **CIPHER.EXE** — Win2K security terminal (Bulls & Cows): secret code of 4 (or 3) distinct digits, 10 tries. Each guess scores `S` (strike: digit + spot), `B` (ball: digit, wrong spot) or `OUT` (no digit matches). The four digit slots are tappable buttons (tap one to move the yellow cursor frame there), the big on-screen keypad (`0–9`, `DEL`, `ENTER`) and the desktop keyboard (`0–9`, `Backspace`, `Enter`) both work, a repeated digit flashes the key and reports `ALREADY USED`, `HINT` reveals one digit, `NEW CODE` resets, `ACCESS GRANTED` / `ACCESS DENIED` dialogs reveal the code, update `BEST` and offer a new round
- **Signal viewer** — `orb` plays one of three looping GIF signals picked at random each time it is opened (never the one shown last time), centred with `object-fit: contain` and no cropping; there is no pager or timer in the orb window. `Start ▸ Signals` / the Lab signal feed opens the full paged viewer for all three, where the middle button pauses on the poster frame
- **Rules (`RULES.TXT`)** — Win2K help window with `KO | EN` tabs (KO by default). Covers `???` / `GYEOLHAP.EXE` (3×3 board, object · color · ground values, `HAP!`, `GYEOL!`, `HINT`, `NEW`, score) and `CALL` / `CIPHER.EXE` (4- or 3-digit code, `S` strike / `B` ball / `OUT`, 10 tries, `HINT`, `NEW CODE`, `BEST`)
- **Classic icon layout** — eleven icons at ~60 px, straight, still (no drift), in a tight top-left 2 × 6 grid on a fresh Windows 2000 desktop — column 1 `Game, ???, CD 01, Info, Lab, Rules`, column 2 `@, orb, CRT 01, CALL, Archive` (desktop padding 16 px; phone left 12 px / top 14 px, ~81 px rows); drag any icon on desktop and the positions are saved to `localStorage`
- **Keyboard** — `Ctrl/⌘ + 1…4` open About / Game / Archive / CD 01 · `Ctrl/⌘ + W` close · `Ctrl/⌘ + M` minimize · `Esc` closes menus & previews
- **Mobile (≤ 768 px)** — top-left 2 × 6 icon grid (60 px) on the original meadow photo (all eleven fit one screen above the taskbar, no scroll), and the Win2K taskbar molded into the curved bottom bezel (controls ride the tube bow), a tap opens a bottom sheet
- **Display presets** — `Lab → Bliss / Win2K Teal / CRT Phosphor` (Bliss meadow is the default; the teal and phosphor wallpapers stay as presets)

## Edit everything in one file

All copy, links, game cards, archive items and icon positions live in **`js/data.js`**:

| Key | What it controls |
| --- | --- |
| `site` | Handle, location, links, About lines, About tip |
| `desk.icons` | Desktop icons: `x`/`y` (desktop centre, 0–1 — the 2-column grid), `size`/`msize` (icon box px — 60 px desktop / 56 px phone), `app` (what opens: `orb`, `rules`, or `tetris` / `cipher` / `gyeolhap`), `pixel: true` keeps a sprite crisp |
| `gallery` | The three signal GIFs (`glitch-figure.gif`, `color-bars.gif`, `noise-portrait.gif`) — `id`, `kind` `gif`, `src`, `poster`, `title`, `note`. `orb` picks one at random per open |
| `games` | Game launcher cards — `title` (EXE name), `run` (app id: `tetris` / `gyeolhap` / `cipher`), `icon`, `blurb`, `tags`, `accent` |
| `archive` | The Archive icon sheet — the 11 desktop icons: `title` (file name), `kind` (`png` / `gif`), `year` (sprite size), `image`, `blurb`, optional `action` + `cta` |
| `tracks` | CD 01 playlist — 4 songs with `youtubeId` plus `appleId` / `spotifyId` fallback embeds and external links |
| `info` | Info window spec rows and notes |
| `contact` | Contact heading, blurb and note |
| `orbQuotes` | Short lines the orb says when poked |

Example — the Game folder card shape:

```js
{
  title: "MYGAME.EXE",
  run: "tetris",                       // app id the card launches
  icon: "assets/icons/crt01.png",      // 256 px sprite shown on the card
  accent: "#0000E8",
  blurb: "One line about the game.",
  tags: ["arcade"]
}
```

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
assets/art/bliss-desktop.webp       Bliss meadow wallpaper, 1440×900 (default desktop)
assets/art/bliss-mobile.webp        Bliss meadow wallpaper, 640×1136 (phones + default)
assets/art/crt-phosphor-bg.webp     CRT phosphor wallpaper (CRT Phosphor preset, 1920×1080)
assets/wallpaper-crt-phosphor.jpg   JPEG fallback (og:image, legacy <img>)
assets/art/thermal-chrome.webp      previous holographic chrome wallpaper (kept in Archive 04_thermal)
assets/wallpaper-acid*.{webp,jpg}   previous acid-green wallpaper (used by Archive 01_mercury)
assets/art/           abstract acid / dither / VHS / thermal artwork files for the Archive
assets/icons/         10 hand-cut 256 px PNG icons + archive.gif (192 px, 14-frame loop)
assets/gallery/       the three signal GIFs (glitch-figure · color-bars · noise-portrait) + posters
assets/og-preview.jpg 1200×630 link-preview card (og:image / twitter:image)
docs/preview.jpg      README preview
```

## Notes

- **CD 01** plays only official streams: each track loads its official YouTube video through the IFrame Player API (youtube-nocookie.com). If YouTube refuses to embed, the player switches to the track's official Apple Music or Spotify embed. No MP3s or other audio files are hosted in this repository.
- **BSOD_TETRIS.EXE** is self-contained canvas code in `js/app.js`; the best score is stored in `localStorage` (`eunbino.archive.tetris.best.v1`).
- The three signal GIFs live in `assets/gallery/` untouched (frames, delays and infinite loop kept); `*-poster.jpg` are frame-1 stills used while paused and as thumbnails.
- `archive.gif` is the desktop `Archive` icon: a 14-frame low-poly head turntable cut out of its black backdrop with 1-bit GIF transparency (192×192, original 70/60 ms delays, infinite loop).
- `rules.png` is the cut-out low-poly scientist (256×256 RGBA, flat 128-gray backdrop flood-filled from the top/left/right frame edges, 3 px rim matted and colour-decontaminated).
- `og-preview.jpg` (1200×630) is the link-preview card: the inner monitor + trackball scene from the retro CRT shot, scaled to the card height and centred on its own navy backdrop (no cropping).
- The Bliss meadow wallpaper is the owner's own meadow photo (`IMG_4021`), cropped to 16:10 for desktop and kept full-frame for phones (WebP).
- All other artwork in `assets/` is original — no third-party photos or copyrighted characters.
- Icon positions, the display settings, the best scores (`tetris`, `gyeolhap`, `cipher`) are remembered per browser in `localStorage`. **Reset Desktop** restores everything (Bliss meadow included).
- Everything runs client-side; there is no backend and no analytics.

## Links

- GitHub: https://github.com/eunbino
- Live site: https://eunbino.github.io/eunbino-archive/
