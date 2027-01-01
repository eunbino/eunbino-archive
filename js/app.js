/* ══════════════════════════════════════════════════════════════════
   eunbino.archive — app.js
   The desktop OS: icons, windows, dock, menus, lightbox, CRT lab.
   Pure vanilla JS — no framework, no build step.
   ══════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  const DATA = window.ARCHIVE_DATA;
  const Sound = window.ArchiveAudio;

  /* ── tiny helpers ──────────────────────────────────────────── */
  const $  = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (s) => String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const pad2 = (n) => String(n).padStart(2, "0");
  const fmtTime = (sec) => {
    sec = Math.max(0, Math.floor(sec || 0));
    return Math.floor(sec / 60) + ":" + pad2(sec % 60);
  };
  const isMobile = () => window.matchMedia("(max-width: 768px)").matches;
  const coarse = () => window.matchMedia("(hover: none), (pointer: coarse)").matches;

  /* iOS-safe tap activation. Safari on iPhone sometimes drops the synthetic
     click for taps inside transformed / scrolling layers, and a tap that
     opens a window in the pointerdown handler never delivers the click to
     the button at all. So a touch/pen tap is committed on pointerup when the
     finger stayed on the same control (no scroll), and the click that may
     follow is ignored so nothing fires twice. Mouse and keyboard still go
     through click. `act(target)` returns truthy when it handled the tap. */
  /* the synthetic click that follows a tap already committed on pointerup is
     swallowed once at the capture phase — the tap may have just opened a
     window or re-rendered the keypad under the finger, so that late click
     would otherwise land on a different control (a card, a tile, a key). */
  let tapSwallow = 0, tapSwallowTimer = 0;
  document.addEventListener("click", (e) => {
    if (tapSwallow > 0) { tapSwallow -= 1; e.stopPropagation(); e.preventDefault(); }
  }, true);
  function swallowTapClick() {
    tapSwallow = 1;
    clearTimeout(tapSwallowTimer);
    tapSwallowTimer = setTimeout(() => { tapSwallow = 0; }, 420);
  }

  function wireTap(root, act) {
    let id = null, sx = 0, sy = 0, st = 0, down = null, moved = false;
    const pick = (t) => (t && t.closest ? t.closest("button, [data-run]") : null);
    root.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      id = e.pointerId; sx = e.clientX; sy = e.clientY; st = Date.now(); moved = false;
      down = pick(e.target);
    });
    root.addEventListener("pointermove", (e) => {
      if (e.pointerId !== id) return;
      if (Math.abs(e.clientX - sx) > 12 || Math.abs(e.clientY - sy) > 12) moved = true;
    });
    root.addEventListener("pointerup", (e) => {
      if (e.pointerId !== id) return;
      const t0 = down;
      const ok = !moved && Date.now() - st <= 900;
      id = null; down = null;
      if (!t0 || !ok || !t0.isConnected) return;
      const up = pick(document.elementFromPoint(e.clientX, e.clientY) || e.target);
      if (up !== t0) return;
      let handled = false;
      try { handled = act(t0, e); } catch (err) { /* never leave the tap dead */ }
      if (handled) swallowTapClick();
    });
    root.addEventListener("pointercancel", () => { id = null; down = null; moved = true; });
    root.addEventListener("click", (e) => {
      /* only keyboard / programmatic clicks get here — taps were committed
         on pointerup and their follow-up click was swallowed above */
      try { act(e.target, e); } catch (err) {}
    });
  }

  const LS = {
    pos: "eunbino.archive.positions.v2",   /* v2: Win2K classic 2-column icon grid */
    lab: "eunbino.archive.lab.v4",        /* v4: Windows 2000 Bliss meadow default (teal / phosphor in Lab) */
    tetrisBest: "eunbino.archive.tetris.best.v1",
    gyeolBest: "eunbino.archive.gyeolhap.best.v1",
    cipherBest: "eunbino.archive.cipher.best.v1"
  };
  function lsGet(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode */ }
  }

  /* ── State ─────────────────────────────────────────────────── */
  const state = {
    positions: lsGet(LS.pos, {}) || {},
    selectedIcon: null,
    zTop: 100,
    focused: null,           // app id
    apps: {},                // id → { id, el, status, placed }
    cascade: 0,
    lab: Object.assign({ scan: 0, tint: 0, bloom: 0, contrast: 0, bg: "bliss" }, lsGet(LS.lab, {}) || {}),
    soundOn: false,
    orbTick: 0,
    viewers: {}              // app id → { idx, playing, timer }
  };

  let toastTimer = null;
  function toast(msg) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("is-visible"), 2200);
  }

  /* ══════════════════════════════════════════════════════════════
     WINDOWS 2000 SHELL — Start menu, taskbar tabs, tray clock
     ══════════════════════════════════════════════════════════════ */
  const START_ITEMS = [
    { app: "about",   label: "About",           key: "A", icon: "assets/icons/info.png?v=20270101" },
    { app: "work",    label: "Game",            key: "G", icon: "assets/icons/work.png" },
    { app: "archive", label: "Archive",         key: "A", icon: "assets/icons/archive.gif?v=20270101e" },
    { app: "cd",      label: "CD 01",           key: "C", icon: "assets/icons/cd.png?v=20270101" },
    { app: "info",    label: "Info",            key: "I", icon: "assets/icons/info.png?v=20270101" },
    { app: "lab",     label: "Lab",             key: "L", icon: "assets/icons/lab.png" },
    { app: "rules",   label: "Rules",           icon: "assets/icons/rules.png?v=20270101e" },
    { app: "tetris",  label: "BSOD Tetris.exe", key: "T", bsod: true },
    { sep: true },
    { sub: [
        { app: "work",    label: "Game",            icon: "assets/icons/work.png" },
        { app: "archive", label: "Archive",         icon: "assets/icons/archive.gif?v=20270101e" },
        { app: "cd",      label: "CD 01",           icon: "assets/icons/cd.png?v=20270101" },
        { app: "lab",     label: "Lab",             icon: "assets/icons/lab.png" },
        { app: "tetris",  label: "BSOD Tetris.exe", bsod: true },
        { app: "gyeolhap", label: "GYEOLHAP.EXE", icon: "assets/icons/unknown.png" },
        { app: "cipher",   label: "CIPHER.EXE",   icon: "assets/icons/call.png" }
      ], label: "Programs", key: "P", icon: "assets/icons/info.png?v=20270101" },
    { app: "gallery", label: "Signals",         key: "S", icon: "assets/icons/crt01.png" },
    { app: "contact", label: "Contact",         key: "O", icon: "assets/icons/at.png" },
    { sep: true },
    { action: "reset", label: "Reset Desktop",  key: "R", icon: "assets/icons/lab.png" },
    { shut: true, label: "Shut Down...",        key: "U" }
  ];

  let startOpen = false;

  function startLabel(label, key) {
    if (!key) return esc(label);
    const i = label.toLowerCase().indexOf(key.toLowerCase());
    if (i < 0) return esc(label);
    return esc(label.slice(0, i)) + "<u>" + esc(label[i]) + "</u>" + esc(label.slice(i + 1));
  }
  function startIcon(it) {
    if (it.bsod) return `<span class="tb-ico-bsod" aria-hidden="true">0</span>`;
    if (it.shut) return `<span class="tb-ico-shut" aria-hidden="true"></span>`;
    if (it.icon) return `<img src="${esc(it.icon)}" alt="" aria-hidden="true">`;
    return `<span class="tb-ico-blank" aria-hidden="true"></span>`;
  }
  function renderStartItem(it) {
    if (it.sep) return `<div class="tb-sm-sep" role="separator"></div>`;
    if (it.sub) {
      return `<div class="tb-sm-row has-sub">
        <button type="button" class="tb-sm-item" role="menuitem" aria-haspopup="true"><span class="tb-sm-ic">${startIcon(it)}</span><span class="tb-sm-lbl">${startLabel(it.label, it.key)}</span><span class="tb-sm-arrow" aria-hidden="true">▸</span></button>
        <div class="tb-sm-sub" role="menu">${it.sub.map((c) => `<button type="button" class="tb-sm-item" role="menuitem"${c.app ? ` data-app="${c.app}"` : ""}><span class="tb-sm-ic">${startIcon(c)}</span><span class="tb-sm-lbl">${esc(c.label)}</span></button>`).join("")}</div>
      </div>`;
    }
    if (it.shut) {
      return `<button type="button" class="tb-sm-item" role="menuitem" data-shut="1"><span class="tb-sm-ic">${startIcon(it)}</span><span class="tb-sm-lbl">${startLabel(it.label, it.key)}</span></button>`;
    }
    const attr = it.app ? ` data-app="${it.app}"` : ` data-action="${it.action}"`;
    return `<button type="button" class="tb-sm-item" role="menuitem"${attr}><span class="tb-sm-ic">${startIcon(it)}</span><span class="tb-sm-lbl">${startLabel(it.label, it.key)}</span></button>`;
  }

  function setStart(open) {
    startOpen = !!open;
    const btn = $("#startBtn"), menu = $("#startMenu");
    if (!btn || !menu) return;
    menu.hidden = !startOpen;
    btn.setAttribute("aria-expanded", startOpen ? "true" : "false");
    btn.classList.toggle("is-open", startOpen);
    if (!startOpen) $$(".tb-sm-row.is-open", menu).forEach((r) => r.classList.remove("is-open"));
  }

  function renderTaskbar() {
    const host = $("#taskbarTasks");
    if (!host) return;
    const open = Object.keys(APPS).filter((id) => state.apps[id] && state.apps[id].status !== "closed");
    host.innerHTML = open.map((id) => {
      const app = state.apps[id];
      const def = APPS[id];
      const active = app.status === "open" && state.focused === id;
      const ico = def.bsod ? `<span class="tb-ico-bsod" aria-hidden="true">0</span>` : `<img src="${esc(def.icon || "")}" alt="" aria-hidden="true">`;
      return `<button type="button" class="tb-task${active ? " is-active" : ""}${app.status === "minimized" ? " is-min" : ""}" data-app="${id}" aria-pressed="${active ? "true" : "false"}" title="${esc(def.title)}">
        <span class="tb-task-ic" aria-hidden="true">${ico}</span><span class="tb-task-txt">${esc(def.title)}</span></button>`;
    }).join("");
    layoutTaskbar(crtMetrics());
  }

  function initTaskbar() {
    const items = $("#startItems");
    const startBtn = $("#startBtn");
    const tasks = $("#taskbarTasks");
    if (!items || !startBtn || !tasks) return;
    items.innerHTML = START_ITEMS.map(renderStartItem).join("");
    startBtn.addEventListener("click", (e) => { e.stopPropagation(); setStart(!startOpen); Sound.chime("tick"); });
    items.addEventListener("click", (e) => {
      const btn = e.target.closest(".tb-sm-item");
      if (!btn || btn.classList.contains("has-sub-item")) return;
      if (btn.parentElement.classList.contains("has-sub") && btn.getAttribute("aria-haspopup") === "true") return;
      if (btn.dataset.shut) { setStart(false); toast("It is now safe to turn off your computer."); return; }
      if (!btn.dataset.app && !btn.dataset.action) return;
      setStart(false);
      Sound.chime("tick");
      if (btn.dataset.app) openApp(btn.dataset.app);
      else if (btn.dataset.action) handleAction(btn.dataset.action);
    });
    $$(".tb-sm-row.has-sub", items).forEach((row) => {
      const trigger = row.querySelector(":scope > .tb-sm-item");
      row.addEventListener("mouseenter", () => row.classList.add("is-open"));
      row.addEventListener("mouseleave", () => row.classList.remove("is-open"));
      trigger.addEventListener("click", (e) => { e.stopPropagation(); row.classList.toggle("is-open"); });
    });
    tasks.addEventListener("click", (e) => {
      const b = e.target.closest(".tb-task");
      if (!b) return;
      const id = b.dataset.app;
      const app = state.apps[id];
      if (!app) return;
      if (app.status === "minimized") { restoreApp(id); return; }
      if (state.focused === id) { minimizeApp(id); return; }
      focusWindow(app.el);
      Sound.chime("tick");
    });
    renderTaskbar();
  }

  /* the Win2K taskbar replaces the old menu bar; kept as a no-op hook for callers */
  function syncMenuBar() {}

  /* per-window File / Edit / View / Help strip */
  const WIN_MENUS = {
    File: (id) => [
      ...(id === "tetris" ? [{ label: "New Game", action: "tetrisNew", key: "R" }] : []),
      ...(id === "gyeolhap" ? [{ label: "New Board", action: "gyeolNew", key: "N" }] : []),
      ...(id === "cipher" ? [{ label: "New Code", action: "cipherNew", key: "N" }] : []),
      { label: "Close", action: "close", key: "Ctrl+W" }
    ],
    Edit: () => [
      { label: "Copy", action: "copy", key: "Ctrl+C" },
      { label: "Reset Desktop Layout", action: "reset" }
    ],
    View: (id) => [
      { label: "Zoom Window", action: "zoom" },
      ...(id === "tetris" ? [{ label: "Pause / Resume", action: "tetrisPause", key: "P" }] : []),
      ...(id === "gyeolhap" ? [{ label: "Hint", action: "gyeolHint" }] : []),
      ...(id === "cipher" ? [{ label: "Hint", action: "cipherHint" }] : [])
    ],
    Help: () => [
      { label: "About eunbino.archive", app: "about" }
    ]
  };

  function handleAction(action) {
    switch (action) {
      case "close":
        if (state.focused) closeApp(state.focused);
        break;
      case "minimize":
        if (state.focused) minimizeApp(state.focused);
        break;
      case "zoom":
        if (state.focused && state.apps[state.focused]) toggleMax(state.apps[state.focused].el);
        break;
      case "phosphor":
        togglePhosphor();
        break;
      case "tetrisNew":
        tetrisNewGame();
        break;
      case "tetrisPause":
        tetrisTogglePause();
        break;
      case "gyeolNew":
        ghNewBoard();
        break;
      case "gyeolHint":
        ghHint();
        break;
      case "cipherNew":
        cpNewCode();
        break;
      case "cipherHint":
        cpHint();
        break;
      case "copy":
        toast("nothing selected to copy");
        break;
      case "sound":
        toggleSound();
        break;
      case "reset":
        resetLayout();
        break;
      default:
        break;
    }
  }

  /* ── Tray clock (KST) ──────────────────────────────────────── */
  function menuClockText(d) {
    const tz = { timeZone: "Asia/Seoul" };
    const hm = d.toLocaleTimeString("en-US", Object.assign({ hour: "numeric", minute: "2-digit" }, tz));
    return hm.replace(/\u202F/g, " ");
  }
  function tickClock() {
    const now = new Date();
    const el = $("#tbClock");
    if (el) {
      el.textContent = menuClockText(now);
      el.title = now.toLocaleDateString("en-US", { timeZone: "Asia/Seoul", weekday: "long", year: "numeric", month: "long", day: "numeric" }) + " · KST";
    }
  }

  /* ── Sound toggle (UI chimes; off by default) ──────────────── */
  function toggleSound(force) {
    state.soundOn = typeof force === "boolean" ? force : !state.soundOn;
    Sound.setUiSound(state.soundOn);
    const b = $("#soundToggle");
    if (b) {
      b.classList.toggle("is-on", state.soundOn);
      b.setAttribute("aria-pressed", state.soundOn ? "true" : "false");
      b.title = state.soundOn ? "Sound on" : "Sound off";
    }
    toast(state.soundOn ? "sound on" : "sound off");
  }

  /* ══════════════════════════════════════════════════════════════
     DESKTOP ICONS
     ══════════════════════════════════════════════════════════════ */
  function buildDesktop() {
    const desk = $("#desktop");
    desk.innerHTML = "";
    DATA.desk.icons.forEach((icon) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "desk-icon" + (icon.app === "orb" ? " is-orb" : "") + (icon.pixel ? " is-pixel" : "");
      btn.dataset.id = icon.id;
      btn.dataset.app = icon.app;
      const stored = state.positions[icon.id] || { x: icon.x, y: icon.y };
      btn.style.left = (stored.x * 100).toFixed(3) + "%";
      btn.style.top = (stored.y * 100).toFixed(3) + "%";
      btn.style.setProperty("--w", (icon.size || 82) + "px");
      btn.style.setProperty("--wm", (icon.msize || icon.size || 120) + "px");
      btn.style.setProperty("--dur", (icon.dur || 7.4) + "s");
      btn.style.setProperty("--delay", "-" + (icon.delay || 0) + "s");
      btn.style.setProperty("--sway", String(icon.sway != null ? icon.sway : 1.2));
      btn.style.setProperty("--rot", "0deg");
      btn.setAttribute("aria-label", icon.label + (icon.app === "orb" ? " — poke the orb" : " — open " + icon.label));
      btn.innerHTML =
        `<span class="desk-icon-img"><img src="${esc(icon.icon)}" alt="" draggable="false"></span>` +
        `<span class="desk-icon-label">${esc(icon.label)}</span>`;
      desk.appendChild(btn);
      attachIconEvents(btn, icon);
    });
    layoutIcons();
  }

  /* phones draw the same 2 × 5 icon grid with CSS (see style.css) */
  const M_CANVAS = 1360;

  /* Desktop: a real Windows 2000-style icon column block pinned to the
     top-left corner — 2 columns × 6 rows, 16 px in from the edges.
     Column 1 = Game, ???, CD 01, Info, Lab, Rules;
     column 2 = @, orb, CRT 01, CALL, Archive.
     Dragging an icon still pins it where it was dropped. */
  const DESK_GRID = { padL: 26, padT: 33, gapX: 6, gapY: 2, rows: 6 };
  /* the 6 rows sit on the pillowed glass: outer rows tuck in, the middle rows bow out */
  const DESK_ROW_BOW = [4, 1, -2, -2, 1, 4];

  function layoutIcons() {
    const desk = $("#desktop");
    const mobile = isMobile();
    const W = desk.clientWidth;
    const H = mobile ? M_CANVAS : desk.clientHeight;
    if (!W || !H) return;
    if (mobile) { desk.style.setProperty("--mcanvas", H + "px"); return; }   /* CSS grid on phones */

    const dock = $("#dock");
    const dockTop = dock && dock.offsetHeight ? H - dock.offsetHeight - 24 : H - 24;
    const edge = 4;
    const icons = DATA.desk.icons;
    const nodes = $$(".desk-icon", desk)
      .map((btn) => ({ btn, idx: icons.findIndex((i) => i.id === btn.dataset.id) }))
      .filter((n) => n.idx >= 0);
    if (!nodes.length) return;
    const colW = Math.max(88, ...nodes.map((n) => n.btn.offsetWidth));
    const rowH = Math.max(80, ...nodes.map((n) => n.btn.offsetHeight));

    const items = nodes.map(({ btn, idx }) => {
      const icon = icons[idx];
      const w = btn.offsetWidth, h = btn.offsetHeight;
      const stored = state.positions[icon.id];
      let cx, cy;
      if (stored) {
        cx = clamp(stored.x * W, w / 2 + edge, W - w / 2 - edge);
        cy = clamp(stored.y * H, h / 2 + edge, dockTop - h / 2);
      } else {
        const col = Math.floor(idx / DESK_GRID.rows);
        const row = idx % DESK_GRID.rows;
        cx = DESK_GRID.padL + col * (colW + DESK_GRID.gapX) + w / 2 + (DESK_ROW_BOW[row] || 0);
        cy = DESK_GRID.padT + row * (rowH + DESK_GRID.gapY) + h / 2;
      }
      return { btn, w, h, cx, cy };
    });

    /* dragged icons never sit on top of a neighbour: a few soft pushes
       along the axis of least penetration (the grid itself never moves) */
    const pad = 2;
    for (let iter = 0; iter < 32; iter++) {
      let moved = false;
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i], b = items[j];
          const ox = (a.w + b.w) / 2 + pad - Math.abs(a.cx - b.cx);
          const oy = (a.h + b.h) / 2 + pad - Math.abs(a.cy - b.cy);
          if (ox <= 0 || oy <= 0) continue;
          moved = true;
          if (ox < oy) {
            const dir = a.cx <= b.cx ? 1 : -1;
            a.cx -= dir * ox / 2; b.cx += dir * ox / 2;
          } else {
            const dir = a.cy <= b.cy ? 1 : -1;
            a.cy -= dir * oy / 2; b.cy += dir * oy / 2;
          }
        }
      }
      items.forEach((it) => {
        it.cx = clamp(it.cx, it.w / 2 + edge, W - it.w / 2 - edge);
        it.cy = clamp(it.cy, it.h / 2 + edge, dockTop - it.h / 2);
      });
      if (!moved) break;
    }
    items.forEach((it) => {
      it.btn.style.left = (it.cx / W * 100).toFixed(3) + "%";
      it.btn.style.top = (it.cy / H * 100).toFixed(3) + "%";
    });
    desk.style.removeProperty("--mcanvas");
  }

  function selectIcon(btn) {
    $$(".desk-icon.is-selected").forEach((b) => b.classList.remove("is-selected"));
    if (btn) {
      btn.classList.add("is-selected");
      state.selectedIcon = btn.dataset.id;
    } else {
      state.selectedIcon = null;
    }
  }

  function activateIcon(icon) {
    /* orb bubble — short line on a poke */
    if (icon.app === "orb" && !isMobile()) orbPulse();
    openApp(icon.app);
  }

  function attachIconEvents(btn, icon) {
    let drag = null;

    if (isMobile()) {
      /* phones: native tap + native vertical scroll (no drag, no preventDefault) */
      wireTap(btn, () => {
        selectIcon(btn);
        Sound.chime("tick");
        activateIcon(icon);
        return true;
      });
      btn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectIcon(btn);
          activateIcon(icon);
        }
      });
      return;
    }

    btn.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (isMobile()) return;
      e.preventDefault();
      const deskRect = $("#desktop").getBoundingClientRect();
      const r = btn.getBoundingClientRect();
      drag = {
        id: e.pointerId,
        sx: e.clientX, sy: e.clientY,
        cx: r.left + r.width / 2 - deskRect.left,
        cy: r.top + r.height / 2 - deskRect.top,
        w: r.width, h: r.height,
        moved: false,
        pointerType: e.pointerType
      };
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      btn.classList.add("is-pressing");
    });

    btn.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (isMobile()) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) > 5) {
        drag.moved = true;
        btn.classList.add("is-dragging");
        selectIcon(btn);
      }
      if (drag.moved) {
        const desk = $("#desktop");
        const W = desk.clientWidth, H = desk.clientHeight;
        const cx = clamp(drag.cx + dx, drag.w / 2 + 4, W - drag.w / 2 - 4);
        const cy = clamp(drag.cy + dy, drag.h / 2 + 4, H - drag.h / 2 - 4);
        btn.style.left = (cx / W * 100).toFixed(3) + "%";
        btn.style.top = (cy / H * 100).toFixed(3) + "%";
      }
    });

    const endDrag = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const wasMoved = drag.moved;
      const pType = drag.pointerType;
      drag = null;
      btn.classList.remove("is-dragging", "is-pressing");
      if (wasMoved) {
        const desk = $("#desktop").getBoundingClientRect();
        const r = btn.getBoundingClientRect();
        state.positions[icon.id] = {
          x: clamp((r.left + r.width / 2 - desk.left) / desk.width, 0, 1),
          y: clamp((r.top + r.height / 2 - desk.top) / desk.height, 0, 1)
        };
        lsSet(LS.pos, state.positions);
      } else {
        /* simple click / tap */
        selectIcon(btn);
        Sound.chime("tick");
        if (icon.app === "orb") { orbPulse(); return; }
        const touchLike = pType !== "mouse" || coarse();
        if (touchLike) activateIcon(icon);
      }
    };
    btn.addEventListener("pointerup", endDrag);
    btn.addEventListener("pointercancel", () => {
      drag = null;
      btn.classList.remove("is-dragging", "is-pressing");
    });
    btn.addEventListener("click", (e) => {
      /* touch tap after crossing the mobile breakpoint */
      if (!isMobile()) return;
      e.preventDefault();
      selectIcon(btn);
      Sound.chime("tick");
      activateIcon(icon);
    });

    btn.addEventListener("dblclick", (e) => {
      e.preventDefault();
      activateIcon(icon);
    });

    btn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectIcon(btn);
        activateIcon(icon);
      }
    });
  }

  /* ── Orb easter egg ────────────────────────────────────────── */
  let bubbleTimer = null;
  function orbPulse() {
    const btn = $('.desk-icon[data-app="orb"]');
    if (!btn) return;
    btn.classList.remove("is-pulsing");
    void btn.offsetWidth;
    btn.classList.add("is-pulsing");
    setTimeout(() => btn.classList.remove("is-pulsing"), 1000);

    const quotes = DATA.orbQuotes || ["…"];
    /* rotating index, steps of 3 so it is not purely sequential */
    state.orbTick = (state.orbTick || 0) + 1;
    const q = quotes[(state.orbTick * 3 - 1) % quotes.length];
    showOrbBubble(q);
    Sound.chime("bubble");
    spawnBubbles(3, btn);
  }

  function showOrbBubble(text) {
    const btn = $('.desk-icon[data-app="orb"]');
    const b = $("#orbBubble");
    if (!btn || !b) return;
    b.textContent = text;
    b.classList.add("is-visible");
    requestAnimationFrame(() => {
      const r = btn.getBoundingClientRect();
      const bw = b.offsetWidth, bh = b.offsetHeight;
      let x = r.left + r.width / 2 - bw / 2;
      let y = r.top - bh - 14;
      if (y < 40) y = r.bottom + 10;
      x = clamp(x, 10, window.innerWidth - bw - 10);
      b.style.left = x + "px";
      b.style.top = y + "px";
    });
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => b.classList.remove("is-visible"), 3800);
  }

  /* ══════════════════════════════════════════════════════════════
     WINDOW SYSTEM
     ══════════════════════════════════════════════════════════════ */
  const APPS = {
    about:   { title: "About",   icon: "assets/icons/info.png?v=20270101",    width: 448, height: 252, anchor: "br",     build: buildAbout },
    work:    { title: "Game",    icon: "assets/icons/work.png",    width: 660, height: 364, anchor: "center", build: buildGame },
    archive: { title: "Archive", icon: "assets/icons/archive.gif?v=20270101e", width: 792, height: 576, anchor: "center", build: buildArchive },
    cd:      { title: "CD 01",   icon: "assets/icons/cd.png?v=20270101",      width: 472, height: 512, anchor: "center", build: buildCD },
    info:    { title: "Info",    icon: "assets/icons/info.png?v=20270101",    width: 480, height: 464, anchor: "center", build: buildInfo },
    contact: { title: "Contact", icon: "assets/icons/at.png",      width: 436, height: 300, anchor: "center", build: buildContact },
    lab:     { title: "Lab",     icon: "assets/icons/lab.png",     width: 496, height: 572, anchor: "center", build: buildLab },
    tetris:  { title: "BSOD_TETRIS.EXE", bsod: true, width: 404, height: 742, anchor: "center", build: buildTetris },
    gyeolhap: { title: "GYEOLHAP.EXE", icon: "assets/icons/unknown.png", width: 472, height: 720, anchor: "center", build: buildGyeolhap },
    cipher:  { title: "CIPHER.EXE", icon: "assets/icons/call.png",      width: 436, height: 600, anchor: "center", build: buildCipher },
    gallery: { title: "Gallery", icon: "assets/icons/orb.png",    width: 524, height: 676, anchor: "center", build: buildViewer },
    orb:     { title: "orb",     icon: "assets/icons/orb.png",     width: 524, height: 588, anchor: "center", build: buildOrb },
    rules:   { title: "Rules",   icon: "assets/icons/rules.png?v=20270101e", width: 520, height: 760, anchor: "center", build: buildRules }
  };

  /* paged viewer (Signals) — the orb window rolls its own single signal */
  const VIEWER_START = { gallery: 0 };

  const DOCK_APPS = [
    { id: "work",    label: "Game",    icon: "assets/icons/work.png" },
    { id: "archive", label: "Archive", icon: "assets/icons/archive.gif?v=20270101e" },
    { id: "cd",      label: "CD 01",   icon: "assets/icons/cd.png?v=20270101" },
    { id: "info",    label: "Info",    icon: "assets/icons/info.png?v=20270101" },
    { id: "contact", label: "Contact", icon: "assets/icons/at.png" },
    { id: "orb",     label: "orb",     icon: "assets/icons/orb.png" },
    { id: "lab",     label: "Lab",     icon: "assets/icons/lab.png" }
  ];

  function createWindow(id) {
    const def = APPS[id];
    const el = document.createElement("section");
    el.className = "window";
    el.id = "win-" + id;
    el.dataset.app = id;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", def.title + " window");
    el.innerHTML = `
      <header class="win-bar">
        <span class="win-ico" aria-hidden="true">${def.bsod ? `<span class="win-ico-bsod">0</span>` : `<img src="${esc(def.icon || "")}" alt="">`}</span>
        <div class="win-title">${esc(def.title)}</div>
        <div class="traffic">
          <button type="button" class="tl tl-min" data-win="min" aria-label="Minimize ${esc(def.title)}">
            <svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true"><path d="M2 7.5h6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/></svg>
          </button>
          <button type="button" class="tl tl-max" data-win="max" aria-label="Zoom ${esc(def.title)}">
            <svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true"><rect x="1.6" y="2" width="6.8" height="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M1.6 3.6h6.8" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
          </button>
          <button type="button" class="tl tl-close" data-win="close" aria-label="Close ${esc(def.title)}">
            <svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true"><path d="M2 2l6 6M8 2L2 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/></svg>
          </button>
        </div>
      </header>
      <div class="win-menu" role="menubar" aria-label="${esc(def.title)} menu">
        <button type="button" class="wm-btn" role="menuitem" data-wm="File">File</button>
        <button type="button" class="wm-btn" role="menuitem" data-wm="Edit">Edit</button>
        <button type="button" class="wm-btn" role="menuitem" data-wm="View">View</button>
        <button type="button" class="wm-btn" role="menuitem" data-wm="Help">Help</button>
      </div>
      <div class="win-body">${def.build(id)}</div>`;
    $("#windowsLayer").appendChild(el);
    attachWindowEvents(el, id);
    const after = AFTER_BUILD[id];
    if (after) after(el, id);
    return el;
  }

  function attachWindowEvents(el, id) {
    /* click anywhere → raise + focus */
    el.addEventListener("pointerdown", () => focusWindow(el), true);

    el.querySelectorAll(".tl").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const kind = b.dataset.win;
        if (kind === "close") closeApp(id);
        else if (kind === "min") minimizeApp(id);
        else if (kind === "max") toggleMax(el);
      });
    });

    /* File / Edit / View / Help strip: click opens a small Win2K dropdown */
    const wm = el.querySelector(".win-menu");
    if (wm) {
      wm.addEventListener("click", (e) => {
        const b = e.target.closest(".wm-btn");
        if (!b) return;
        e.stopPropagation();
        const name = b.dataset.wm;
        const prev = wm.querySelector(".wm-drop");
        if (prev && prev.dataset.for === name) { prev.remove(); return; }
        if (prev) prev.remove();
        wm.querySelectorAll(".wm-btn.is-open").forEach((x) => x.classList.remove("is-open"));
        b.classList.add("is-open");
        const list = (WIN_MENUS[name] ? WIN_MENUS[name](id) : []);
        const drop = document.createElement("div");
        drop.className = "wm-drop";
        drop.dataset.for = name;
        drop.innerHTML = list.map((it) => `<button type="button" class="wm-item"${it.app ? ` data-app="${it.app}"` : ` data-action="${it.action}"`}><span>${esc(it.label)}</span>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ""}</button>`).join("");
        b.parentNode.appendChild(drop);
        drop.style.left = b.offsetLeft + "px";
        drop.addEventListener("click", (ev) => {
          const ib = ev.target.closest(".wm-item");
          if (!ib) return;
          ev.stopPropagation();
          drop.remove();
          b.classList.remove("is-open");
          Sound.chime("tick");
          if (ib.dataset.app) openApp(ib.dataset.app);
          else handleAction(ib.dataset.action);
        });
      });
      wm.addEventListener("mouseleave", () => {
        const d = wm.querySelector(".wm-drop");
        if (d) { d.remove(); wm.querySelectorAll(".wm-btn.is-open").forEach((x) => x.classList.remove("is-open")); }
      });
    }

    /* drag by the title bar */
    const bar = el.querySelector(".win-bar");
    let drag = null;
    bar.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".tl")) return;
      if (isMobile()) return;
      if (el.classList.contains("is-max")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const r = el.getBoundingClientRect();
      const lr = $("#windowsLayer").getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left - lr.left, oy: r.top - lr.top, w: r.width };
      try { bar.setPointerCapture(e.pointerId); } catch (err) {}
      el.classList.add("is-dragging");
      e.preventDefault();
    });
    bar.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const lr = $("#windowsLayer").getBoundingClientRect();
      const x = clamp(drag.ox + (e.clientX - drag.sx), -drag.w + 150, lr.width - 150);
      const y = clamp(drag.oy + (e.clientY - drag.sy), 0, lr.height - 46);
      el.style.left = x + "px";
      el.style.top = y + "px";
    });
    const stop = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      el.classList.remove("is-dragging");
    };
    bar.addEventListener("pointerup", stop);
    bar.addEventListener("pointercancel", stop);
    bar.addEventListener("dblclick", (e) => {
      if (e.target.closest(".tl")) return;
      toggleMax(el);
    });
  }

  function placeWindow(el, id) {
    const def = APPS[id];
    const layer = $("#windowsLayer").getBoundingClientRect();
    const W = layer.width, H = layer.height;
    const w = Math.min(def.width, Math.max(300, W - 24));
    const h = Math.min(def.height, Math.max(280, H - 24));
    el.style.width = w + "px";
    el.style.height = h + "px";
    let left, top;
    if (def.anchor === "br") {
      left = W - w - 44;
      top = H - h - 122;
    } else {
      const k = state.cascade++ % 5;
      left = (W - w) / 2 + (k - 2) * 28;
      top = (H - h) / 2 - 14 + (k - 2) * 22;
    }
    el.style.left = clamp(left, 8, Math.max(8, W - w - 8)) + "px";
    el.style.top = clamp(top, 8, Math.max(8, H - h - 8)) + "px";
  }

  function focusWindow(el) {
    if (!el) return;
    const id = el.dataset.app;
    const app = state.apps[id];
    if (!app || app.status !== "open" || app.el.style.display === "none") return;
    state.zTop += 1;
    el.style.zIndex = String(state.zTop);
    state.focused = id;
    if (id !== "tetris") tetrisPause(true);
    $$(".window.is-focused").forEach((w) => { if (w !== el) w.classList.remove("is-focused"); });
    el.classList.add("is-focused");
    syncMenuBar();
    syncDockStates();
  }

  function openApp(id) {
    if (!APPS[id]) return;
    let app = state.apps[id];
    const isNew = !app;

    if (!app) {
      const el = createWindow(id);
      app = state.apps[id] = { id, el, status: "closed", placed: false };
    }
    const el = app.el;
    const wasMin = app.status === "minimized";
    const wasClosed = app.status === "closed";

    /* If a close animation was pending, cancel it */
    el.classList.remove("is-closing");
    el.style.display = "";

    if (!app.placed && !isMobile()) { placeWindow(el, id); app.placed = true; }
    if (isMobile()) el.classList.remove("is-max");

    el.classList.remove("is-minimized");
    app.status = "open";

    /* pop-in transition for newly opened windows */
    if (wasClosed) {
      el.classList.add("is-entering");
      void el.offsetWidth;
      requestAnimationFrame(() => el.classList.remove("is-entering"));
    }

    focusWindow(el);
    Sound.chime(wasMin ? "restore" : "open");
    syncDockStates();
    const after = AFTER_OPEN[id];
    if (after) after(el, id);
  }

  function closeApp(id) {
    const app = state.apps[id];
    if (!app || app.status === "closed") return;
    if (id === "tetris") tetrisHalt();
    app.status = "closed";
    const el = app.el;
    el.classList.remove("is-focused", "is-minimized", "is-entering");
    el.classList.add("is-closing");
    const hide = () => { if (app.status === "closed") { el.style.display = "none"; el.classList.remove("is-closing"); } };
    setTimeout(hide, 170);
    if (id === "cd") destroyEmbed(app.el);   /* unload the official embed → audio stops */
    if (id === "orb") orb.needRoll = true;   /* next open rolls a new signal */
    if (VIEWER_START[id] != null) viewerPause(id);
    Sound.chime("close");
    if (state.focused === id) {
      state.focused = null;
      const nextApp = Object.values(state.apps)
        .filter((a) => a.status === "open")
        .sort((a, b) => (parseInt(b.el.style.zIndex, 10) || 0) - (parseInt(a.el.style.zIndex, 10) || 0))[0];
      if (nextApp) focusWindow(nextApp.el);
    }
    syncMenuBar();
    syncDockStates();
  }

  function minimizeApp(id) {
    const app = state.apps[id];
    if (!app || app.status !== "open") return;
    if (id === "tetris") tetrisPause(true);
    app.status = "minimized";
    const el = app.el;
    el.classList.remove("is-focused");
    el.classList.add("is-minimized");
    setTimeout(() => { if (app.status === "minimized") el.style.display = "none"; }, 210);
    if (id === "cd") destroyEmbed(app.el);
    if (VIEWER_START[id] != null) viewerPause(id);
    Sound.chime("min");
    if (state.focused === id) {
      state.focused = null;
      const nextApp = Object.values(state.apps)
        .filter((a) => a.status === "open")
        .sort((a, b) => (parseInt(b.el.style.zIndex, 10) || 0) - (parseInt(a.el.style.zIndex, 10) || 0))[0];
      if (nextApp) focusWindow(nextApp.el);
    }
    syncMenuBar();
    syncDockStates();
  }

  function restoreApp(id) {
    const app = state.apps[id];
    if (!app || app.status !== "minimized") return;
    app.el.style.display = "";
    void app.el.offsetWidth;
    app.el.classList.remove("is-minimized");
    app.status = "open";
    focusWindow(app.el);
    Sound.chime("restore");
    syncDockStates();
    const after = AFTER_OPEN[id];
    if (after) after(app.el, id);
  }

  function toggleMax(el) {
    if (!el) return;
    if (isMobile()) return;
    el.classList.toggle("is-max");
    Sound.chime("tick");
  }

  function closeAllApps() {
    Object.keys(state.apps).forEach((id) => {
      const app = state.apps[id];
      if (app.status !== "closed") {
        app.status = "closed";
        app.el.style.display = "none";
        app.el.classList.remove("is-focused", "is-minimized", "is-max", "is-closing");
      }
    });
    destroyEmbed(state.apps.cd && state.apps.cd.el);
    orb.needRoll = true;
    Object.keys(VIEWER_START).forEach((id) => viewerPause(id));
    state.focused = null;
    syncMenuBar();
    syncDockStates();
  }

  /* ══════════════════════════════════════════════════════════════
     DOCK
     ══════════════════════════════════════════════════════════════ */
  function buildDock() {
    const dock = $("#dock");
    dock.innerHTML = DOCK_APPS.map((a) => `
      <button type="button" class="dock-item" data-app="${a.id}" aria-label="${esc(a.label)}">
        <span class="dock-tip">${esc(a.label)}</span>
        <img src="${esc(a.icon)}" alt="" draggable="false">
        <span class="dock-dot"></span>
      </button>`).join("");

    dock.addEventListener("click", (e) => {
      const item = e.target.closest(".dock-item");
      if (!item) return;
      const id = item.dataset.app;
      const app = state.apps[id];
      if (!app || app.status === "closed") openApp(id);
      else if (app.status === "minimized") restoreApp(id);
      else focusWindow(app.el);
    });
  }

  function syncDockStates() {
    $$(".dock-item").forEach((item) => {
      const id = item.dataset.app;
      const app = state.apps[id];
      const open = app && app.status === "open";
      const min = app && app.status === "minimized";
      item.classList.toggle("is-open", !!open);
      item.classList.toggle("is-min", !!min);
      item.classList.toggle("is-focused", !!(open && state.focused === id));
      item.setAttribute("aria-pressed", open || min ? "true" : "false");
    });
    renderTaskbar();
  }

  /* ══════════════════════════════════════════════════════════════
     WINDOW CONTENT BUILDERS
     ══════════════════════════════════════════════════════════════ */

  /* ── About ─────────────────────────────────────────────────── */
  function buildAbout() {
    const s = DATA.site;
    return `
    <div class="win-app about-app">
      <div class="pad">
        <div class="about-doc">
          <div class="about-head"><strong>${esc(s.handle)}</strong><span>${esc(s.location)}</span></div>
          <div class="about-body">
            ${(s.about || []).map((l) => `<p class="about-line">${esc(l)}</p>`).join("")}
            <p class="about-links">
              <a href="${esc(s.github)}" target="_blank" rel="noopener">${esc(s.github.replace(/^https?:\/\//, ""))}</a>
              <a href="mailto:${esc(s.email)}">${esc(s.email)}</a>
            </p>
          </div>
          <p class="about-tip">${esc(s.aboutTip)}</p>
        </div>
      </div>
      <div class="win-status"><span class="ws-cell ws-grow">eunbino.archive — README.txt</span><span class="ws-cell">Ln 1, Col 1</span></div>
    </div>`;
  }

  /* ── Game ──────────────────────────────────────────────────── */
  /* The Game folder lists the three mini-games only. Each card is a
     launcher: click / tap it (or its ▶ Run chip) and the game window
     opens right away. */
  function gameCard(g) {
    return `<button type="button" class="game-card" data-run="${esc(g.run)}" style="--acc:${esc(g.accent || "#000080")}" aria-label="Run ${esc(g.title)}">
      <span class="game-thumb"><img src="${esc(g.icon)}" alt="" draggable="false"></span>
      <span class="game-info">
        <span class="game-name">${esc(g.title)}</span>
        <span class="game-blurb">${esc(g.blurb)}</span>
        <span class="game-foot"><span class="game-run" aria-hidden="true">▶ RUN</span></span>
      </span>
    </button>`;
  }

  function buildGame() {
    const games = DATA.games || [];
    return `
    <div class="win-app game-app">
      <div class="app-toolbar">
        <span class="toolbar-title">mini-games</span>
        <span class="toolbar-meta">${games.length} games</span>
      </div>
      <div class="pad game-scroll">
        <div class="game-grid">${games.map(gameCard).join("")}</div>
      </div>
      <div class="win-status"><span class="ws-cell ws-grow">${games.length} games · double-click or tap to play</span><span class="ws-cell game-status-side">mini-games</span></div>
    </div>`;
  }

  function initGame(el) {
    el.addEventListener("click", (e) => {
      const card = e.target.closest("[data-run]");
      if (!card) return;
      const run = card.dataset.run;
      if (!APPS[run]) return;
      Sound.chime("open");
      openApp(run);
    });
    el.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const card = e.target.closest("[data-run]");
      if (!card) return;
      e.preventDefault();
      Sound.chime("open");
      openApp(card.dataset.run);
    });
  }

  /* ── Archive ───────────────────────────────────────────────── */
  /* The Archive window is the icon sheet: the same 11 sprites that
     sit on the desktop, nothing else. A card opens its preview. */
  function buildArchive() {
    const n = DATA.archive.length;
    const items = DATA.archive.map((a, i) => `
      <button type="button" class="arch-card is-ico" data-arch="${i}">
        <div class="arch-thumb is-icon"><img src="${esc(a.image)}" alt="" loading="lazy" draggable="false"></div>
        <div class="arch-meta"><span class="arch-file">${esc(a.title)}</span><span class="arch-year">${esc(a.year || "")}</span></div>
        <span class="arch-note">${esc(a.blurb)}</span>
      </button>`).join("");
    return `
    <div class="win-app archive-app">
      <div class="app-toolbar">
        <span class="toolbar-title">icons</span>
        <span class="toolbar-meta">${n} icons</span>
      </div>
      <div class="pad work-scroll">
        <div class="arch-grid arch-icons">${items}</div>
      </div>
      <div class="win-status"><span class="ws-cell ws-grow">${n} icons</span><span class="ws-cell">desktop sprites</span><span class="ws-cell">click to preview</span></div>
    </div>`;
  }

  function initArchive(el) {
    el.addEventListener("click", (e) => {
      const card = e.target.closest(".arch-card");
      if (!card) return;
      openLightbox(parseInt(card.dataset.arch, 10));
    });
  }

  /* ── Lightbox ──────────────────────────────────────────────── */
  function openLightbox(i) {
    const a = DATA.archive[i];
    if (!a) return;
    const lb = $("#lightbox");
    const media = $("#lightboxMedia");
    media.innerHTML = a.image ? `<img src="${esc(a.image)}" alt="">` : "";
    media.classList.toggle("is-wide", /wallpaper|art\//.test(a.image || ""));
    $("#lightboxMeta").textContent = `${a.kind} · ${a.year || ""}`;
    $("#lightboxTitle").textContent = a.title;
    $("#lightboxText").textContent = a.blurb;
    const btn = $("#lightboxAction");
    if (a.action) {
      btn.hidden = false;
      btn.textContent = a.cta || "Open";
      btn.onclick = () => {
        closeLightbox();
        if (a.action === "gallery") openGalleryAt(a.gi || 0);
        else openApp(a.action);
      };
    } else {
      btn.hidden = true;
      btn.onclick = null;
    }
    lb.hidden = false;
    lb.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => lb.classList.add("is-open"));
    Sound.chime("open");
  }

  function closeLightbox() {
    const lb = $("#lightbox");
    if (lb.hidden) return;
    lb.classList.remove("is-open");
    lb.setAttribute("aria-hidden", "true");
    setTimeout(() => { if (!lb.classList.contains("is-open")) lb.hidden = true; }, 200);
  }

  function initLightbox() {
    const lb = $("#lightbox");
    $("#lightboxClose").addEventListener("click", closeLightbox);
    lb.addEventListener("pointerdown", (e) => { if (e.target === lb) closeLightbox(); });
  }

  /* ── CD 01 player — official streams ───────────────────────────
     The playlist holds official YouTube embeds only. Nothing is
     hosted here: YouTube plays through the IFrame Player API, and
     when YouTube refuses to embed (error / blocked region) the
     player switches to the track's official Apple Music or Spotify
     embed. Every track keeps a provider switch so the listener can
     pick either source. */
  const SVG_PREV = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 6h2.2v12H7zM19 6.6v10.8L9.2 12z" fill="currentColor"/></svg>`;
  const SVG_NEXT = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M14.8 6H17v12h-2.2zM5 6.6L14.8 12 5 15.4z" fill="currentColor"/></svg>`;
  const SVG_PLAY = `<svg class="ic-play" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.6v12.8L19.2 12z" fill="currentColor"/></svg>`;
  const SVG_PAUSE = `<svg class="ic-pause" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 5.5h3.4v13H7zM13.6 5.5H17v13h-3.4z" fill="currentColor"/></svg>`;
  const CD_YT_API = "https://www.youtube.com/iframe_api";
  const CD_PROV_LABEL = { youtube: "YouTube", apple: "Apple Music", spotify: "Spotify" };
  const CD_PROV_TAG = { youtube: "YOUTUBE · OFFICIAL EMBED", apple: "APPLE MUSIC · OFFICIAL EMBED", spotify: "SPOTIFY · OFFICIAL EMBED" };

  let cdSel = 0;                      /* index into DATA.tracks — Track 01 by default */
  const cdProv = {};                  /* track id → chosen embed provider */
  let cdYt = { player: null, ready: false, playing: false, pendingPlay: false };
  let cdYtApiPromise = null;
  let cdStreamNotice = "";

  const cdProvidersFor = (t) => {
    const list = ["youtube"];
    if (t.appleId) list.push("apple");
    if (t.spotifyId) list.push("spotify");
    return list;
  };
  const cdFallbackProv = (t) => (t.appleId ? "apple" : (t.spotifyId ? "spotify" : "youtube"));
  const cdProviderFor = (t) => cdProv[t.id] || "youtube";

  function cdArtist(t) { const s = String(t.title || ""); const i = s.indexOf(" — "); return i >= 0 ? s.slice(0, i) : s; }
  function cdTrackName(t) { const s = String(t.title || ""); const i = s.indexOf(" — "); return i >= 0 ? s.slice(i + 3) : s; }
  function cdDuration(t) {
    const m = /(\d+):(\d{2})\s*$/.exec(t.sub || "");
    return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : 0;
  }
  function fmtCdTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    return Math.floor(sec / 60) + ":" + pad2(sec % 60);
  }
  let cdVolume = 80;
  let cdTick = null;

  function cdYtNum(fn) {
    try {
      if (!cdYt.player || !cdYt.ready || typeof cdYt.player[fn] !== "function") return null;
      const v = cdYt.player[fn]();
      return typeof v === "number" && isFinite(v) ? v : null;
    } catch (e) { return null; }
  }

  function cdSetVolume(el, v) {
    cdVolume = clamp(Math.round(v), 0, 100);
    try { if (cdYt.player && cdYt.ready) cdYt.player.setVolume(cdVolume); } catch (e) {}
    const fill = el && el.querySelector("#cdVolFill");
    if (fill) fill.style.height = cdVolume + "%";
    const g = el && el.querySelector(".cd-vol-gauge");
    if (g) g.setAttribute("aria-valuenow", String(cdVolume));
  }

  function buildCD() {
    const t0 = DATA.tracks[0];
    const SVG_STOP = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="6" y="6" width="12" height="12" fill="currentColor"/></svg>`;
    return `
    <div class="win-app cd-app">
      <div class="pad cd-pad">
        <div class="cd is-stream" id="cdRoot">
          <div class="cd-top">
            <div class="cd-left">
              <div class="cd-sleeve">
                <div class="cd-embed" id="cdEmbed">
                  <div class="cd-embed-frame"><div class="cd-embed-host" id="cdEmbedHost"></div></div>
                </div>
                <div class="cd-art" aria-hidden="true">
                  <span class="cd-disc"><span class="cd-sheen"></span></span>
                  <span class="cd-art-cap">CD 01</span>
                </div>
              </div>
            </div>
            <div class="cd-right">
              <div class="cd-field">
                <label class="cd-flabel" for="cdArtistSel">Artist:</label>
                <div class="cd-select">
                  <select id="cdArtistSel" aria-label="Artist">${DATA.tracks.map((t, i) => `<option value="${i}">${esc(cdArtist(t).toUpperCase())}</option>`).join("")}</select>
                  <span class="cd-mark" aria-hidden="true">‹D›</span>
                  <span class="cd-arrow" aria-hidden="true">▾</span>
                </div>
              </div>
              <div class="cd-field">
                <label class="cd-flabel" for="cdTrackSel">Track:</label>
                <div class="cd-select">
                  <select id="cdTrackSel" aria-label="Track">${DATA.tracks.map((t, i) => `<option value="${i}">${esc(cdTrackName(t).toUpperCase())}</option>`).join("")}</select>
                  <span class="cd-mark" aria-hidden="true">‹D›</span>
                  <span class="cd-arrow" aria-hidden="true">▾</span>
                </div>
              </div>
              <div class="cd-vol-row">
                <span class="cd-mini-disc" aria-hidden="true"></span>
                <button type="button" class="cd-vol-btn" id="cdVolUp" aria-label="Volume up">+</button>
                <button type="button" class="cd-vol-btn" id="cdVolDown" aria-label="Volume down">-</button>
                <span class="cd-vol-gauge" role="meter" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" aria-valuenow="80"><i id="cdVolFill" style="height:80%"></i></span>
              </div>
              <span class="cd-embed-tag" id="cdEmbedTag">YOUTUBE · OFFICIAL EMBED</span>
            </div>
          </div>

          <div class="cd-seek-row">
            <span class="cd-time" id="cdTimeCur">0:00</span>
            <input type="range" class="cd-seek" id="cdSeek" min="0" max="${Math.max(1, cdDuration(t0))}" value="0" step="1" aria-label="Seek">
            <span class="cd-time" id="cdTimeDur">${fmtCdTime(cdDuration(t0))}</span>
          </div>

          <div class="cd-controls" id="cdControls">
            <button type="button" class="cd-btn" id="cdPrev" aria-label="Previous track">${SVG_PREV}</button>
            <button type="button" class="cd-btn" id="cdNext" aria-label="Next track">${SVG_NEXT}</button>
            <button type="button" class="cd-btn cd-play" id="cdPlay" aria-label="Play">${SVG_PLAY}${SVG_PAUSE}</button>
            <button type="button" class="cd-btn" id="cdStop" aria-label="Stop">${SVG_STOP}</button>
            <button type="button" class="cd-btn cd-art-btn" id="cdArtToggle" aria-label="Show the CD art" aria-pressed="false" title="CD art / player">●</button>
          </div>

          <div class="cd-embed-meta">
            <div class="cd-embed-switch" id="cdProvSwitch" role="tablist" aria-label="Embed source"></div>
            <span class="cd-embed-note" id="cdEmbedNote">official embeds only — nothing hosted here.</span>
            <span class="cd-embed-links" id="cdEmbedLinks"></span>
          </div>

          <ol class="cd-tracks" id="cdTracks">
            ${DATA.tracks.map((t, i) => `
              <li><button type="button" class="cd-track${i === 0 ? " is-active" : ""}" data-track="${i}">
                <span class="cd-num">${pad2(i + 1)}</span>
                <span class="cd-name">${esc(t.title)}</span>
                <span class="cd-meta">${esc(t.meta || "")}</span>
              </button></li>`).join("")}
          </ol>
          <p class="cd-note" id="cdNote">official YouTube embeds · Apple Music / Spotify fallback · no audio files hosted</p>
        </div>
      </div>
      <div class="win-status"><span class="ws-cell ws-grow">CD 01 — CD Player</span><span class="ws-cell" id="cdStatus">track 01 / 04</span></div>
    </div>`;
  }

  /* ── YouTube IFrame Player API ─────────────────────────────── */
  function ensureYtApi() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (!cdYtApiPromise) {
      cdYtApiPromise = new Promise((resolve, reject) => {
        const to = setTimeout(() => reject(new Error("yt api timeout")), 9000);
        window.onYouTubeIframeAPIReady = () => { clearTimeout(to); resolve(window.YT); };
        const s = document.createElement("script");
        s.src = CD_YT_API;
        s.async = true;
        s.onerror = () => { clearTimeout(to); reject(new Error("yt api blocked")); };
        document.head.appendChild(s);
      }).catch((err) => { cdYtApiPromise = null; throw err; });
    }
    return cdYtApiPromise;
  }

  function destroyEmbed(el) {
    if (cdYt.player) { try { cdYt.player.destroy(); } catch (e) { /* already gone */ } }
    cdYt = { player: null, ready: false, playing: false, pendingPlay: false };
    const host = el && el.querySelector("#cdEmbedHost");
    if (host) { host.dataset.key = ""; host.innerHTML = ""; }
  }

  function cdRenderEmbedMeta(el, t, prov) {
    const tag = el.querySelector("#cdEmbedTag");
    const note = el.querySelector("#cdEmbedNote");
    const links = el.querySelector("#cdEmbedLinks");
    const sw = el.querySelector("#cdProvSwitch");
    if (sw) {
      sw.innerHTML = cdProvidersFor(t).map((p) =>
        `<button type="button" role="tab" data-provider="${p}" aria-selected="${p === prov}" class="${p === prov ? "is-active" : ""}">${CD_PROV_LABEL[p] || p}</button>`
      ).join("");
    }
    if (tag) tag.textContent = CD_PROV_TAG[prov] || "OFFICIAL EMBED";
    if (note) note.textContent = cdStreamNotice || "official embeds only — nothing hosted here.";
    if (links) {
      const L = t.links || {};
      links.innerHTML =
        (L.youtube ? `<a href="${esc(L.youtube)}" target="_blank" rel="noopener">Open on YouTube ↗</a>` : "") +
        (L.apple ? `<a href="${esc(L.apple)}" target="_blank" rel="noopener">Apple Music ↗</a>` : "") +
        (L.spotify ? `<a href="${esc(L.spotify)}" target="_blank" rel="noopener">Spotify ↗</a>` : "");
    }
  }

  function cdFallbackToAlt(el, t) {
    const alt = cdFallbackProv(t);
    if (alt === "youtube" || cdProv[t.id] === alt) return;
    cdProv[t.id] = alt;
    cdStreamNotice = `YouTube didn't load — using the official ${CD_PROV_LABEL[alt]} player.`;
    destroyEmbed(el);
    mountStream(el, false);
  }

  function mountStream(el, autoplay) {
    const t = DATA.tracks[cdSel];
    const host = el.querySelector("#cdEmbedHost");
    if (!host || !t) return;
    const prov = cdProviderFor(t);
    const key = t.id + ":" + prov;
    if (host.dataset.key === key && host.firstChild) {
      if (prov === "youtube" && autoplay) {
        if (cdYt.player && cdYt.ready) { try { cdYt.player.playVideo(); } catch (e) {} }
        else cdYt.pendingPlay = true;
      }
      cdRenderEmbedMeta(el, t, prov);
      updateCDUI(el);
      return;
    }
    destroyEmbed(el);
    host.dataset.key = key;
    host.innerHTML = "";
    cdRenderEmbedMeta(el, t, prov);

    if (prov === "youtube") {
      const slot = document.createElement("div");
      slot.id = "cdYtSlot";
      slot.className = "cd-embed-ytslot";
      host.appendChild(slot);
      cdYt.pendingPlay = !!autoplay;
      ensureYtApi().then((YT) => {
        if (host.dataset.key !== key || !document.body.contains(slot)) return;
        cdYt.player = new YT.Player(slot, {
          host: "https://www.youtube-nocookie.com",
          videoId: t.youtubeId,
          width: "100%",
          height: "100%",
          playerVars: { autoplay: 0, playsinline: 1, rel: 0, modestbranding: 1, controls: 1, iv_load_policy: 3, origin: window.location.origin },
          events: {
            onReady: () => {
              if (host.dataset.key !== key) return;
              cdYt.ready = true;
              try { cdYt.player.setVolume(cdVolume); } catch (e) {}
              if (cdYt.pendingPlay) { cdYt.pendingPlay = false; try { cdYt.player.playVideo(); } catch (e) {} }
              updateCDUI(el);
            },
            onStateChange: (e) => {
              if (host.dataset.key !== key) return;
              cdYt.playing = e.data === 1 || e.data === 3;
              updateCDUI(el);
            },
            onError: () => {
              if (host.dataset.key !== key) return;
              cdFallbackToAlt(el, t);
            }
          }
        });
      }).catch(() => {
        if (host.dataset.key !== key) return;
        cdFallbackToAlt(el, t);
      });
    } else if (prov === "apple") {
      const f = document.createElement("iframe");
      f.className = "cd-embed-iframe";
      f.src = `https://embed.music.apple.com/kr/song/${encodeURIComponent(t.appleId)}`;
      f.title = `${t.title} — Apple Music official player`;
      f.setAttribute("allow", "autoplay *; encrypted-media *; fullscreen *; clipboard-write");
      f.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      host.appendChild(f);
    } else if (prov === "spotify") {
      const f = document.createElement("iframe");
      f.className = "cd-embed-iframe";
      f.src = `https://open.spotify.com/embed/track/${encodeURIComponent(t.spotifyId)}?utm_source=generator&theme=0`;
      f.title = `${t.title} — Spotify official player`;
      f.setAttribute("allow", "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture");
      f.setAttribute("loading", "lazy");
      host.appendChild(f);
    }
    updateCDUI(el);
  }

  function updateCDUI(el) {
    if (!el) el = state.apps.cd && state.apps.cd.el;
    if (!el) return;
    const t = DATA.tracks[cdSel] || DATA.tracks[0];
    const prov = cdProviderFor(t);
    const root = el.querySelector("#cdRoot");
    if (root) {
      root.classList.toggle("is-youtube", prov === "youtube");
      root.classList.toggle("is-apple", prov === "apple");
      root.classList.toggle("is-spotify", prov === "spotify");
      root.classList.toggle("is-playing", prov === "youtube" && cdYt.playing);
    }
    const playBtn = el.querySelector("#cdPlay");
    if (playBtn) playBtn.setAttribute("aria-label", (prov === "youtube" && cdYt.playing) ? "Pause" : "Play");
    const aSel = el.querySelector("#cdArtistSel"), tSel = el.querySelector("#cdTrackSel");
    if (aSel) aSel.value = String(cdSel);
    if (tSel) tSel.value = String(cdSel);
    const durLive = cdYtNum("getDuration");
    const dur = durLive && durLive > 0 ? durLive : cdDuration(t);
    const durEl = el.querySelector("#cdTimeDur");
    if (durEl) durEl.textContent = fmtCdTime(dur);
    const seek = el.querySelector("#cdSeek");
    if (seek && seek.dataset.drag !== "1") {
      const cur = cdYtNum("getCurrentTime") || 0;
      seek.max = String(Math.max(1, Math.round(dur)));
      seek.value = String(Math.min(Math.round(cur), parseInt(seek.max, 10) || 1));
      const curEl = el.querySelector("#cdTimeCur");
      if (curEl) curEl.textContent = fmtCdTime(cur);
    }
    const st = el.querySelector("#cdStatus");
    if (st) st.textContent = "track " + pad2(cdSel + 1) + " / " + pad2(DATA.tracks.length) + " · " + prov;
    el.querySelectorAll(".cd-track").forEach((b, i) => b.classList.toggle("is-active", i === cdSel));
  }

  function cdPlayPause(el) {
    const t = DATA.tracks[cdSel];
    if (!t || cdProviderFor(t) !== "youtube") return;
    if (cdYt.playing) { try { cdYt.player.pauseVideo(); } catch (e) {} }
    else if (cdYt.player && cdYt.ready) { try { cdYt.player.playVideo(); } catch (e) {} }
    else mountStream(el, true);
  }

  function selectCDTrack(el, index, autoplay) {
    const n = DATA.tracks.length;
    const next = ((index % n) + n) % n;
    if (next === cdSel) { cdPlayPause(el); return; }
    destroyEmbed(el);
    cdSel = next;
    cdStreamNotice = "";
    mountStream(el, autoplay);
    updateCDUI(el);
  }

  function initCD(el) {
    if (!el._cdBound) {
      el._cdBound = true;
      el.querySelector("#cdPlay").addEventListener("click", () => cdPlayPause(el));
      el.querySelector("#cdPrev").addEventListener("click", () => selectCDTrack(el, cdSel - 1, true));
      el.querySelector("#cdNext").addEventListener("click", () => selectCDTrack(el, cdSel + 1, true));
      const onSel = (e) => {
        const i = parseInt(e.target.value, 10) || 0;
        if (i !== cdSel) selectCDTrack(el, i, true);
        else updateCDUI(el);
      };
      el.querySelector("#cdArtistSel").addEventListener("change", onSel);
      el.querySelector("#cdTrackSel").addEventListener("change", onSel);
      el.querySelector("#cdStop").addEventListener("click", () => {
        try { if (cdYt.player && cdYt.ready) { cdYt.player.pauseVideo(); cdYt.player.seekTo(0, true); } } catch (e) {}
        Sound.chime("tick");
        updateCDUI(el);
      });
      el.querySelector("#cdArtToggle").addEventListener("click", () => {
        const root = el.querySelector("#cdRoot");
        const on = root.classList.toggle("show-art");
        const b = el.querySelector("#cdArtToggle");
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
        Sound.chime("tick");
      });
      el.querySelector("#cdVolUp").addEventListener("click", () => { cdSetVolume(el, cdVolume + 10); Sound.chime("tick"); });
      el.querySelector("#cdVolDown").addEventListener("click", () => { cdSetVolume(el, cdVolume - 10); Sound.chime("tick"); });
      const seek = el.querySelector("#cdSeek");
      seek.addEventListener("input", () => {
        seek.dataset.drag = "1";
        const curEl = el.querySelector("#cdTimeCur");
        if (curEl) curEl.textContent = fmtCdTime(parseInt(seek.value, 10));
      });
      const commit = () => {
        if (seek.dataset.drag !== "1") return;
        delete seek.dataset.drag;
        const v = parseInt(seek.value, 10);
        try { if (cdYt.player && cdYt.ready) cdYt.player.seekTo(v, true); } catch (e) {}
        updateCDUI(el);
      };
      seek.addEventListener("change", commit);
      seek.addEventListener("pointerup", commit);
      el.querySelectorAll(".cd-track").forEach((b) => {
        b.addEventListener("click", () => {
          const i = parseInt(b.dataset.track, 10);
          if (i === cdSel) cdPlayPause(el);
          else selectCDTrack(el, i, true);
        });
      });
      el.querySelector("#cdProvSwitch").addEventListener("click", (e) => {
        const b = e.target.closest("button[data-provider]");
        if (!b) return;
        const t = DATA.tracks[cdSel];
        const p = b.dataset.provider;
        if (!t || cdProviderFor(t) === p) return;
        cdProv[t.id] = p;
        cdStreamNotice = "";
        destroyEmbed(el);
        mountStream(el, false);
        Sound.chime("tick");
      });
    }
    cdSetVolume(el, cdVolume);
    mountStream(el, false);
    updateCDUI(el);
    if (!cdTick) cdTick = setInterval(() => {
      const a = state.apps.cd;
      if (!a || a.status !== "open") return;
      updateCDUI(a.el);
    }, 500);
  }

  /* ══════════════════════════════════════════════════════════════
     MOTION VIEWER — 6 signals (2 real GIF loops + 4 CRT stills)
     ══════════════════════════════════════════════════════════════ */
  const VIEWER_INTERVAL = 4400;
  const V_SVG_PREV = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M15.5 5.5v13L6.8 12z" fill="currentColor"/></svg>`;
  const V_SVG_NEXT = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8.5 5.5v13L17.2 12z" fill="currentColor"/></svg>`;
  const V_SVG_PAUSE = `<svg class="v-ic-pause" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 5.5h3.4v13H7zM13.6 5.5H17v13h-3.4z" fill="currentColor"/></svg>`;
  const V_SVG_PLAY = `<svg class="v-ic-play" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5.6v12.8L19.2 12z" fill="currentColor"/></svg>`;

  /* ── orb — one random signal per open ──────────────────────────
     No pager, no timer, no counter: opening the orb rolls one of the
     three looping gifs (never the one shown last time) and the window
     plays just that gif until it is closed. Closing it arms the next
     roll; minimise / restore keeps the same signal. */
  const orb = { cur: -1, last: -1, needRoll: true };

  function orbPick() {
    const n = (DATA.gallery || []).length;
    if (n <= 1) return n ? 0 : -1;
    if (orb.last < 0 || orb.last >= n) return Math.floor(Math.random() * n);
    let i = Math.floor(Math.random() * (n - 1));   /* 0 … n-2 over the rest */
    if (i >= orb.last) i += 1;                     /* skip the last one */
    return i;
  }

  function buildOrb() {
    return `
    <div class="win-app viewer-app orb-app is-gif" data-viewer="orb">
      <div class="viewer-wrap orb-wrap">
        <div class="viewer-screen orb-screen" role="img" aria-label="orb signal">
          <div class="vsl is-active" data-kind="gif"><img class="orb-img" alt="" draggable="false"></div>
        </div>
      </div>
      <div class="win-status viewer-status"><span class="ws-cell ws-grow" id="orbStatus">orb — signal</span><span class="ws-cell">loop</span></div>
    </div>`;
  }

  function orbOpen(el) {
    if (!el || !orb.needRoll) return;
    const list = DATA.gallery || [];
    if (!list.length) return;
    const i = orbPick();
    const g = list[i];
    orb.cur = i; orb.last = i; orb.needRoll = false;
    const im = el.querySelector(".orb-img");
    if (im) {
      im.removeAttribute("src");           /* restart the loop from frame 0 */
      void im.offsetWidth;
      im.src = g.src;
      im.alt = g.title || "";
    }
    const sc = el.querySelector(".orb-screen");
    if (sc) sc.setAttribute("aria-label", g.title || "orb signal");
    const st = el.querySelector("#orbStatus");
    if (st) st.textContent = "orb — " + (g.title || "");
    el.dataset.signal = g.id || "";
  }

  function buildViewer(id) {
    const list = DATA.gallery || [];
    const start = VIEWER_START[id] || 0;
    const single = list.length <= 1;
    const slides = list.map((g, i) => `
      <div class="vsl${i === start ? " is-active" : ""}" data-i="${i}" data-kind="${esc(g.kind)}">
        <img alt="${esc(g.title)}" draggable="false"${i === start ? ` src="${esc(g.kind === "gif" ? g.src : g.src)}"` : ""}>
      </div>`).join("");
    const dots = single ? "" : list.map((g, i) => `<button type="button" class="v-dot${i === start ? " is-active" : ""}" data-vgo="${i}" aria-label="${esc(g.title)}"></button>`).join("");
    return `
    <div class="win-app viewer-app${single ? " is-single" : ""}" data-viewer="${esc(id)}">
      <div class="viewer-wrap">
        <div class="viewer-screen" tabindex="0" role="button" aria-label="${single ? "signal" : "next signal"}">
          ${slides}
          <div class="vfx vfx-scan" aria-hidden="true"></div>
          <div class="vfx vfx-track" aria-hidden="true"></div>
          <div class="vfx vfx-band" aria-hidden="true"></div>
          <div class="vfx vfx-vig" aria-hidden="true"></div>
          <span class="v-osd v-osd-tl"><i class="v-rec" aria-hidden="true"></i><span class="v-osd-kind">${list[start] && list[start].kind === "gif" ? "LOOP" : "CRT"}</span></span>
          <span class="v-osd v-osd-br">signal <b class="v-osd-idx">${pad2(start + 1)}</b>/${pad2(list.length)}</span>
          <span class="v-progress" aria-hidden="true"></span>
        </div>
        <div class="viewer-bar">
          ${single ? "" : `<button type="button" class="v-btn" data-vact="prev" aria-label="Previous signal">${V_SVG_PREV}</button>`}
          <button type="button" class="v-btn v-play" data-vact="play" aria-label="Pause">${V_SVG_PAUSE}${V_SVG_PLAY}</button>
          ${single ? "" : `<button type="button" class="v-btn" data-vact="next" aria-label="Next signal">${V_SVG_NEXT}</button>`}
          <span class="viewer-count">${pad2(start + 1)} / ${pad2(list.length)}</span>
          <span class="viewer-name">${esc(list[start] ? list[start].title : "")}</span>
        </div>
        ${single ? "" : `<div class="viewer-foot">
          <div class="viewer-dots" role="group" aria-label="Signals">${dots}</div>
          <span class="viewer-note">${esc(list[start] ? list[start].note : "")}</span>
        </div>`}
      </div>
      <div class="win-status viewer-status"><span class="ws-cell ws-grow" id="viewerStatus">signal ${pad2(start + 1)} / ${pad2(list.length)} — ${esc(list[start] ? list[start].title : "")}</span><span class="ws-cell">${list[start] && list[start].kind === "gif" ? "loop" : "crt"}</span></div>
    </div>`;
  }

  function viewerList() { return DATA.gallery || []; }

  function viewerState(id) {
    if (!state.viewers[id]) state.viewers[id] = { idx: VIEWER_START[id] || 0, playing: true, timer: null };
    return state.viewers[id];
  }

  function initViewer(el, id) {
    const vs = viewerState(id);
    if (!el._viewerBound) {
      el._viewerBound = true;
      el.addEventListener("click", (e) => {
        const act = e.target.closest("[data-vact]");
        if (act) {
          const a = act.dataset.vact;
          if (a === "prev") viewerStep(el, id, -1);
          else if (a === "next") viewerStep(el, id, 1);
          else if (a === "play") viewerToggle(el, id);
          return;
        }
        const dot = e.target.closest("[data-vgo]");
        if (dot) { Sound.chime("tick"); viewerGo(el, id, parseInt(dot.dataset.vgo, 10) || 0); return; }
        if (e.target.closest(".viewer-screen")) viewerStep(el, id, 1);
      });
    }
    viewerGo(el, id, vs.idx, true);
  }

  function viewerPause(id) {
    const vs = state.viewers[id];
    if (!vs) return;
    clearTimeout(vs.timer);
    vs.timer = null;
  }

  function viewerResume(el, id) {
    const vs = viewerState(id);
    if (vs.playing) viewerSchedule(el, id);
  }

  function viewerSchedule(el, id) {
    const vs = viewerState(id);
    clearTimeout(vs.timer);
    vs.timer = null;
    if (!vs.playing) return;
    if (viewerList().length < 2) return;   /* single signal: the gif loops on its own */
    vs.timer = setTimeout(() => {
      if (state.apps[id] && state.apps[id].status === "open" && state.viewers[id] && state.viewers[id].playing) viewerStep(el, id, 1);
    }, VIEWER_INTERVAL);
  }

  function viewerStep(el, id, dir) {
    const list = viewerList();
    if (list.length < 2) return;            /* nothing else to step to */
    const vs = viewerState(id);
    viewerGo(el, id, (vs.idx + dir + list.length) % list.length);
    Sound.chime("tick");
  }

  function viewerGo(el, id, idx, quiet) {
    const list = viewerList();
    if (!el || !list.length) return;
    const vs = viewerState(id);
    const n = list.length;
    const i = ((idx % n) + n) % n;
    const prevSlide = el.querySelector(".vsl.is-active");
    if (prevSlide && parseInt(prevSlide.dataset.i, 10) !== i) {
      const pim = prevSlide.querySelector("img");
      if (prevSlide.dataset.kind === "gif" && pim) pim.removeAttribute("src"); /* stop the hidden loop */
    }
    const g = list[i];
    vs.idx = i;
    el.querySelectorAll(".vsl").forEach((s) => {
      const on = parseInt(s.dataset.i, 10) === i;
      s.classList.toggle("is-active", on);
      if (on) {
        const im = s.querySelector("img");
        const src = g.kind === "gif" ? (vs.playing ? g.src : (g.poster || g.src)) : g.src;
        if (im.getAttribute("src") !== src) im.setAttribute("src", src);
        /* restart css motion on the freshly shown slide */
        s.classList.remove("is-run");
        void s.offsetWidth;
        s.classList.add("is-run");
      }
    });
    el.querySelector(".viewer-count").textContent = pad2(i + 1) + " / " + pad2(n);
    el.querySelector(".viewer-name").textContent = g.title;
    const vst = el.querySelector("#viewerStatus");
    if (vst) vst.textContent = "signal " + pad2(i + 1) + " / " + pad2(n) + " — " + (g.title || "");
    const vnote = el.querySelector(".viewer-note");
    if (vnote) vnote.textContent = g.note || "";
    const idxEl = el.querySelector(".v-osd-idx");
    if (idxEl) idxEl.textContent = pad2(i + 1);
    const kindEl = el.querySelector(".v-osd-kind");
    if (kindEl) kindEl.textContent = g.kind === "gif" ? "LOOP" : "CRT";
    el.querySelectorAll(".v-dot").forEach((d) => d.classList.toggle("is-active", parseInt(d.dataset.vgo, 10) === i));
    el.classList.toggle("is-gif", g.kind === "gif");
    /* restart the auto-advance progress bar */
    const prog = el.querySelector(".v-progress");
    if (prog) { prog.classList.remove("is-run"); void prog.offsetWidth; if (vs.playing) prog.classList.add("is-run"); }
    el.classList.toggle("is-paused", !vs.playing);
    const playBtn = el.querySelector(".v-play");
    if (playBtn) playBtn.setAttribute("aria-label", vs.playing ? "Pause" : "Play");
    if (!quiet) Sound.chime("open");
    viewerSchedule(el, id);
  }

  function viewerToggle(el, id) {
    const vs = viewerState(id);
    vs.playing = !vs.playing;
    el.classList.toggle("is-paused", !vs.playing);
    const g = viewerList()[vs.idx];
    const slide = el.querySelector(".vsl.is-active");
    if (g && slide) {
      const im = slide.querySelector("img");
      const src = g.kind === "gif" ? (vs.playing ? g.src : (g.poster || g.src)) : g.src;
      if (im.getAttribute("src") !== src) im.setAttribute("src", src);
    }
    const prog = el.querySelector(".v-progress");
    if (prog) {
      prog.classList.remove("is-run");
      void prog.offsetWidth;
      if (vs.playing) prog.classList.add("is-run");
    }
    const playBtn = el.querySelector(".v-play");
    if (playBtn) playBtn.setAttribute("aria-label", vs.playing ? "Pause" : "Play");
    if (vs.playing) viewerSchedule(el, id); else viewerPause(id);
    Sound.chime("tick");
    toast(vs.playing ? "play" : "pause");
  }

  function openGalleryAt(i) {
    openApp("gallery");
    const app = state.apps.gallery;
    if (app && app.el) {
      const vs = viewerState("gallery");
      vs.playing = true;
      viewerGo(app.el, "gallery", i || 0);
    }
  }

  /* ── Rules — ??? (GYEOLHAP.EXE) + CALL (CIPHER.EXE) ───────────
     A Win2K help page. The KO | EN tabs at the top swap the whole
     guide with one tap; the language stays for the session. Copy
     matches the games' real mechanics and on-screen labels. */
  const rulesState = { lang: "ko" };
  const RULES_TAG = { ko: "한국어", en: "English" };

  function rulesDoc(lang) {
    const chip = (c) => `<i class="rchip rchip-${c}" aria-hidden="true"></i>`;
    if (lang === "ko") {
      return `
      <section class="rules-sec">
        <h3 class="rules-h"><b>???</b><span>GYEOLHAP.EXE</span><em>3×3 결 맞추기</em></h3>
        <p class="rules-p">카드 9장이 3×3으로 깔린다. 카드마다 속성 3개, 속성마다 값이 3가지.</p>
        <dl class="rules-attrs">
          <div><dt>모양</dt><dd>치즈버거 · 웨지감자 · 빅맥 박스</dd></div>
          <div><dt>색</dt><dd>${chip("k")}검정 · ${chip("r")}빨강 · ${chip("b")}파랑</dd></div>
          <div><dt>배경</dt><dd>${chip("w")}흰색 · ${chip("g")}회색 · ${chip("d")}다크</dd></div>
        </dl>
        <p class="rules-p rules-dim">한 판에 합은 2~6개.</p>
        <dl class="rules-keys">
          <div><dt>HAP!</dt><dd>3장을 골라 <b>모든 속성이 셋 다 같거나 셋 다 다르면</b> 합! → +1.<br>합이 아니거나 이미 찾은 조합이면 −1.</dd></div>
          <div><dt>GYEOL!</dt><dd>판에 남은 합을 <b>모두 찾았을 때</b> 결! → 라운드 클리어 +3.<br>아직 합이 남아 있는데 누르면 −1.</dd></div>
          <div><dt>HINT</dt><dd>못 찾은 합의 카드 한 장을 깜빡인다. 판마다 3번.</dd></div>
          <div><dt>NEW</dt><dd>새 판을 돌린다.</dd></div>
        </dl>
        <p class="rules-foot">SCORE 점수 · FOUND 찾은/전체 · ROUND 라운드 · BEST 최고 점수</p>
      </section>
      <section class="rules-sec">
        <h3 class="rules-h"><b>CALL</b><span>CIPHER.EXE</span><em>코드 해독</em></h3>
        <p class="rules-p">숨겨진 코드는 <b>숫자 4자리</b>(0~9). 같은 숫자는 두 번 나오지 않는다. <code>3 DIGITS</code>를 누르면 3자리 코드로 바뀐다.</p>
        <p class="rules-p">키패드나 키보드로 입력한다. 자리를 누르면 커서가 옮겨 가고, <code>DEL</code>은 지우기, <code>ENTER</code>는 제출.</p>
        <dl class="rules-guess">
          <div><dt>3S 1B</dt><dd><b>S</b> 스트라이크 — 숫자도 자리도 맞음<br><b>B</b> 볼 — 숫자는 맞지만 자리는 틀림</dd></div>
          <div><dt>OUT</dt><dd>맞는 숫자가 하나도 없음</dd></div>
          <div><dt>4S 0B</dt><dd>코드와 정확히 일치 → ACCESS GRANTED</dd></div>
        </dl>
        <p class="rules-p">도전 기회는 10번. 다 쓰면 ACCESS DENIED와 함께 정답이 공개된다.</p>
        <dl class="rules-keys">
          <div><dt>HINT</dt><dd>맞는 자리 한 곳의 숫자를 보여 준다. 코드마다 1번.</dd></div>
          <div><dt>NEW CODE</dt><dd>새 비밀 코드를 뽑는다.</dd></div>
          <div><dt>BEST</dt><dd>그 자리수 코드를 가장 적은 시도로 푼 기록.</dd></div>
        </dl>
      </section>`;
    }
    return `
      <section class="rules-sec">
        <h3 class="rules-h"><b>???</b><span>GYEOLHAP.EXE</span><em>3×3 set match</em></h3>
        <p class="rules-p">Nine cards on a 3×3 board. Each card has three attributes, each in three values.</p>
        <dl class="rules-attrs">
          <div><dt>Object</dt><dd>Cheeseburger · Potato wedges · Big Mac box</dd></div>
          <div><dt>Color</dt><dd>${chip("k")}Black · ${chip("r")}Red · ${chip("b")}Blue</dd></div>
          <div><dt>Ground</dt><dd>${chip("w")}White · ${chip("g")}Gray · ${chip("d")}Dark</dd></div>
        </dl>
        <p class="rules-p rules-dim">Every board holds 2–6 HAPs.</p>
        <dl class="rules-keys">
          <div><dt>HAP!</dt><dd>Pick 3 cards where <b>every attribute is all the same or all different</b> → +1.<br>Not a HAP, or a set already found → −1.</dd></div>
          <div><dt>GYEOL!</dt><dd>Once <b>every HAP on the board is found</b>, GYEOL! clears the round → +3.<br>A HAP still on the board → −1.</dd></div>
          <div><dt>HINT</dt><dd>Blinks one card of a HAP you have not found yet. 3 per board.</dd></div>
          <div><dt>NEW</dt><dd>Deals a new board.</dd></div>
        </dl>
        <p class="rules-foot">SCORE points · FOUND found/total · ROUND round · BEST top score</p>
      </section>
      <section class="rules-sec">
        <h3 class="rules-h"><b>CALL</b><span>CIPHER.EXE</span><em>code breaker</em></h3>
        <p class="rules-p">The hidden code is <b>4 digits</b> (0–9), no repeats. <code>3 DIGITS</code> switches to a 3-digit code.</p>
        <p class="rules-p">Type on the keypad or keyboard. Tap a slot to move the cursor. <code>DEL</code> erases, <code>ENTER</code> submits.</p>
        <dl class="rules-guess">
          <div><dt>3S 1B</dt><dd><b>S</b> strike — right digit, right position<br><b>B</b> ball — right digit, wrong position</dd></div>
          <div><dt>OUT</dt><dd>no digit matches at all</dd></div>
          <div><dt>4S 0B</dt><dd>exact code → ACCESS GRANTED</dd></div>
        </dl>
        <p class="rules-p">Ten tries. Run out and ACCESS DENIED shows the code.</p>
        <dl class="rules-keys">
          <div><dt>HINT</dt><dd>Reveals the digit of one position. Once per code.</dd></div>
          <div><dt>NEW CODE</dt><dd>Rolls a new secret code.</dd></div>
          <div><dt>BEST</dt><dd>Fewest tries to crack a code of that length.</dd></div>
        </dl>
      </section>`;
  }

  function buildRules() {
    const lang = rulesState.lang === "en" ? "en" : "ko";
    return `
    <div class="win-app rules-app" data-lang="${lang}">
      <div class="rules-bar">
        <span class="rules-bar-t">RULES.TXT<span>??? · CALL</span></span>
        <div class="rules-tabs" role="tablist" aria-label="Language">
          <button type="button" class="rules-tab${lang === "ko" ? " is-active" : ""}" role="tab" data-rlang="ko" aria-selected="${lang === "ko" ? "true" : "false"}">KO</button>
          <button type="button" class="rules-tab${lang === "en" ? " is-active" : ""}" role="tab" data-rlang="en" aria-selected="${lang === "en" ? "true" : "false"}">EN</button>
        </div>
      </div>
      <div class="rules-scroll">
        <article class="rules-doc" data-rlang="ko"${lang === "ko" ? "" : " hidden"}>${rulesDoc("ko")}</article>
        <article class="rules-doc" data-rlang="en"${lang === "en" ? "" : " hidden"}>${rulesDoc("en")}</article>
      </div>
      <div class="win-status"><span class="ws-cell ws-grow">RULES.TXT — ??? · CALL</span><span class="ws-cell" id="rulesLang">${lang.toUpperCase()} · ${RULES_TAG[lang]}</span></div>
    </div>`;
  }

  function rulesSetLang(el, lang, quiet) {
    if (!el) return;
    const want = lang === "en" ? "en" : "ko";
    rulesState.lang = want;
    el.dataset.lang = want;
    el.querySelectorAll(".rules-tab").forEach((b) => {
      const on = b.dataset.rlang === want;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    el.querySelectorAll(".rules-doc").forEach((d) => { d.hidden = d.dataset.rlang !== want; });
    const cell = el.querySelector("#rulesLang");
    if (cell) cell.textContent = want.toUpperCase() + " · " + RULES_TAG[want];
    const sc = el.querySelector(".rules-scroll");
    if (sc) sc.scrollTop = 0;
    if (!quiet) Sound.chime("tick");
  }

  function initRules(el) {
    wireTap(el, (target) => {
      const tab = target.closest(".rules-tab");
      if (!tab) return false;
      if (tab.dataset.rlang !== rulesState.lang) rulesSetLang(el, tab.dataset.rlang);
      return true;
    });
    rulesSetLang(el, rulesState.lang, true);
  }

  /* ── Info ──────────────────────────────────────────────────── */
  function buildInfo() {
    const s = DATA.site, info = DATA.info;
    return `
    <div class="win-app info-app">
      <div class="pad">
        <div class="info-hero">
          <img src="assets/icons/info.png?v=20270101" alt="" class="info-hero-icon">
          <div>
            <h2>${esc(info.name)}</h2>
            <p>${esc(s.location)} · github pages</p>
          </div>
        </div>
        <dl class="spec-list">
          ${info.specs.map(([k, v]) => `<div class="spec-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}
        </dl>
        <div class="info-actions">
          <button type="button" class="aqua-btn" id="infoResetBtn">Reset layout</button>
          <a class="aqua-btn aqua-btn-alt" href="${esc(s.github)}" target="_blank" rel="noopener">GitHub ↗</a>
        </div>
        <div class="info-log">
          <h4>notes</h4>
          <ul>
            ${info.notes.map(([d, t]) => `<li><span class="log-d">${esc(d)}</span><span class="log-t">${esc(t)}</span></li>`).join("")}
          </ul>
        </div>
      </div>
      <div class="win-status"><span class="ws-cell ws-grow">eunbino.archive — system info</span><span class="ws-cell">${info.specs.length} rows</span></div>
    </div>`;
  }
  function initInfo(el) {
    el.querySelector("#infoResetBtn").addEventListener("click", () => resetLayout());
  }

  /* ── Contact ───────────────────────────────────────────────── */
  function buildContact() {
    const s = DATA.site, c = DATA.contact;
    return `
    <div class="win-app contact-app">
      <div class="pad">
        <div class="contact-head">
          <img src="assets/icons/at.png" alt="" class="contact-mark">
          <div>
            <h2>${esc(c.heading)}</h2>
            <p>${esc(c.blurb)}</p>
          </div>
        </div>
        <div class="contact-rows">
          <div class="contact-row">
            <span class="c-label">GitHub</span>
            <a class="c-val" href="${esc(s.github)}" target="_blank" rel="noopener">${esc(s.github.replace(/^https?:\/\//, ""))}</a>
            <button type="button" class="copy-btn" data-copy="${esc(s.github)}">Copy</button>
          </div>
          <div class="contact-row">
            <span class="c-label">Handle</span>
            <span class="c-val mono">@${esc(s.handle)}</span>
            <button type="button" class="copy-btn" data-copy="${esc(s.handle)}">Copy</button>
          </div>
          <div class="contact-row">
            <span class="c-label">Email</span>
            <a class="c-val" href="mailto:${esc(s.email)}">${esc(s.email)}</a>
            <button type="button" class="copy-btn" data-copy="${esc(s.email)}">Copy</button>
          </div>
        </div>
        <p class="contact-note">${esc(c.note)}</p>
      </div>
      <div class="win-status"><span class="ws-cell ws-grow">contact — copy an address</span><span class="ws-cell">3 items</span></div>
    </div>`;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    ta.remove();
  }

  function initContact(el) {
    el.querySelectorAll(".copy-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        copyText(btn.dataset.copy).then(() => {
          const old = btn.dataset.label || btn.textContent;
          btn.dataset.label = old;
          btn.textContent = "copied";
          btn.classList.add("is-copied");
          toast("copied — " + btn.dataset.copy);
          Sound.chime("tick");
          setTimeout(() => { btn.textContent = btn.dataset.label || "Copy"; btn.classList.remove("is-copied"); }, 1600);
        });
      });
    });
  }

  /* ── Lab (Win2K control panel: system message, progress, tetris, display) ── */
  function buildLab() {
    const v = state.lab;
    const row = (id, name, min, max, val, unit) => `
      <label class="slider-row" for="${id}">
        <span class="s-name">${name}</span>
        <input type="range" id="${id}" min="${min}" max="${max}" value="${val}">
        <span class="s-val" id="${id}Val">${val}${unit}</span>
      </label>`;
    const bg = normBg(v.bg);
    return `
    <div class="win-app lab-app">
      <div class="pad lab-pad">
        <div class="lab-sysmsg">
          <span class="lab-info-ic" aria-hidden="true">i</span>
          <div class="lab-sysmsg-t"><b>System Message</b><p>All changes have been saved.</p></div>
        </div>
        <div class="lab-loading">
          <div class="lab-loading-bar"><span>Loading...</span><em id="labPct">70%</em></div>
          <div class="lab-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="70"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        </div>
        <div class="lab-launches">
          <button type="button" class="aqua-btn lab-launch" id="labTetris">LAUNCH BSOD_TETRIS.EXE</button>
          <button type="button" class="aqua-btn lab-launch" id="labGyeolhap">LAUNCH GYEOLHAP.EXE</button>
          <button type="button" class="aqua-btn lab-launch" id="labCipher">LAUNCH CIPHER.EXE</button>
        </div>
        <div class="lab-sec-t">Display</div>
        <div class="lab-presets" role="group" aria-label="Desktop theme">
          <button type="button" class="lab-preset${bg === "bliss" ? " is-active" : ""}" data-bg="bliss">Bliss</button>
          <button type="button" class="lab-preset${bg === "teal" ? " is-active" : ""}" data-bg="teal">Win2K Teal</button>
          <button type="button" class="lab-preset${bg === "phosphor" ? " is-active" : ""}" data-bg="phosphor">CRT Phosphor</button>
        </div>
        <div class="lab-sliders">
          ${row("labScan", "Scanlines", 0, 100, v.scan, "%")}
          ${row("labTint", "Chrome Tint", -90, 90, v.tint, "°")}
          ${row("labBloom", "Bloom", 0, 100, v.bloom, "%")}
          ${row("labContrast", "Contrast", -30, 40, v.contrast, "")}
        </div>
        <div class="lab-actions">
          <button type="button" class="aqua-btn" id="labBubbles">Bubbles</button>
          <button type="button" class="aqua-btn" id="labReset">Reset Display</button>
        </div>
        <button type="button" class="lab-feed" id="labFeed" aria-label="Open the signal viewer">
          <span class="lab-feed-thumb"><img src="${esc((DATA.gallery && DATA.gallery[0] && DATA.gallery[0].poster) || "")}" alt="" draggable="false"><i class="lab-feed-rec" aria-hidden="true"></i></span>
          <span class="lab-feed-txt"><b>signal feed</b><em>${(DATA.gallery || []).length} signals · press to open</em></span>
          <span class="lab-feed-go" aria-hidden="true">▶</span>
        </button>
      </div>
      <div class="win-status"><span class="ws-cell ws-grow">Lab — CRT display</span><span class="ws-cell">${bgLabel(bg)}</span></div>
    </div>`;
  }

  function normBg(bg) { return bg === "phosphor" ? "phosphor" : bg === "bliss" ? "bliss" : "teal"; }
  function bgLabel(bg) { return bg === "phosphor" ? "crt phosphor" : bg === "bliss" ? "bliss meadow" : "win2k teal"; }

  function applyLab(persist) {
    const v = state.lab;
    const root = document.documentElement;
    const bg = normBg(v.bg);
    root.style.setProperty("--scan-op", (Math.max(0, v.scan) / 100 * 0.8).toFixed(3));
    root.style.setProperty("--tint", v.tint + "deg");
    root.style.setProperty("--bloom", (v.bloom / 100).toFixed(3));
    root.style.setProperty("--contrast", String(v.contrast));
    root.style.setProperty("--phosphor", bg === "phosphor" ? "1" : "0");
    root.dataset.bg = bg;
    root.dataset.phosphor = bg === "phosphor" ? "1" : "0";
    syncMenuBar();
    if (persist !== false) lsSet(LS.lab, state.lab);
  }

  function setBg(bg) {
    state.lab.bg = normBg(bg);
    applyLab(true);
    const labEl = state.apps.lab && state.apps.lab.el;
    if (labEl) {
      $$(".lab-preset", labEl).forEach((b) => b.classList.toggle("is-active", b.dataset.bg === state.lab.bg));
      const st = labEl.querySelector(".win-status .ws-cell:last-child");
      if (st) st.textContent = bgLabel(state.lab.bg);
    }
    const names = { bliss: "Bliss", teal: "Win2K Teal", phosphor: "CRT Phosphor" };
    toast("desktop · " + names[state.lab.bg]);
  }

  function togglePhosphor(force) {
    const cur = state.lab.bg === "phosphor";
    const next = typeof force === "boolean" ? (force ? "phosphor" : "teal") : (cur ? "teal" : "phosphor");
    setBg(next);
  }

  function updateLabLabels(el) {
    if (!el) return;
    const v = state.lab;
    const set = (id, text) => { const n = el.querySelector("#" + id + "Val"); if (n) n.textContent = text; };
    set("labScan", v.scan + "%");
    set("labTint", v.tint + "°");
    set("labBloom", v.bloom + "%");
    set("labContrast", (v.contrast > 0 ? "+" : "") + v.contrast);
  }

  function initLab(el) {
    if (el._labBound) {
      /* sync sliders with current state when reopened */
      $("#labScan", el).value = state.lab.scan;
      $("#labTint", el).value = state.lab.tint;
      $("#labBloom", el).value = state.lab.bloom;
      $("#labContrast", el).value = state.lab.contrast;
      const cur = normBg(state.lab.bg);
      $$(".lab-preset", el).forEach((b) => b.classList.toggle("is-active", b.dataset.bg === cur));
      updateLabLabels(el);
      return;
    }
    el._labBound = true;
    const bind = (id, key) => {
      const inp = el.querySelector("#" + id);
      inp.addEventListener("input", () => {
        state.lab[key] = parseInt(inp.value, 10) || 0;
        applyLab(true);
        updateLabLabels(el);
      });
    };
    bind("labScan", "scan");
    bind("labTint", "tint");
    bind("labBloom", "bloom");
    bind("labContrast", "contrast");

    el.querySelectorAll(".lab-preset").forEach((b) => {
      b.addEventListener("click", () => {
        setBg(b.dataset.bg);
        Sound.chime("tick");
      });
    });
    el.querySelector("#labTetris").addEventListener("click", () => { Sound.chime("open"); openApp("tetris"); });
    el.querySelector("#labGyeolhap").addEventListener("click", () => { Sound.chime("open"); openApp("gyeolhap"); });
    el.querySelector("#labCipher").addEventListener("click", () => { Sound.chime("open"); openApp("cipher"); });
    el.querySelector("#labBubbles").addEventListener("click", () => { spawnBubbles(26); Sound.chime("pop"); });
    el.querySelector("#labFeed").addEventListener("click", () => { Sound.chime("open"); openGalleryAt(0); });
    el.querySelector("#labReset").addEventListener("click", () => {
      state.lab = { scan: 0, tint: 0, bloom: 0, contrast: 0, bg: "bliss" };
      applyLab(true);
      el.querySelector("#labScan").value = 0;
      el.querySelector("#labTint").value = 0;
      el.querySelector("#labBloom").value = 0;
      el.querySelector("#labContrast").value = 0;
      $$(".lab-preset", el).forEach((b) => b.classList.toggle("is-active", b.dataset.bg === "bliss"));
      const st = el.querySelector(".win-status .ws-cell:last-child");
      if (st) st.textContent = bgLabel("bliss");
      updateLabLabels(el);
      toast("display reset");
    });
    updateLabLabels(el);
  }

  function spawnBubbles(n, originEl) {
    const host = $("#desktop");
    if (!host) return;
    let ox = null, oy = null;
    if (originEl) {
      const r = originEl.getBoundingClientRect();
      const hr = host.getBoundingClientRect();
      ox = r.left + r.width / 2 - hr.left; oy = r.top + 26 - hr.top;
    }
    for (let i = 0; i < n; i++) {
      const b = document.createElement("span");
      b.className = "bubble";
      const size = 8 + Math.random() * 24;
      b.style.width = size + "px";
      b.style.height = size + "px";
      if (ox !== null) {
        b.style.left = (ox + (Math.random() * 90 - 45)) + "px";
        b.style.top = (oy + (Math.random() * 20 - 6)) + "px";
        b.style.bottom = "auto";
      } else {
        b.style.left = (4 + Math.random() * 92) + "%";
      }
      b.style.animationDuration = (3.8 + Math.random() * 4.2).toFixed(2) + "s";
      b.style.animationDelay = (Math.random() * 0.9).toFixed(2) + "s";
      b.style.setProperty("--dx", (Math.random() * 60 - 30).toFixed(0) + "px");
      b.style.setProperty("--rise", (65 + Math.random() * 55).toFixed(0) + "vh");
      host.appendChild(b);
      b.addEventListener("animationend", () => b.remove());
      setTimeout(() => { if (b.isConnected) b.remove(); }, 11000);
    }
  }

  /* ══════════════════════════════════════════════════════════════
     RESET LAYOUT
     ══════════════════════════════════════════════════════════════ */
  function resetLayout() {
    state.positions = {};
    lsSet(LS.pos, {});
    state.lab = { scan: 0, tint: 0, bloom: 0, contrast: 0, bg: "bliss" };
    applyLab(true);
    const labEl = state.apps.lab && state.apps.lab.el;
    if (labEl && labEl._labBound) {
      ["labScan", "labTint", "labBloom", "labContrast"].forEach((id) => { const n = labEl.querySelector("#" + id); if (n) n.value = 0; });
      $$(".lab-preset", labEl).forEach((b) => b.classList.toggle("is-active", b.dataset.bg === "bliss"));
      updateLabLabels(labEl);
    }
    closeAllApps();
    layoutIcons();
    Sound.chime("close");
    toast("layout reset");
    if (!isMobile()) setTimeout(() => openApp("about"), 180);
  }

  /* ══════════════════════════════════════════════════════════════
     BSOD_TETRIS.EXE — binary tetris on a blue screen
     ══════════════════════════════════════════════════════════════ */
  const BS_COLS = 10, BS_ROWS = 20, BS_CELL = 30;
  const BS_SHAPES = {
    I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    O: [[1,1],[1,1]],
    T: [[0,1,0],[1,1,1],[0,0,0]],
    S: [[0,1,1],[1,1,0],[0,0,0]],
    Z: [[1,1,0],[0,1,1],[0,0,0]],
    J: [[1,0,0],[1,1,1],[0,0,0]],
    L: [[0,0,1],[1,1,1],[0,0,0]]
  };
  const BS_KEYS = ["I", "O", "T", "S", "Z", "J", "L"];

  function bsRotateCW(m) {
    const n = m.length, out = [];
    for (let y = 0; y < n; y++) { out.push([]); for (let x = 0; x < n; x++) out[y].push(m[n - 1 - x][y]); }
    return out;
  }
  function bsRotateCCW(m) {
    const n = m.length, out = [];
    for (let y = 0; y < n; y++) { out.push([]); for (let x = 0; x < n; x++) out[y].push(m[x][n - 1 - y]); }
    return out;
  }
  function bsEmptyGrid() {
    const g = [];
    for (let y = 0; y < BS_ROWS; y++) g.push(new Array(BS_COLS).fill(0));
    return g;
  }
  function bsGlyph(x, y) { return ((x * 7 + y * 13 + 3) % 3 === 0) ? "0" : "1"; }

  const tetris = {
    el: null, cvs: null, ctx: null, nextCvs: null, nctx: null,
    veil: null, grid: bsEmptyGrid(), cur: null, nextKey: "T", bag: [],
    score: 0, lines: 0, level: 1, best: 0,
    phase: "idle",              /* idle | play | pause | clear | over */
    dropAcc: 0, lastT: 0, raf: 0, flash: null, autoPaused: false,
    keyBound: false, padBound: false
  };

  function bsBest() { try { return parseInt(localStorage.getItem(LS.tetrisBest) || "0", 10) || 0; } catch (e) { return 0; } }
  function bsSaveBest(v) { try { localStorage.setItem(LS.tetrisBest, String(v)); } catch (e) {} }
  const bsSnd = (kind) => { if (Sound && typeof Sound.game === "function") Sound.game(kind); };

  function buildTetris() {
    return `
    <div class="win-app tetris-app">
      <div class="bsod" id="bsodRoot">
        <div class="bsod-rain" aria-hidden="true"></div>
        <div class="bsod-head">
          <p class="bsod-stop">*** STOP: 0x000000F4 (TETRIS.EXE)</p>
          <p class="bsod-sub">A fatal exception 0x0F has occurred at 0028:C0011E36 in VXD TETRIS(01) + 00010E36.</p>
        </div>
        <div class="bsod-hud">
          <div class="bh-cell"><span>SCORE</span><b id="bsScore">000000</b></div>
          <div class="bh-cell"><span>LINES</span><b id="bsLines">00</b></div>
          <div class="bh-cell"><span>LEVEL</span><b id="bsLevel">01</b></div>
          <div class="bh-cell"><span>BEST</span><b id="bsBest">000000</b></div>
          <div class="bh-next"><span>NEXT</span><canvas id="bsNext" width="76" height="52" aria-label="Next block"></canvas></div>
        </div>
        <div class="bsod-stage" id="bsStage">
          <canvas id="bsBoard" width="300" height="600" aria-label="BSOD tetris board"></canvas>
          <div class="bsod-veil" id="bsVeil" hidden>
            <div class="bv-inner">
              <p class="bv-title" id="bsVeilTitle">A problem has been detected and TETRIS has been shut down ...</p>
              <p class="bv-line" id="bsVeilLine">*** STOP: 0x000000F4 (TETRIS.EXE)</p>
              <p class="bv-score" id="bsVeilScore">FINAL SCORE 000000 · BEST 000000</p>
              <button type="button" class="bv-btn" id="bsRetry">[R] REBOOT / RETRY</button>
            </div>
          </div>
        </div>
        <div class="bsod-pad" role="group" aria-label="Touch controls">
          <button type="button" class="bs-btn" data-tk="left" aria-label="Move left">◀</button>
          <button type="button" class="bs-btn" data-tk="rotate" aria-label="Rotate">↻</button>
          <button type="button" class="bs-btn" data-tk="right" aria-label="Move right">▶</button>
          <button type="button" class="bs-btn" data-tk="down" aria-label="Soft drop">▼</button>
          <button type="button" class="bs-btn bs-btn-drop" data-tk="drop" aria-label="Hard drop">DROP</button>
          <button type="button" class="bs-btn" data-tk="pause" aria-label="Pause">❚❚</button>
        </div>
        <p class="bsod-foot">← → move · ↑ / Z / X rotate · ↓ soft drop · SPACE hard drop · P pause · R restart</p>
      </div>
    </div>`;
  }

  function bsNextFromBag() {
    if (!tetris.bag.length) {
      tetris.bag = BS_KEYS.slice();
      for (let i = tetris.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = tetris.bag[i]; tetris.bag[i] = tetris.bag[j]; tetris.bag[j] = t;
      }
    }
    return tetris.bag.pop();
  }

  function bsCollide(m, px, py) {
    for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) {
      if (!m[y][x]) continue;
      const bx = px + x, by = py + y;
      if (bx < 0 || bx >= BS_COLS || by >= BS_ROWS) return true;
      if (by >= 0 && tetris.grid[by][bx]) return true;
    }
    return false;
  }

  function bsUpdateHud() {
    const el = tetris.el; if (!el) return;
    const set = (id, v) => { const n = el.querySelector("#" + id); if (n) n.textContent = v; };
    set("bsScore", String(tetris.score).padStart(6, "0"));
    set("bsLines", String(tetris.lines).padStart(2, "0"));
    set("bsLevel", String(tetris.level).padStart(2, "0"));
    set("bsBest", String(tetris.best).padStart(6, "0"));
  }

  function bsShowVeil(mode) {
    const el = tetris.el; if (!el) return;
    const veil = tetris.veil;
    if (!veil) return;
    if (!mode) { veil.hidden = true; el.classList.remove("is-over", "is-paused"); return; }
    const title = veil.querySelector("#bsVeilTitle");
    const line = veil.querySelector("#bsVeilLine");
    const score = veil.querySelector("#bsVeilScore");
    const btn = veil.querySelector("#bsRetry");
    if (mode === "over") {
      el.classList.add("is-over"); el.classList.remove("is-paused");
      title.textContent = "A problem has been detected and TETRIS has been shut down ...";
      line.textContent = "*** STOP: 0x000000F4 (TETRIS.EXE)";
      score.hidden = false;
      score.textContent = "FINAL SCORE " + String(tetris.score).padStart(6, "0") + " · BEST " + String(tetris.best).padStart(6, "0");
      btn.hidden = false;
    } else if (mode === "pause") {
      el.classList.add("is-paused"); el.classList.remove("is-over");
      title.textContent = "*** PAUSED — TETRIS.EXE is not responding";
      line.textContent = "press P (or tap ❚❚) to resume";
      score.hidden = true;
      btn.hidden = true;
    }
    veil.hidden = false;
  }

  function bsSpawn() {
    const key = tetris.nextKey || bsNextFromBag();
    tetris.nextKey = bsNextFromBag();
    const m = BS_SHAPES[key].map((r) => r.slice());
    const x = Math.floor((BS_COLS - m[0].length) / 2);
    const y = key === "I" ? -1 : 0;
    tetris.cur = { key, m, x, y };
    if (bsCollide(m, x, y)) { bsGameOver(); return; }
    bsDrawNext();
  }

  function bsNewGame() {
    if (!tetris.el) return;
    tetris.grid = bsEmptyGrid();
    tetris.score = 0; tetris.lines = 0; tetris.level = 1;
    tetris.bag = []; tetris.nextKey = bsNextFromBag();
    tetris.flash = null; tetris.dropAcc = 0; tetris.lastT = 0;
    tetris.phase = "play"; tetris.autoPaused = false;
    bsShowVeil(null);
    bsUpdateHud();
    bsSpawn();
    bsStartLoop();
    bsSnd("start");
  }

  function bsGameOver() {
    tetris.phase = "over";
    if (tetris.score > tetris.best) { tetris.best = tetris.score; bsSaveBest(tetris.best); }
    bsUpdateHud();
    bsShowVeil("over");
    bsSnd("over");
  }

  function bsLock() {
    const c = tetris.cur; if (!c) return;
    let topOut = false;
    for (let y = 0; y < c.m.length; y++) for (let x = 0; x < c.m[y].length; x++) {
      if (!c.m[y][x]) continue;
      const by = c.y + y, bx = c.x + x;
      if (by < 0) { topOut = true; continue; }
      tetris.grid[by][bx] = c.key;
    }
    tetris.cur = null;
    if (topOut) { bsGameOver(); return; }
    const full = [];
    for (let y = 0; y < BS_ROWS; y++) if (tetris.grid[y].every((v) => v)) full.push(y);
    if (full.length) {
      tetris.phase = "clear";
      tetris.flash = { rows: full, t0: performance.now() };
      bsSnd(full.length >= 4 ? "tetris" : "clear");
    } else {
      bsSnd("lock");
      bsSpawn();
    }
  }

  function bsFinishClear() {
    const rows = tetris.flash ? tetris.flash.rows : [];
    const n = rows.length;
    rows.forEach((y) => { tetris.grid.splice(y, 1); tetris.grid.unshift(new Array(BS_COLS).fill(0)); });
    const table = [0, 100, 300, 500, 800];
    tetris.score += (table[n] || 800) * tetris.level;
    tetris.lines += n;
    tetris.level = Math.floor(tetris.lines / 10) + 1;
    if (tetris.score > tetris.best) { tetris.best = tetris.score; bsSaveBest(tetris.best); }
    tetris.flash = null;
    tetris.phase = "play";
    tetris.dropAcc = 0;
    bsUpdateHud();
    bsSpawn();
  }

  function bsMove(dx) {
    if (tetris.phase !== "play" || !tetris.cur) return;
    if (!bsCollide(tetris.cur.m, tetris.cur.x + dx, tetris.cur.y)) { tetris.cur.x += dx; bsSnd("move"); }
  }
  function bsRotate(dir) {
    if (tetris.phase !== "play" || !tetris.cur) return;
    const m2 = dir < 0 ? bsRotateCCW(tetris.cur.m) : bsRotateCW(tetris.cur.m);
    const kicks = [0, -1, 1, -2, 2];
    for (let i = 0; i < kicks.length; i++) {
      if (!bsCollide(m2, tetris.cur.x + kicks[i], tetris.cur.y)) {
        tetris.cur.m = m2; tetris.cur.x += kicks[i]; bsSnd("rotate"); return;
      }
    }
  }
  function bsSoftDrop() {
    if (tetris.phase !== "play" || !tetris.cur) return;
    if (!bsCollide(tetris.cur.m, tetris.cur.x, tetris.cur.y + 1)) { tetris.cur.y += 1; tetris.score += 1; bsUpdateHud(); tetris.dropAcc = 0; }
    else bsLock();
  }
  function bsHardDrop() {
    if (tetris.phase !== "play" || !tetris.cur) return;
    let d = 0;
    while (!bsCollide(tetris.cur.m, tetris.cur.x, tetris.cur.y + 1)) { tetris.cur.y += 1; d++; }
    tetris.score += d * 2;
    bsUpdateHud();
    bsSnd("drop");
    bsLock();
  }

  function bsPause(auto) {
    if (tetris.phase !== "play") return;
    tetris.phase = "pause";
    tetris.autoPaused = !!auto;
    bsShowVeil("pause");
  }
  function bsResume() {
    if (tetris.phase !== "pause") return;
    tetris.phase = "play";
    tetris.dropAcc = 0; tetris.lastT = 0;
    bsShowVeil(null);
  }
  function bsTogglePause() {
    if (tetris.phase === "play") bsPause(false);
    else if (tetris.phase === "pause") bsResume();
  }

  function bsDrawBlock(ctx, cx, cy, cell, glyph, mode) {
    const x = cx * cell, y = cy * cell;
    if (mode === "ghost") {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,.6)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255,255,255,.45)";
      ctx.font = "bold " + Math.round(cell * 0.66) + "px ui-monospace, Menlo, Consolas, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("0", x + cell / 2, y + cell / 2 + 1);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.fillStyle = mode === "live" ? "#FFFFFF" : "#D6F3FF";
    ctx.fillRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
    ctx.strokeStyle = "rgba(255,255,255,.95)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
    ctx.fillStyle = "#0000C4";
    ctx.font = "bold " + Math.round(cell * 0.70) + "px ui-monospace, Menlo, Consolas, monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(glyph, x + cell / 2, y + cell / 2 + 1.5);
    ctx.restore();
  }

  function bsDraw(t) {
    const ctx = tetris.ctx; if (!ctx) return;
    const W = BS_COLS * BS_CELL, H = BS_ROWS * BS_CELL;
    ctx.fillStyle = "#0000EA";
    ctx.fillRect(0, 0, W, H);

    /* faint drifting binary code behind the well */
    ctx.save();
    ctx.fillStyle = "rgba(120,140,255,.34)";
    ctx.font = "13px ui-monospace, Menlo, Consolas, monospace";
    ctx.textBaseline = "top";
    const drift = (t * 0.012) % 22;
    for (let c = 0; c < 10; c++) {
      for (let r = -1; r < 29; r++) {
        const code = ((c * 31 + r * 17 + (r & 1) * 7) % 5 === 0) ? "0" : "1";
        ctx.fillText(code, c * 30 + 9, r * 22 + drift);
      }
    }
    ctx.restore();

    /* grid */
    ctx.strokeStyle = "rgba(255,255,255,.09)";
    ctx.lineWidth = 1;
    for (let x = 1; x < BS_COLS; x++) { ctx.beginPath(); ctx.moveTo(x * BS_CELL + .5, 0); ctx.lineTo(x * BS_CELL + .5, H); ctx.stroke(); }
    for (let y = 1; y < BS_ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * BS_CELL + .5); ctx.lineTo(W, y * BS_CELL + .5); ctx.stroke(); }

    /* locked cells */
    for (let y = 0; y < BS_ROWS; y++) for (let x = 0; x < BS_COLS; x++) {
      if (tetris.grid[y][x]) bsDrawBlock(ctx, x, y, BS_CELL, bsGlyph(x, y), "locked");
    }

    /* ghost + active piece */
    const c = tetris.cur;
    if (c && tetris.phase !== "clear") {
      let gy = c.y;
      while (!bsCollide(c.m, c.x, gy + 1)) gy++;
      if (gy !== c.y) {
        for (let y = 0; y < c.m.length; y++) for (let x = 0; x < c.m[y].length; x++) {
          if (!c.m[y][x]) continue;
          if (gy + y >= 0) bsDrawBlock(ctx, c.x + x, gy + y, BS_CELL, "0", "ghost");
        }
      }
      for (let y = 0; y < c.m.length; y++) for (let x = 0; x < c.m[y].length; x++) {
        if (!c.m[y][x]) continue;
        const by = c.y + y;
        if (by >= 0) bsDrawBlock(ctx, c.x + x, by, BS_CELL, bsGlyph(c.x + x, by), "live");
      }
    }

    /* line-clear flash: 11111111 → 00000000 */
    if (tetris.phase === "clear" && tetris.flash) {
      const el = t - tetris.flash.t0;
      const phase2 = el > 220;
      const blink = phase2 ? (Math.floor(el / 70) % 2 === 0) : true;
      if (blink) {
        tetris.flash.rows.forEach((y) => {
          if (!phase2) {
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, y * BS_CELL + 1.5, W, BS_CELL - 3);
            ctx.fillStyle = "#0000D0";
          } else {
            ctx.fillStyle = "#0000FF";
            ctx.fillRect(0, y * BS_CELL + 1.5, W, BS_CELL - 3);
            ctx.fillStyle = "#FFFFFF";
          }
          ctx.font = "bold " + Math.round(BS_CELL * 0.72) + "px ui-monospace, Menlo, Consolas, monospace";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          for (let x = 0; x < BS_COLS; x++) {
            ctx.fillText(phase2 ? "0" : "1", x * BS_CELL + BS_CELL / 2, y * BS_CELL + BS_CELL / 2 + 1.5);
          }
        });
      }
    }
  }

  function bsDrawNext() {
    const ctx = tetris.nctx; if (!ctx) return;
    const W = 76, H = 52;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0000C8";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,255,.35)";
    ctx.strokeRect(.5, .5, W - 1, H - 1);
    const m = BS_SHAPES[tetris.nextKey || "T"];
    const cell = 10;
    let minX = 9, maxX = -1, minY = 9, maxY = -1;
    for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) if (m[y][x]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    const w = (maxX - minX + 1) * cell, h = (maxY - minY + 1) * cell;
    const ox = Math.round((W - w) / 2), oy = Math.round((H - h) / 2);
    for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) {
      if (!m[y][x]) continue;
      const px = ox + (x - minX) * cell, py = oy + (y - minY) * cell;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
      ctx.fillStyle = "#0000C8";
      ctx.font = "bold 9px ui-monospace, Menlo, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(bsGlyph(x, y), px + cell / 2, py + cell / 2 + 0.5);
    }
  }

  function bsLoop(t) {
    tetris.raf = requestAnimationFrame(bsLoop);
    if (tetris.phase === "play" && tetris.cur) {
      if (!tetris.lastT) tetris.lastT = t;
      const dt = Math.min(120, t - tetris.lastT);
      tetris.lastT = t;
      tetris.dropAcc += dt;
      const speed = Math.max(70, 800 - (tetris.level - 1) * 70);
      if (tetris.dropAcc >= speed) {
        tetris.dropAcc = 0;
        if (!bsCollide(tetris.cur.m, tetris.cur.x, tetris.cur.y + 1)) tetris.cur.y += 1;
        else bsLock();
      }
    } else {
      tetris.lastT = t;
    }
    if (tetris.phase === "clear" && tetris.flash && (t - tetris.flash.t0) > 440) bsFinishClear();
    bsDraw(t);
  }

  function bsStartLoop() {
    if (tetris.raf) return;
    tetris.lastT = 0;
    tetris.raf = requestAnimationFrame(bsLoop);
  }
  function bsStopLoop() {
    if (tetris.raf) cancelAnimationFrame(tetris.raf);
    tetris.raf = 0;
  }

  function tetrisHalt() { bsStopLoop(); tetris.phase = "idle"; bsShowVeil(null); }
  function tetrisPause(auto) { bsPause(auto); }
  function tetrisTogglePause() { bsTogglePause(); }
  function tetrisNewGame() { if (tetris.el) bsNewGame(); }

  function bsPadAct(kind) {
    if (kind === "left") bsMove(-1);
    else if (kind === "right") bsMove(1);
    else if (kind === "rotate") bsRotate(1);
    else if (kind === "down") bsSoftDrop();
    else if (kind === "drop") bsHardDrop();
    else if (kind === "pause") bsTogglePause();
  }

  function tetrisOnKey(e) {
    const app = state.apps.tetris;
    if (!app || app.status !== "open" || state.focused !== "tetris") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea") return;
    const k = e.key;
    let handled = true;
    if (k === "ArrowLeft") bsMove(-1);
    else if (k === "ArrowRight") bsMove(1);
    else if (k === "ArrowUp" || k === "x" || k === "X") bsRotate(1);
    else if (k === "z" || k === "Z") bsRotate(-1);
    else if (k === "ArrowDown") bsSoftDrop();
    else if (k === " " || k === "Spacebar") { if (!e.repeat) bsHardDrop(); }
    else if (k === "p" || k === "P") bsTogglePause();
    else if (k === "r" || k === "R") bsNewGame();
    else if (k === "Enter" && tetris.phase === "over") bsNewGame();
    else handled = false;
    if (handled) e.preventDefault();
  }

  function initTetris(el) {
    tetris.el = el;
    tetris.cvs = el.querySelector("#bsBoard");
    tetris.ctx = tetris.cvs ? tetris.cvs.getContext("2d") : null;
    tetris.nextCvs = el.querySelector("#bsNext");
    tetris.nctx = tetris.nextCvs ? tetris.nextCvs.getContext("2d") : null;
    tetris.veil = el.querySelector("#bsVeil");
    tetris.best = bsBest();
    bsUpdateHud();

    if (!tetris.keyBound) {
      tetris.keyBound = true;
      document.addEventListener("keydown", tetrisOnKey);
    }
    if (!tetris.padBound) {
      tetris.padBound = true;
      const pad = el.querySelector(".bsod-pad");
      let holdTimer = null, repTimer = null;
      const stopHold = () => { clearTimeout(holdTimer); clearInterval(repTimer); holdTimer = null; repTimer = null; };
      pad.addEventListener("pointerdown", (e) => {
        const b = e.target.closest(".bs-btn");
        if (!b) return;
        e.preventDefault();
        const kind = b.dataset.tk;
        b.classList.add("is-down");
        bsPadAct(kind);
        if (kind === "left" || kind === "right" || kind === "down") {
          stopHold();
          holdTimer = setTimeout(() => { repTimer = setInterval(() => bsPadAct(kind), 110); }, 260);
        }
      });
      ["pointerup", "pointercancel", "pointerleave", "pointerout"].forEach((ev) => pad.addEventListener(ev, (e) => {
        const b = e.target.closest && e.target.closest(".bs-btn");
        if (b) b.classList.remove("is-down");
        stopHold();
      }));
      pad.addEventListener("contextmenu", (e) => e.preventDefault());
      const retry = el.querySelector("#bsRetry");
      if (retry) retry.addEventListener("click", (ev) => { ev.stopPropagation(); bsNewGame(); });
      if (tetris.veil) tetris.veil.addEventListener("click", (e) => {
        if (e.target.closest("#bsRetry")) return;
        if (tetris.phase === "pause") bsResume();
      });
    }
    bsNewGame();
  }

  function tetrisOpen(el) {
    /* called on open and on taskbar restore */
    if (tetris.phase === "idle") bsNewGame();
    else if (tetris.phase === "pause") bsResume();
    else bsStartLoop();
  }

  /* ══════════════════════════════════════════════════════════════
     GYEOLHAP.EXE — The Genius 「결! 합!」 on a Win2K board
     3×3 cards, three attributes × three values: shape (● ▲ ■),
     ink (black / red / blue), card ground (white / gray / dark).
     Three cards are a HAP when every attribute is all-same or all-different.
     ══════════════════════════════════════════════════════════════ */
  const GH_SHAPE_NAME = ["circle", "triangle", "square"];
  const GH_COLOR_NAME = ["black", "red", "blue"];
  const GH_BG_NAME = ["white", "gray", "dark"];
  const GH_GLYPH = ["●", "▲", "■"];
  /* the three shapes are low-poly objects (SVG glyphs stay only as log marks):
     circle → cheeseburger · triangle → potato wedges · square → Big Mac box.
     Every object is the same normalised grayscale plate with its ink multiplied
     over the silhouette (see .gh-tint in style.css), so red is the same crimson
     and blue the same cobalt on white, gray and dark grounds; black stays
     charcoal and only gains a neutral rim on the dark tile. */
  const GH_OBJ = [
    { id: "burger", name: "cheeseburger", src: "assets/games/gyeolhap/burger.png" },
    { id: "wedges", name: "potato wedges", src: "assets/games/gyeolhap/wedges.png" },
    { id: "bigmac", name: "Big Mac box",  src: "assets/games/gyeolhap/bigmac.png" }
  ];
  const GH_KEY = ["K", "R", "B"];      /* ink: black · red · blue */
  const GH_BGKEY = ["W", "S", "D"];    /* ground: white · gray · dark */

  const gh = {
    el: null, board: [], haps: [], foundSets: [], foundTiles: new Set(), log: [],
    sel: [], score: 0, round: 1, best: 0, hints: 3, clear: false, bound: false,
    hintTimer: 0
  };

  function ghSound(kind) { try { if (Sound && typeof Sound.game === "function") Sound.game(kind); } catch (e) {} }
  function ghBestLoad() { try { return parseInt(localStorage.getItem(LS.gyeolBest) || "0", 10) || 0; } catch (e) { return 0; } }
  function ghBestSave(v) { try { localStorage.setItem(LS.gyeolBest, String(v)); } catch (e) {} }
  function ghSaveBestIf() { if (gh.score > gh.best) { gh.best = gh.score; ghBestSave(gh.best); } }

  function ghIsHap(a, b, c) {
    const same = (x, y, z) => (x === y && y === z) || (x !== y && y !== z && x !== z);
    return same(a.s, b.s, c.s) && same(a.c, b.c, c.c) && same(a.b, b.b, c.b);
  }
  function ghHapsOn(board) {
    const out = [];
    for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) for (let k = j + 1; k < 9; k++)
      if (ghIsHap(board[i], board[j], board[k])) out.push([i, j, k]);
    return out;
  }
  function ghKeyOf(tri) { return tri.slice().sort((x, y) => x - y).join("-"); }

  /* deal 9 distinct cards (of 27) so the board holds 2–6 valid HAPs */
  function ghGenBoard() {
    const deck = [];
    for (let s = 0; s < 3; s++) for (let c = 0; c < 3; c++) for (let b = 0; b < 3; b++) deck.push({ s, c, b });
    let fallback = null;
    for (let attempt = 0; attempt < 8000; attempt++) {
      const d = deck.slice();
      for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = d[i]; d[i] = d[j]; d[j] = t; }
      const board = d.slice(0, 9);
      const haps = ghHapsOn(board);
      if (haps.length >= 2 && haps.length <= 6) return board;
      if (!fallback && haps.length) fallback = board;
    }
    return fallback || deck.slice(0, 9);
  }

  function ghTileHTML(card, i) {
    const obj = GH_OBJ[card.s];
    const label = `row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${GH_SHAPE_NAME[card.s]} (${obj.name}), ${GH_COLOR_NAME[card.c]} light on ${GH_BG_NAME[card.b]}`;
    return `<button type="button" class="gh-tile gh-bg-${card.b} gh-ink-${card.c}" data-i="${i}" data-card="${card.s},${card.c},${card.b}" data-obj="${obj.id}" aria-pressed="false" aria-label="${label}">
      <span class="gh-art" aria-hidden="true">
        <img class="gh-obj" src="${obj.src}" alt="" draggable="false">
        <span class="gh-tint"></span>
      </span>
      <span class="gh-selnum" aria-hidden="true"></span>
      <span class="gh-mark" aria-hidden="true">✓</span>
    </button>`;
  }

  function buildGyeolhap() {
    return `
    <div class="win-app gh-app">
      <div class="gh-head">
        <div class="gh-stat"><span>SCORE</span><b id="ghScore">0</b></div>
        <div class="gh-stat"><span>FOUND</span><b id="ghFound">0/0</b></div>
        <div class="gh-stat"><span>ROUND</span><b id="ghRound">01</b></div>
        <div class="gh-stat"><span>BEST</span><b id="ghBest">0</b></div>
      </div>
      <div class="gh-stage">
        <div class="gh-board-wrap">
          <div class="gh-board" id="ghBoard" role="group" aria-label="3 by 3 card board"></div>

          <div class="gh-clear" id="ghClear" hidden>
            <div class="gh-clear-win">
              <div class="gh-clear-bar"><span>GYEOLHAP.EXE</span><b id="ghClearRound">ROUND 01 CLEAR</b></div>
              <div class="gh-clear-body">
                <p class="gh-clear-big">ROUND CLEAR!</p>
                <p class="gh-clear-sub">ALL HAPS FOUND · +3 BONUS</p>
                <button type="button" class="gh-next" id="ghNext">NEXT ROUND ▸</button>
              </div>
            </div>
          </div>
        </div>
        <div class="gh-msg" id="ghMsg" role="status" aria-live="polite">SELECT 3 CARDS · PRESS HAP!</div>
      </div>
      <div class="gh-btns">
        <button type="button" class="gh-btn gh-btn-hap" id="ghHap">HAP!</button>
        <button type="button" class="gh-btn gh-btn-gyeol" id="ghGyeol">GYEOL!</button>
        <button type="button" class="gh-btn" id="ghHint">HINT</button>
        <button type="button" class="gh-btn" id="ghNew">NEW</button>
      </div>
      <div class="gh-log-box">
        <div class="gh-log-head"><span>FOUND HAPs</span><em id="ghLogCount">0</em></div>
        <ul class="gh-log" id="ghLog"><li class="gh-log-empty">no haps found yet</li></ul>
      </div>
      <div class="win-status"><span class="ws-cell ws-grow" id="ghStatus">SELECTED 0/3</span><span class="ws-cell" id="ghHints">HINTS 3</span></div>
    </div>`;
  }

  function ghLogMsg(text, tone) {
    const m = gh.el && gh.el.querySelector("#ghMsg");
    if (!m) return;
    m.textContent = text;
    m.className = "gh-msg" + (tone ? " is-" + tone : "");
  }

  function ghRenderBoard() {
    if (!gh.el) return;
    const board = gh.el.querySelector("#ghBoard");
    if (board) board.innerHTML = gh.board.map((card, i) => ghTileHTML(card, i)).join("");
  }

  function ghFlash(indices, cls, ms) {
    if (!gh.el) return;
    indices.forEach((i) => {
      const t = gh.el.querySelector('.gh-tile[data-i="' + i + '"]');
      if (!t) return;
      t.classList.remove(cls);
      void t.offsetWidth;
      t.classList.add(cls);
      setTimeout(() => t.classList.remove(cls), ms || 520);
    });
  }

  function ghSync() {
    const el = gh.el; if (!el) return;
    const set = (id, v) => { const n = el.querySelector("#" + id); if (n) n.textContent = v; };
    const boardEl = el.querySelector("#ghBoard");
    if (boardEl) boardEl.classList.toggle("has-sel", gh.sel.length > 0);
    el.querySelectorAll(".gh-tile").forEach((t) => {
      const i = parseInt(t.dataset.i, 10);
      const pos = gh.sel.indexOf(i);
      t.classList.toggle("is-sel", pos >= 0);
      t.classList.toggle("is-found", gh.foundTiles.has(i));
      t.setAttribute("aria-pressed", pos >= 0 ? "true" : "false");
      const n = t.querySelector(".gh-selnum");
      if (n) n.textContent = pos >= 0 ? String(pos + 1) : "";
    });
    const log = el.querySelector("#ghLog");
    if (log) {
      log.innerHTML = gh.log.length
        ? gh.log.map((it) => `<li><b>#${pad2(it.n)}</b><span>${esc(it.text)}</span><em>+1</em></li>`).join("")
        : `<li class="gh-log-empty">no haps found yet</li>`;
      log.scrollTop = log.scrollHeight;
    }
    set("ghScore", String(gh.score));
    set("ghFound", gh.foundSets.length + "/" + gh.haps.length);
    set("ghRound", pad2(gh.round));
    set("ghBest", String(gh.best));
    set("ghStatus", "SELECTED " + gh.sel.length + "/3");
    set("ghHints", "HINTS " + gh.hints);
    set("ghLogCount", String(gh.foundSets.length));
  }

  function ghDeal() {
    gh.board = ghGenBoard();
    gh.haps = ghHapsOn(gh.board);
    gh.foundSets = [];
    gh.foundTiles = new Set();
    gh.log = [];
    gh.sel = [];
    gh.hints = 3;
    gh.clear = false;
    if (gh.hintTimer) { clearTimeout(gh.hintTimer); gh.hintTimer = 0; }
    if (gh.el) {
      const panel = gh.el.querySelector("#ghClear");
      if (panel) panel.hidden = true;
      gh.el.querySelectorAll(".gh-tile.is-hint, .gh-tile.is-bad, .gh-tile.is-ok").forEach((t) => t.classList.remove("is-hint", "is-bad", "is-ok"));
    }
    ghRenderBoard();
    ghSync();
  }

  function ghNewBoard() {
    if (!gh.el) return;
    ghDeal();
    ghLogMsg("NEW BOARD · SELECT 3 CARDS · PRESS HAP!", "");
    ghSound("start");
  }

  function ghNextRound() {
    if (!gh.el) return;
    gh.round += 1;
    ghDeal();
    ghLogMsg("ROUND " + pad2(gh.round) + " · SELECT 3 CARDS · PRESS HAP!", "");
    ghSound("start");
  }

  function ghToggleSelect(i) {
    if (gh.clear || isNaN(i)) return;
    const at = gh.sel.indexOf(i);
    if (at >= 0) { gh.sel.splice(at, 1); ghSound("key"); }
    else if (gh.sel.length >= 3) { ghSound("err"); ghLogMsg("3 CARDS SELECTED · PRESS HAP! OR DESELECT", "warn"); return; }
    else { gh.sel.push(i); ghSound("key"); }
    ghSync();
    if (gh.sel.length === 3) ghLogMsg("3 SELECTED · PRESS HAP! TO JUDGE", "");
    else ghLogMsg(gh.sel.length ? "SELECTED " + gh.sel.length + "/3" : "SELECT 3 CARDS · PRESS HAP!", "");
  }

  function ghJudge() {
    if (!gh.el || gh.clear) return;
    if (gh.sel.length !== 3) { ghSound("err"); ghLogMsg("SELECT 3 CARDS FIRST", "warn"); return; }
    const tri = gh.sel.slice().sort((a, b) => a - b);
    const key = tri.join("-");
    const cards = tri.map((i) => gh.board[i]);
    if (!ghIsHap(cards[0], cards[1], cards[2])) {
      gh.score -= 1; ghSaveBestIf();
      ghFlash(tri, "is-bad");
      ghSound("err");
      gh.sel = [];
      ghSync();
      ghLogMsg("NOT A HAP!  −1", "bad");
      return;
    }
    if (gh.foundSets.indexOf(key) >= 0) {
      gh.score -= 1; ghSaveBestIf();
      ghFlash(tri, "is-bad");
      ghSound("err");
      gh.sel = [];
      ghSync();
      ghLogMsg("ALREADY FOUND!  −1", "bad");
      return;
    }
    gh.score += 1;
    gh.foundSets.push(key);
    tri.forEach((i) => gh.foundTiles.add(i));
    const desc = tri.map((i) => { const c = gh.board[i]; return GH_GLYPH[c.s] + GH_KEY[c.c] + "/" + GH_BGKEY[c.b]; }).join("  ");
    gh.log.push({ n: gh.log.length + 1, text: "CELLS " + tri.map((i) => i + 1).join("·") + "   " + desc });
    ghSaveBestIf();
    ghFlash(tri, "is-ok");
    ghSound("hap");
    gh.sel = [];
    ghSync();
    const rest = gh.haps.length - gh.foundSets.length;
    ghLogMsg(rest === 0 ? "HAP!  +1 · ALL HAPS FOUND — PRESS GYEOL!" : "HAP!  +1", "ok");
  }

  function ghGyeol() {
    if (!gh.el || gh.clear) return;
    const rest = gh.haps.length - gh.foundSets.length;
    if (rest > 0) {
      gh.score -= 1; ghSaveBestIf();
      ghSound("err");
      ghSync();
      ghLogMsg("NOT GYEOL!  −1", "bad");
      return;
    }
    gh.score += 3;
    gh.clear = true;
    ghSaveBestIf();
    ghSound("gyeol");
    ghSync();
    ghLogMsg("GYEOL!  +3 · ROUND CLEAR!", "ok");
    const rt = gh.el.querySelector("#ghClearRound");
    if (rt) rt.textContent = "ROUND " + pad2(gh.round) + " CLEAR";
    const panel = gh.el.querySelector("#ghClear");
    if (panel) panel.hidden = false;
  }

  function ghHint() {
    if (!gh.el || gh.clear) return;
    if (gh.hints <= 0) { ghSound("err"); ghLogMsg("NO HINTS LEFT ON THIS BOARD", "warn"); return; }
    const open = gh.haps.filter((h) => gh.foundSets.indexOf(ghKeyOf(h)) < 0);
    if (!open.length) { ghSound("err"); ghLogMsg("NO HAPS LEFT — PRESS GYEOL!", "warn"); return; }
    const h = open[Math.floor(Math.random() * open.length)];
    const i = h[Math.floor(Math.random() * h.length)];
    gh.hints -= 1;
    ghSound("hint");
    ghFlash([i], "is-hint", 3200);
    ghSync();
    ghLogMsg("HINT — ONE CARD OF A HAP IS BLINKING", "warn");
  }

  /* one action for every control inside the window; returns true when handled
     (anything else — title-bar buttons, File/Edit menus — falls through to click) */
  function ghAct(target) {
    if (!target || !target.closest) return false;
    const tile = target.closest(".gh-tile");
    if (tile) { ghToggleSelect(parseInt(tile.dataset.i, 10)); return true; }
    const btn = target.closest("button");
    if (!btn) return false;
    if (btn.id === "ghHap") { ghJudge(); return true; }
    if (btn.id === "ghGyeol") { ghGyeol(); return true; }
    if (btn.id === "ghHint") { ghHint(); return true; }
    if (btn.id === "ghNew") { ghNewBoard(); return true; }
    if (btn.id === "ghNext") { ghNextRound(); return true; }
    return false;
  }

  function initGyeolhap(el) {
    gh.el = el;
    gh.best = ghBestLoad();
    if (!gh.bound) {
      gh.bound = true;
      wireTap(el, ghAct);
    }
    gh.round = 1;
    gh.score = 0;
    ghDeal();
    ghLogMsg("SELECT 3 CARDS · PRESS HAP!", "");
    ghSound("start");
  }

  function gyeolhapOpen(el) {
    gh.el = el;
    gh.best = ghBestLoad();
    ghSync();
  }

  /* ══════════════════════════════════════════════════════════════
     CIPHER.EXE — Win2K security terminal (Bulls & Cows)
     Secret code of 4 (or 3) distinct digits. S = strike (digit + spot),
     B = ball (digit, wrong spot), OUT = no digit matches. Ten tries.
     Entry is slot-based: tap a slot to focus it, tap the keypad to
     drop a digit in — works with mouse click, keyboard and phone taps.
     ══════════════════════════════════════════════════════════════ */
  const CP_MAX = 10;
  const cp = {
    el: null, len: 4, code: [], entry: [], cursor: 0, attempts: 0, log: [],
    hints: 1, hintPos: -1, status: "play", best: { 3: 0, 4: 0 }, bound: false
  };

  function cpSound(kind) { try { if (Sound && typeof Sound.game === "function") Sound.game(kind); } catch (e) {} }
  function cpBestLoad() {
    try {
      const v = JSON.parse(localStorage.getItem(LS.cipherBest) || "{}") || {};
      return { 3: parseInt(v["3"] || 0, 10) || 0, 4: parseInt(v["4"] || 0, 10) || 0 };
    } catch (e) { return { 3: 0, 4: 0 }; }
  }
  function cpBestSave() { try { localStorage.setItem(LS.cipherBest, JSON.stringify(cp.best)); } catch (e) {} }
  function cpGenCode(len) {
    const d = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = d[i]; d[i] = d[j]; d[j] = t; }
    return d.slice(0, len);
  }
  function cpFilled() { let n = 0; for (let i = 0; i < cp.len; i++) if (cp.entry[i] != null) n++; return n; }
  function cpNextEmpty(from) {
    for (let k = 0; k < cp.len; k++) {
      const i = ((from % cp.len) + cp.len + k) % cp.len;
      if (cp.entry[i] == null) return i;
    }
    return -1;
  }
  function cpResetEntry() {
    cp.entry = new Array(cp.len).fill(null);
    cp.cursor = 0;
  }
  function cpFlashNode(node, cls, ms) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
    setTimeout(() => node.classList.remove(cls), ms || 320);
  }
  function cpFlashKey(key, cls) {
    if (!cp.el) return;
    cpFlashNode(cp.el.querySelector('.cp-key[data-key="' + key + '"]'), cls);
  }
  function cpFlashSlot(i, cls) {
    if (!cp.el) return;
    cpFlashNode(cp.el.querySelector('.cp-slot[data-slot="' + i + '"]'), cls);
  }

  function buildCipher() {
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    return `
    <div class="win-app cp-app">
      <div class="cp-head">
        <div class="cp-head-row">
          <div class="cp-hcell cp-access"><span>ACCESS</span><b id="cpAccess">LOCKED</b></div>
          <div class="cp-hcell"><span>ATTEMPTS</span><b id="cpAttempts">0/10</b></div>
          <div class="cp-hcell"><span>BEST</span><b id="cpBest">—</b></div>
        </div>
        <div class="cp-head-row cp-tools">
          <div class="cp-diff" role="group" aria-label="Code length">
            <button type="button" class="cp-diff-btn is-active" data-len="4">4 DIGITS</button>
            <button type="button" class="cp-diff-btn" data-len="3">3 DIGITS</button>
          </div>
          <button type="button" class="cp-mini" id="cpHint">HINT</button>
          <button type="button" class="cp-mini" id="cpNew">NEW CODE</button>
        </div>
      </div>
      <div class="cp-slots-wrap">
        <div class="cp-slots" id="cpSlots" role="group" aria-label="Entered digits"></div>
        <div class="cp-hintline" id="cpHintLine" hidden></div>
      </div>
      <div class="cp-msg" id="cpMsg" role="status" aria-live="polite">ENTER 4 DIGITS · NO REPEATS · 10 TRIES</div>
      <div class="cp-log-box">
        <div class="cp-log-head"><span>#</span><span>GUESS</span><span>RESULT</span></div>
        <div class="cp-log" id="cpLog" role="log" aria-label="Attempt log"><div class="cp-log-empty">no attempts yet</div></div>
      </div>
      <div class="cp-pad" role="group" aria-label="Number keypad">
        ${keys.map((n) => `<button type="button" class="cp-key" data-key="${n}">${n}</button>`).join("")}
        <button type="button" class="cp-key cp-key-del" data-key="DEL">DEL</button>
        <button type="button" class="cp-key" data-key="0">0</button>
        <button type="button" class="cp-key cp-key-enter" data-key="ENTER">ENTER</button>
      </div>
      <div class="win-status"><span class="ws-cell ws-grow" id="cpStatus">CIPHER.EXE — 4-digit code, no repeats</span><span class="ws-cell cp-keyhint"><span class="kh-desk">KEYBOARD 0–9 · DEL · ENTER</span><span class="kh-touch">TAP 0–9 · DEL · ENTER</span></span></div>
      <div class="cp-dialog" id="cpDialog" hidden>
        <div class="cp-dialog-win" role="alertdialog" aria-labelledby="cpDialogBig">
          <div class="cp-dialog-bar"><span id="cpDialogTitle">CIPHER.EXE — ACCESS GRANTED</span></div>
          <div class="cp-dialog-body">
            <p class="cp-dialog-big" id="cpDialogBig">ACCESS GRANTED</p>
            <p class="cp-dialog-sub" id="cpDialogSub"></p>
            <div class="cp-dialog-code" id="cpDialogCode"></div>
            <button type="button" class="cp-dialog-btn" id="cpDialogBtn">NEW CODE</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  function cpMsg(text, tone) {
    const m = cp.el && cp.el.querySelector("#cpMsg");
    if (!m) return;
    m.textContent = text;
    m.className = "cp-msg" + (tone ? " is-" + tone : "");
  }

  function cpRender() {
    const el = cp.el; if (!el) return;
    const set = (id, v) => { const n = el.querySelector("#" + id); if (n) n.textContent = v; };
    el.classList.toggle("is-won", cp.status === "won");
    el.classList.toggle("is-lost", cp.status === "lost");
    const acc = el.querySelector("#cpAccess");
    if (acc) acc.textContent = cp.status === "won" ? "GRANTED" : cp.status === "lost" ? "DENIED" : "LOCKED";
    set("cpAttempts", cp.attempts + "/" + CP_MAX);
    set("cpBest", cp.best[cp.len] ? String(cp.best[cp.len]) : "—");
    set("cpStatus", "CIPHER.EXE — " + cp.len + "/" + cp.len + " digits · " + (cp.status === "play" ? (CP_MAX - cp.attempts) + " tries left" : cp.status === "won" ? "code cracked" : "locked out"));
    /* slots — each one is a focusable button; the focused slot has the
       yellow cursor frame, filled slots show the digit in white */
    const slots = el.querySelector("#cpSlots");
    if (slots) {
      let out = "";
      for (let i = 0; i < cp.len; i++) {
        const typed = cp.entry[i];
        const has = typed != null;
        const hinted = cp.hintPos === i && !has;
        const isCur = cp.status === "play" && i === cp.cursor;
        const cls = "cp-slot" + (has ? " is-filled" : "") + (isCur ? " is-cursor" : "") + (hinted ? " is-hint" : "");
        const val = has ? typed : (hinted ? cp.code[i] : "");
        out += `<button type="button" class="${cls}" data-slot="${i}" aria-label="digit position ${i + 1}${has ? ", " + typed : ", empty"}" aria-pressed="${isCur ? "true" : "false"}"><span>${val}</span></button>`;
      }
      slots.innerHTML = out;
    }
    const hl = el.querySelector("#cpHintLine");
    if (hl) {
      if (cp.hintPos >= 0) {
        hl.hidden = false;
        hl.innerHTML = "HINT · " + cp.code.map((d, i) => `<b>${i === cp.hintPos ? d : "▢"}</b>`).join(" ");
      } else { hl.hidden = true; hl.innerHTML = ""; }
    }
    /* log */
    const log = el.querySelector("#cpLog");
    if (log) {
      log.innerHTML = cp.log.length
        ? cp.log.map((it) => `<div class="cp-row${it.win ? " is-win" : ""}${it.out ? " is-out" : ""}" data-n="${pad2(it.n)}"><span class="cp-c-n">#${pad2(it.n)}</span><span class="cp-c-g">${it.guess.join(" ")}</span><span class="cp-c-r">${esc(it.result)}</span></div>`).join("")
        : `<div class="cp-log-empty">no attempts yet</div>`;
      log.scrollTop = log.scrollHeight;
    }
    /* difficulty buttons */
    el.querySelectorAll(".cp-diff-btn").forEach((b) => b.classList.toggle("is-active", parseInt(b.dataset.len, 10) === cp.len));
  }

  function cpShowDialog(won) {
    const dlg = cp.el && cp.el.querySelector("#cpDialog");
    if (!dlg) return;
    dlg.classList.toggle("is-granted", won);
    dlg.classList.toggle("is-denied", !won);
    dlg.querySelector("#cpDialogTitle").textContent = "CIPHER.EXE — " + (won ? "ACCESS GRANTED" : "ACCESS DENIED");
    dlg.querySelector("#cpDialogBig").textContent = won ? "ACCESS GRANTED" : "ACCESS DENIED";
    dlg.querySelector("#cpDialogSub").textContent = won
      ? "CODE CRACKED IN " + cp.attempts + " ATTEMPT" + (cp.attempts === 1 ? "" : "S") + " · BEST " + cp.best[cp.len]
      : "OUT OF ATTEMPTS (" + CP_MAX + ") · THE CODE WAS";
    dlg.querySelector("#cpDialogCode").textContent = cp.code.join(" ");
    const btn = dlg.querySelector("#cpDialogBtn");
    btn.textContent = won ? "NEW CODE" : "RETRY";
    dlg.hidden = false;
    try { btn.focus({ preventScroll: true }); } catch (e) {}
  }

  function cpDialogAction() {
    if (!cp.el) return;
    const dlg = cp.el.querySelector("#cpDialog");
    if (dlg) dlg.hidden = true;
    cpNewCode();
  }

  function cpNewCode(len) {
    if (!cp.el) return;
    if (len === 3 || len === 4) cp.len = len;
    cp.code = cpGenCode(cp.len);
    cpResetEntry();
    cp.attempts = 0;
    cp.log = [];
    cp.hints = 1;
    cp.hintPos = -1;
    cp.status = "play";
    const dlg = cp.el.querySelector("#cpDialog");
    if (dlg) dlg.hidden = true;
    cpSound("start");
    cpMsg("ENTER " + cp.len + " DIGITS · NO REPEATS · " + CP_MAX + " TRIES", "");
    cpRender();
  }

  /* tap a digit slot to move the cursor there */
  function cpSelectSlot(i) {
    if (!cp.el || cp.status !== "play" || isNaN(i) || i < 0 || i >= cp.len) return;
    cp.cursor = i;
    cpSound("key");
    cpRender();
    const v = cp.entry[i];
    cpMsg(v != null ? "SLOT " + (i + 1) + " SELECTED · " + v + " — TAP A DIGIT OR DEL" : "SLOT " + (i + 1) + " SELECTED — TAP A DIGIT", "");
  }

  function cpPlaceDigit(d) {
    const dup = cp.entry.indexOf(d);
    if (dup >= 0) {
      cpSound("err");
      cpFlashKey(String(d), "is-used");
      cpFlashSlot(dup, "is-dup");
      cpMsg("ALREADY USED — DIGIT " + d + " IS IN SLOT " + (dup + 1), "warn");
      return;
    }
    let at = cp.entry[cp.cursor] == null ? cp.cursor : cpNextEmpty(cp.cursor + 1);
    if (at < 0) at = cpNextEmpty(0);
    if (at < 0) { cpSound("err"); cpMsg("FULL · PRESS ENTER OR DEL", "warn"); return; }
    cp.entry[at] = d;
    const nxt = cpNextEmpty(at + 1);
    cp.cursor = nxt >= 0 ? nxt : at;
    cpSound("key");
    cpRender();
    const n = cpFilled();
    cpMsg(n >= cp.len ? cp.len + "/" + cp.len + " ENTERED — PRESS ENTER" : "DIGIT " + d + " → SLOT " + (at + 1) + " · " + n + "/" + cp.len, "");
  }

  function cpDelete() {
    let last = -1;
    for (let i = cp.len - 1; i >= 0; i--) if (cp.entry[i] != null) { last = i; break; }
    if (last < 0) { cpSound("err"); cpMsg("NOTHING TO DELETE", "warn"); return; }
    cp.entry[last] = null;
    cp.cursor = last;
    cpSound("key");
    cpRender();
    cpMsg("DELETED SLOT " + (last + 1) + " · " + cpFilled() + "/" + cp.len, "");
  }

  function cpInput(key) {
    if (!cp.el) return;
    if (cp.status !== "play") {
      if (key === "ENTER") cpDialogAction();
      return;
    }
    if (key === "DEL") { cpDelete(); return; }
    if (key === "ENTER") { cpSubmit(); return; }
    if (!/^[0-9]$/.test(key)) return;
    cpPlaceDigit(parseInt(key, 10));
  }

  function cpSubmit() {
    if (!cp.el) return;
    const filled = cpFilled();
    if (filled < cp.len) { cpSound("err"); cpFlashKey("ENTER", "is-miss"); cpMsg("ENTER " + cp.len + " DIGITS — " + filled + " OF " + cp.len + " ENTERED", "warn"); return; }
    const guess = cp.entry.slice();
    let s = 0, b = 0;
    for (let i = 0; i < cp.len; i++) {
      if (guess[i] === cp.code[i]) s++;
      else if (cp.code.indexOf(guess[i]) >= 0) b++;
    }
    cp.attempts += 1;
    const out = s === 0 && b === 0;
    const result = out ? "OUT" : s + "S " + b + "B";
    const won = s === cp.len;
    const lost = !won && cp.attempts >= CP_MAX;
    cp.log.push({ n: cp.attempts, guess, result, win: won, out });
    cpResetEntry();
    if (won) {
      cp.status = "won";
      if (!cp.best[cp.len] || cp.attempts < cp.best[cp.len]) { cp.best[cp.len] = cp.attempts; cpBestSave(); }
      cpSound("grant");
      cpRender();
      cpMsg("ACCESS GRANTED — CODE " + cp.code.join(" ") + " · " + cp.attempts + " ATTEMPTS", "ok");
      cpShowDialog(true);
    } else if (lost) {
      cp.status = "lost";
      cpSound("deny");
      cpRender();
      cpMsg("ACCESS DENIED — CODE WAS " + cp.code.join(" ") + " · PRESS RETRY", "bad");
      cpShowDialog(false);
    } else {
      cpSound(out ? "miss" : "ok");
      cpRender();
      cpMsg(out ? "OUT — NO DIGIT MATCHES" : result + " — KEEP GOING", out ? "warn" : "");
    }
  }

  function cpHint() {
    if (!cp.el || cp.status !== "play") return;
    if (cp.hints <= 0) { cpSound("err"); cpMsg("HINT ALREADY USED ON THIS CODE", "warn"); return; }
    const open = [];
    for (let i = 0; i < cp.len; i++) if (i !== cp.hintPos) open.push(i);
    const pos = open[Math.floor(Math.random() * open.length)];
    cp.hintPos = pos;
    cp.hints -= 1;
    cpSound("hint");
    cpRender();
    cpMsg("HINT — POSITION " + (pos + 1) + " IS " + cp.code[pos], "warn");
  }

  function cipherOnKey(e) {
    const app = state.apps.cipher;
    if (!app || app.status !== "open" || state.focused !== "cipher") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea") return;
    const k = e.key;
    if (/^[0-9]$/.test(k)) { cpInput(k); if (cp.status === "play") e.preventDefault(); }
    else if (k === "Backspace") { cpInput("DEL"); e.preventDefault(); }
    else if (k === "Enter") { cpInput("ENTER"); e.preventDefault(); }
  }

  function cpAct(target) {
    if (!target || !target.closest) return false;
    const key = target.closest(".cp-key");
    if (key) { cpInput(key.dataset.key); return true; }
    const slot = target.closest(".cp-slot");
    if (slot) { cpSelectSlot(parseInt(slot.dataset.slot, 10)); return true; }
    const diff = target.closest(".cp-diff-btn");
    if (diff) {
      const l = parseInt(diff.dataset.len, 10);
      if (l !== cp.len) cpNewCode(l);
      Sound.chime("tick");
      return true;
    }
    const b = target.closest("button");
    if (!b) return false;
    if (b.id === "cpHint") { cpHint(); return true; }
    if (b.id === "cpNew") { cpNewCode(); return true; }
    if (b.id === "cpDialogBtn") { cpDialogAction(); return true; }
    return false;
  }

  function initCipher(el) {
    cp.el = el;
    cp.best = cpBestLoad();
    if (!cp.bound) {
      cp.bound = true;
      wireTap(el, cpAct);
      /* press feedback that also works on iOS (where :active needs a touch listener) */
      el.addEventListener("pointerdown", (e) => {
        const t = e.target.closest(".cp-key, .cp-slot, .cp-diff-btn, .cp-mini, .cp-dialog-btn");
        if (t) t.classList.add("is-down");
      });
      const clearDown = () => el.querySelectorAll(".is-down").forEach((n) => n.classList.remove("is-down"));
      el.addEventListener("pointerup", clearDown);
      el.addEventListener("pointercancel", clearDown);
      el.addEventListener("pointerleave", clearDown);
      document.addEventListener("keydown", cipherOnKey);
    }
    cp.len = 4;
    cpNewCode(4);
  }

  function cipherOpen(el) {
    cp.el = el;
    cp.best = cpBestLoad();
    cpRender();
  }

  /* ══════════════════════════════════════════════════════════════
     AFTER-BUILD / AFTER-OPEN HOOKS
     ══════════════════════════════════════════════════════════════ */
  const AFTER_BUILD = {
    work: initGame,
    archive: initArchive,
    cd: initCD,
    info: initInfo,
    contact: initContact,
    lab: initLab,
    tetris: initTetris,
    gyeolhap: initGyeolhap,
    cipher: initCipher,
    rules: initRules,
    gallery: initViewer
  };
  const AFTER_OPEN = {
    cd: (el) => { if (!el.querySelector("#cdEmbedHost").firstChild) mountStream(el, false); updateCDUI(el); },
    lab: (el) => initLab(el),
    tetris: tetrisOpen,
    gyeolhap: gyeolhapOpen,
    cipher: cipherOpen,
    gallery: viewerResume,
    orb: orbOpen
  };

  /* ══════════════════════════════════════════════════════════════
     GLOBAL EVENTS + BOOT
     ══════════════════════════════════════════════════════════════ */
  function bindGlobals() {
    /* click empty desktop → deselect */
    $("#desktop").addEventListener("pointerdown", (e) => {
      if (e.target === $("#desktop") || e.target.classList.contains("bubble")) {
        selectIcon(null);
        setStart(false);
      }
    });

    /* clicking anywhere outside a window menu / the Start menu closes them */
    document.addEventListener("pointerdown", (e) => {
      if (!e.target.closest(".win-menu")) {
        $$(".wm-drop").forEach((d) => d.remove());
        $$(".wm-btn.is-open").forEach((b) => b.classList.remove("is-open"));
      }
      if (startOpen && !e.target.closest("#startWrap")) setStart(false);
    });

    /* auto-pause the tetris when the tab or app loses focus */
    document.addEventListener("visibilitychange", () => { if (document.hidden) bsPause(true); });
    window.addEventListener("blur", () => bsPause(true));

    /* sound toggle */
    $("#soundToggle").addEventListener("click", () => toggleSound());

    /* lightbox Escape + keyboard shortcuts */
    document.addEventListener("keydown", (e) => {
      const lb = $("#lightbox");
      if (e.key === "Escape") {
        if (!lb.hidden) { closeLightbox(); return; }
        const wmd = $(".wm-drop");
        if (wmd) { wmd.remove(); $$(".wm-btn.is-open").forEach((b) => b.classList.remove("is-open")); return; }
        if (startOpen) { setStart(false); return; }
      }
      if (state.focused && VIEWER_START[state.focused] != null && state.apps[state.focused] && state.apps[state.focused].status === "open") {
        const vel = state.apps[state.focused].el;
        if (e.key === "ArrowLeft") { e.preventDefault(); viewerStep(vel, state.focused, -1); return; }
        if (e.key === "ArrowRight") { e.preventDefault(); viewerStep(vel, state.focused, 1); return; }
        if (e.key === " " && !e.metaKey && !e.ctrlKey) { e.preventDefault(); viewerToggle(vel, state.focused); return; }
      }
      if (e.metaKey || e.ctrlKey) {
        const k = e.key.toLowerCase();
        if (k === "r" && e.altKey) { e.preventDefault(); resetLayout(); return; }
        if (k === "1") { e.preventDefault(); openApp("about"); }
        else if (k === "2") { e.preventDefault(); openApp("work"); }
        else if (k === "3") { e.preventDefault(); openApp("archive"); }
        else if (k === "4") { e.preventDefault(); openApp("cd"); }
        else if (k === "w") { if (state.focused) { e.preventDefault(); closeApp(state.focused); } }
        else if (k === "m") { if (state.focused) { e.preventDefault(); minimizeApp(state.focused); } }
      }
    });

    /* keep icons & bubble inside the viewport on resize */
    let rz = null;
    window.addEventListener("resize", () => {
      clearTimeout(rz);
      rz = setTimeout(() => {
        layoutCrt();
        layoutIcons();
        const b = $("#orbBubble");
        if (b) b.classList.remove("is-visible");
        /* if we just crossed the mobile breakpoint, reset window placement flags */
        Object.values(state.apps).forEach((app) => {
          if (isMobile()) { app.el.classList.remove("is-max"); }
        });
        /* keep open windows inside the desktop after a resize */
        if (!isMobile()) {
          const layer = $("#windowsLayer").getBoundingClientRect();
          Object.values(state.apps).forEach((app) => {
            if (app.status !== "open" || !app.placed || app.el.classList.contains("is-max")) return;
            const r = app.el.getBoundingClientRect();
            if (!r.width) return;
            const left = r.left - layer.left, top = r.top - layer.top;
            const nl = clamp(left, 8, Math.max(8, layer.width - r.width - 8));
            const nt = clamp(top, 8, Math.max(8, layer.height - r.height - 88));
            if (Math.abs(nl - left) > 1) app.el.style.left = nl + "px";
            if (Math.abs(nt - top) > 1) app.el.style.top = nt + "px";
          });
        }
      }, 120);
    });
    window.addEventListener("orientationchange", () => setTimeout(layoutIcons, 250));

    /* keep window drags from selecting text */
    document.addEventListener("selectstart", (e) => {
      if (e.target.closest && (e.target.closest(".win-bar") || e.target.closest(".desk-icon"))) e.preventDefault();
    });
  }

  /* ══════════════════════════════════════════════════════════════
     CRT GLASS HOUSING — pillowed aperture path built in viewport px
     so the curve is identical on any aspect ratio (desktop + phone).
     Pure SVG fill/stroke, no CSS filter: safe for iOS Safari touch.
     The taskbar is molded to the same curve: its SVG skin bows with
     the aperture bottom and the controls ride the bow.
     ══════════════════════════════════════════════════════════════ */
  function crtMetrics() {
    const cs = getComputedStyle(document.documentElement);
    const val = (name, fallback) => { const n = parseFloat(cs.getPropertyValue(name)); return isFinite(n) ? n : fallback; };
    const w = window.innerWidth, h = window.innerHeight;
    const bx = val("--crt-bx", 12), bt = val("--crt-bt", 10), bb = val("--crt-bb", 12);
    const bow = Math.min(val("--crt-bow", 5), h * 0.03, w * 0.04);
    const c = Math.min(val("--crt-corner", 34), Math.min(w, h) * 0.14);
    return { w, h, bx, bt, bb, bow, c };
  }

  function crtAperture(m) {
    const { w, h, bx, bb, bow, c } = m;
    const L = bx, R = w - bx, T = m.bt, B = h - bb;
    const f = (n) => n.toFixed(1);
    return [
      `M ${f(L + c)} ${f(T + bow)}`,
      `Q ${f(w / 2)} ${f(T - bow)} ${f(R - c)} ${f(T + bow)}`,
      `Q ${f(R)} ${f(T + bow)} ${f(R)} ${f(T + bow + c)}`,
      `Q ${f(R + 2 * bow)} ${f(h / 2)} ${f(R)} ${f(B - bow - c)}`,
      `Q ${f(R)} ${f(B - bow)} ${f(R - c)} ${f(B - bow)}`,
      `Q ${f(w / 2)} ${f(B + bow)} ${f(L + c)} ${f(B - bow)}`,
      `Q ${f(L)} ${f(B - bow)} ${f(L)} ${f(B - bow - c)}`,
      `Q ${f(L - 2 * bow)} ${f(h / 2)} ${f(L)} ${f(T + bow + c)}`,
      `Q ${f(L)} ${f(T + bow)} ${f(L + c)} ${f(T + bow)}`,
      "Z"
    ].join(" ");
  }

  /* bend the Win2K bar onto the tube curve: the face SVG bows down by
     `bow` at the centre, each control gets translateY(dy) + rotate(θ) at
     its own x so it stays parallel to the curve locally. */
  function layoutTaskbar(m) {
    const bar = $(".taskbar");
    if (!bar) return;
    const w = m.w, bow = m.bow;
    const H = bar.offsetHeight;
    const f = (n) => (Math.round(n * 100) / 100);
    const face = $("#tbFace"), hi = $("#tbHi"), hiIn = $("#tbHiIn");
    if (face) face.setAttribute("d", `M0 0 Q ${f(w / 2)} ${f(2 * bow)} ${w} 0 L ${w} ${H} L 0 ${H} Z`);
    if (hi) hi.setAttribute("d", `M0 0 Q ${f(w / 2)} ${f(2 * bow)} ${w} 0`);
    if (hiIn) hiIn.setAttribute("d", `M0 2 Q ${f(w / 2)} ${f(2 * bow + 2)} ${w} 2`);
    bar.querySelectorAll(".tb-start, .tb-grip, .tb-task, .tb-tray").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const t = clamp((r.left + r.width / 2) / w, 0, 1);
      const dy = 4 * bow * t * (1 - t);
      const deg = Math.atan((4 * bow * (1 - 2 * t)) / w) * 180 / Math.PI;
      el.style.transform = `translateY(${f(dy)}px) rotate(${f(deg)}deg)`;
    });
  }

  function layoutCrt() {
    const svg = $("#crtSvg");
    if (!svg) return;
    const m = crtMetrics();
    const { w, h } = m;
    document.documentElement.style.setProperty("--crt-bow-eff", m.bow + "px");
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    const d = crtAperture(m);
    const bezel = $("#crtBezel");
    if (bezel) bezel.setAttribute("d", "M0 0H" + w + "V" + h + "H0Z " + d);
    ["#crtShadeA", "#crtShadeB", "#crtRim"].forEach((id) => {
      const p = $(id);
      if (p) p.setAttribute("d", d);
    });
    layoutTaskbar(m);
  }

  function init() {
    applyLab(false);
    layoutCrt();
    initTaskbar();
    buildDesktop();
    buildDock();
    layoutIcons();          /* again now that the dock has its height */
    initLightbox();
    bindGlobals();
    tickClock();
    setInterval(tickClock, 1000);

    /* reset sound button to off (default) */
    const sb = $("#soundToggle");
    if (sb) {
      sb.classList.remove("is-on");
      sb.setAttribute("aria-pressed", "false");
      sb.title = "Sound off";
    }

    syncDockStates();

    /* About opens by default on the desktop (not on phones) */
    if (!isMobile()) {
      openApp("about");
    }
    document.body.classList.add("is-ready");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
