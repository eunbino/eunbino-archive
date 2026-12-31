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

  const LS = {
    pos: "eunbino.archive.positions.v1",
    lab: "eunbino.archive.lab.v2",
    workView: "eunbino.archive.workview.v1"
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
    workView: lsGet(LS.workView, "grid") || "grid",
    lab: Object.assign({ scan: 0, tint: 0, bloom: 0, contrast: 0, phosphor: 1 }, lsGet(LS.lab, {}) || {}),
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
     MENU BAR
     ══════════════════════════════════════════════════════════════ */
  const MENUS = [
    { id: "file", label: "File", items: [
      { label: "Open About", app: "about", key: "⌘1" },
      { label: "Open Work", app: "work", key: "⌘2" },
      { label: "Open Archive", app: "archive", key: "⌘3" },
      { label: "Open CD 01", app: "cd", key: "⌘4" },
      { sep: true },
      { label: "Close Window", action: "close", key: "⌘W" }
    ]},
    { id: "view", label: "View", items: [
      { label: "Work: Toggle Grid / List", action: "toggleView" },
      { label: "Phosphor Green", action: "phosphor", check: "phosphor" },
      { label: "Zoom Focused Window", action: "zoom" },
      { label: "Sound", action: "sound", check: "sound" },
      { sep: true },
      { label: "Reset Layout", action: "reset", key: "⌥⌘R" }
    ]},
    { id: "archive", label: "Archive", items: [
      { label: "Work Folder", app: "work" },
      { label: "Archive Folder", app: "archive" },
      { label: "CD 01 Player", app: "cd" },
      { sep: true },
      { label: "Info", app: "info" },
      { label: "Contact", app: "contact" },
      { label: "Lab", app: "lab" },
      { sep: true },
      { label: "Gallery", app: "gallery" },
      { label: "orb", app: "orb" },
      { label: "CRT 01", app: "crt01" },
      { label: "SKY", app: "sky" },
      { label: "CALL", app: "call" },
      { label: "???", app: "unknown" }
    ]},
    { id: "window", label: "Window", items: [
      { label: "Minimize Window", action: "minimize", key: "⌘M" },
      { label: "Zoom Focused Window", action: "zoom" },
      { sep: true },
      { label: "Close Window", action: "close", key: "⌘W" }
    ]}
  ];

  let openMenu = null;

  /* the trigger button of a menubar drop (menu tab or the apple mark) */
  function menuTrigger(item) {
    return item ? item.querySelector(":scope > .mb-btn, :scope > .mb-mark") : null;
  }

  /* keep the Mac menubar in sync: active app label + ✓ on active toggles */
  function syncMenuBar() {
    const appEl = $("#mbAppName");
    if (!appEl) return;
    const active = state.focused && APPS[state.focused] ? APPS[state.focused] : null;
    const name = active ? active.title : "eunbino";
    if (appEl.textContent !== name) appEl.textContent = name;
    appEl.title = active ? "eunbino — " + active.title : "eunbino — active window";
    $$("#menubar .mb-action[data-check]").forEach((el) => {
      const c = el.dataset.check;
      const on = c === "phosphor" ? !!state.lab.phosphor
               : c === "sound" ? !!state.soundOn : false;
      const slot = el.querySelector(".mb-check");
      if (slot) slot.textContent = on ? "✓" : "";
      el.setAttribute("aria-checked", on ? "true" : "false");
    });
  }

  function initMenus() {
    const wrap = $("#mbMenus");
    wrap.innerHTML = MENUS.map((m) => `
      <div class="mb-item has-drop" data-menu="${m.id}">
        <button type="button" class="mb-btn" aria-haspopup="true" aria-expanded="false">${esc(m.label)}</button>
        <div class="mb-drop" role="menu">
          ${m.items.map((it) => it.sep
            ? `<div class="mb-sep" role="separator"></div>`
            : `<button type="button" class="mb-action" role="${it.check ? "menuitemcheckbox" : "menuitem"}"${it.app ? ` data-app="${it.app}"` : ""}${it.action ? ` data-action="${it.action}"` : ""}${it.check ? ` data-check="${it.check}" aria-checked="false"` : ""}>
                 <span class="mb-check" aria-hidden="true"></span><span class="mb-label">${esc(it.label)}</span>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ""}
               </button>`).join("")}
        </div>
      </div>`).join("");

    /* dropdown behaviour (apple mark, menu tabs, clock) */
    $$(".has-drop", $("#menubar")).forEach((item) => {
      const btn = menuTrigger(item);
      if (!btn) return;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (openMenu === item) { setMenu(null); return; }
        if (item.id === "clockWrap") renderClockDrop();
        setMenu(item);
      });
      if (item.classList.contains("mb-item")) {
        item.addEventListener("mouseenter", () => {
          if (openMenu && openMenu.classList.contains("mb-item") && openMenu !== item) setMenu(item);
        });
      }
    });

    /* action delegation */
    document.addEventListener("click", (e) => {
      const act = e.target.closest(".mb-action");
      if (!act) return;
      setMenu(null);
      if (act.dataset.app) openApp(act.dataset.app);
      else handleAction(act.dataset.action);
    });

    document.addEventListener("pointerdown", (e) => {
      if (openMenu && !e.target.closest(".has-drop")) setMenu(null);
    });

    syncMenuBar();
  }

  function setMenu(item) {
    $$(".has-drop.is-open").forEach((x) => {
      if (x !== item) {
        x.classList.remove("is-open");
        const b = menuTrigger(x);
        if (b) b.setAttribute("aria-expanded", "false");
      }
    });
    if (item) {
      syncMenuBar();
      item.classList.add("is-open");
      const b = menuTrigger(item);
      if (b) b.setAttribute("aria-expanded", "true");
      /* keep the dropdown inside the viewport on narrow screens / right edge */
      const drop = item.querySelector(":scope > .mb-drop");
      if (drop && !item.classList.contains("mb-clock-wrap")) {
        drop.style.left = "";
        drop.style.right = "";
        const r = drop.getBoundingClientRect();
        const vw = window.innerWidth;
        let shift = 0;
        if (r.right > vw - 8) shift = vw - 8 - r.right;
        if (r.left + shift < 8) shift += 8 - (r.left + shift);
        if (Math.abs(shift) > 0.5) {
          const ir = item.getBoundingClientRect();
          drop.style.left = (r.left - ir.left + shift).toFixed(1) + "px";
        }
      }
    }
    openMenu = item;
  }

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
      case "toggleView":
        toggleWorkView();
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

  /* ── Clock (KST) ───────────────────────────────────────────── */
  function renderClockDrop() {
    const drop = $("#clockDrop");
    const now = new Date();
    drop.innerHTML = `
      <div class="clock-card">
        <div class="clock-big">${esc(now.toLocaleTimeString("en-US", { timeZone: "Asia/Seoul", hour: "numeric", minute: "2-digit", second: "2-digit" }))}</div>
        <div class="clock-date">${esc(now.toLocaleDateString("en-US", { timeZone: "Asia/Seoul", weekday: "long", year: "numeric", month: "long", day: "numeric" }))}</div>
        <div class="clock-zone"><span class="tz-dot"></span>KST · Asia/Seoul · UTC+9</div>
      </div>`;
  }
  function menuClockText(d) {
    const tz = { timeZone: "Asia/Seoul" };
    const day = d.toLocaleDateString("en-US", Object.assign({ weekday: "short" }, tz));
    const hm = d.toLocaleTimeString("en-US", Object.assign({ hour: "numeric", minute: "2-digit" }, tz));
    return (day + " " + hm).replace(/\u202F/g, " ");
  }
  function tickClock() {
    const now = new Date();
    $("#clockBtn").textContent = menuClockText(now);
    const drop = $("#clockDrop");
    if (drop && drop.querySelector(".clock-big")) {
      drop.querySelector(".clock-big").textContent = now.toLocaleTimeString("en-US", { timeZone: "Asia/Seoul", hour: "numeric", minute: "2-digit", second: "2-digit" });
      drop.querySelector(".clock-date").textContent = now.toLocaleDateString("en-US", { timeZone: "Asia/Seoul", weekday: "long", year: "numeric", month: "long", day: "numeric" });
    }
  }

  /* ── Sound toggle (UI chimes; off by default) ──────────────── */
  function toggleSound(force) {
    state.soundOn = typeof force === "boolean" ? force : !state.soundOn;
    Sound.setUiSound(state.soundOn);
    const b = $("#soundToggle");
    b.classList.toggle("is-on", state.soundOn);
    b.setAttribute("aria-pressed", state.soundOn ? "true" : "false");
    b.title = state.soundOn ? "Sound on" : "Sound off";
    syncMenuBar();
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

  /* phones scroll a taller collage canvas so the icons can be large */
  const M_CANVAS = 1360;

  function layoutIcons() {
    const desk = $("#desktop");
    const mobile = isMobile();
    const W = desk.clientWidth;
    const H = mobile ? M_CANVAS : desk.clientHeight;
    if (!W || !H) return;
    const dock = $("#dock");
    const dockTop = mobile ? H - 6 : (dock && dock.offsetHeight ? H - dock.offsetHeight - 24 : H - 24);
    const edge = mobile ? 6 : 4;
    const items = [];
    $$(".desk-icon", desk).forEach((btn) => {
      const icon = DATA.desk.icons.find((i) => i.id === btn.dataset.id);
      if (!icon) return;
      const pos = mobile
        ? { x: icon.mx != null ? icon.mx : icon.x, y: icon.my != null ? icon.my : icon.y }
        : (state.positions[icon.id] || { x: icon.x, y: icon.y });
      const w = btn.offsetWidth, h = btn.offsetHeight;
      items.push({
        btn,
        w, h,
        cx: clamp(pos.x * W, w / 2 + edge, W - w / 2 - edge),
        cy: clamp(pos.y * H, h / 2 + edge, dockTop - h / 2)
      });
    });
    /* keep the collage irregular but never overlapping: a few soft pushes
       along the axis of least penetration */
    const pad = mobile ? 4 : 2;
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
      if (mobile) {
        it.btn.style.left = it.cx.toFixed(1) + "px";
        it.btn.style.top = it.cy.toFixed(1) + "px";
      } else {
        it.btn.style.left = (it.cx / W * 100).toFixed(3) + "%";
        it.btn.style.top = (it.cy / H * 100).toFixed(3) + "%";
      }
    });
    if (mobile) desk.style.setProperty("--mcanvas", H + "px");
    else desk.style.removeProperty("--mcanvas");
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
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        selectIcon(btn);
        Sound.chime("tick");
        activateIcon(icon);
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
    about:   { title: "About",   width: 448, height: 252, anchor: "br",     build: buildAbout },
    work:    { title: "Work",    width: 792, height: 548, anchor: "center", build: buildWork },
    archive: { title: "Archive", width: 792, height: 576, anchor: "center", build: buildArchive },
    cd:      { title: "CD 01",   width: 452, height: 648, anchor: "center", build: buildCD },
    info:    { title: "Info",    width: 480, height: 464, anchor: "center", build: buildInfo },
    contact: { title: "Contact", width: 436, height: 284, anchor: "center", build: buildContact },
    lab:     { title: "Lab",     width: 496, height: 566, anchor: "center", build: buildLab },
    gallery: { title: "Gallery", width: 524, height: 604, anchor: "center", build: buildViewer },
    orb:     { title: "orb",     width: 524, height: 604, anchor: "center", build: buildViewer },
    crt01:   { title: "CRT 01",  width: 524, height: 604, anchor: "center", build: buildViewer },
    sky:     { title: "SKY",     width: 524, height: 604, anchor: "center", build: buildViewer },
    call:    { title: "CALL",    width: 524, height: 604, anchor: "center", build: buildViewer },
    unknown: { title: "???",     width: 524, height: 604, anchor: "center", build: buildViewer }
  };

  /* viewer windows — each opens the 8-signal gallery at its own slide */
  const VIEWER_START = { gallery: 0, crt01: 0, orb: 1, sky: 2, call: 4, unknown: 3 };

  const DOCK_APPS = [
    { id: "work",    label: "Work",    icon: "assets/icons/work.png" },
    { id: "archive", label: "Archive", icon: "assets/icons/archive.png" },
    { id: "cd",      label: "CD 01",   icon: "assets/icons/cd.png" },
    { id: "info",    label: "Info",    icon: "assets/icons/info.png" },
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
        <div class="traffic">
          <button type="button" class="tl tl-close" data-win="close" aria-label="Close ${esc(def.title)}">
            <svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true"><path d="M2 2l6 6M8 2L2 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
          </button>
          <button type="button" class="tl tl-min" data-win="min" aria-label="Minimize ${esc(def.title)}">
            <svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true"><path d="M2 5h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </button>
          <button type="button" class="tl tl-max" data-win="max" aria-label="Zoom ${esc(def.title)}">
            <svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true"><path d="M2.3 2.3h5.4v5.4H2.3z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
          </button>
        </div>
        <div class="win-title">${esc(def.title)}</div>
        <div class="win-bar-right" aria-hidden="true"><span></span><span></span><span></span></div>
      </header>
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
    app.status = "closed";
    const el = app.el;
    el.classList.remove("is-focused", "is-minimized", "is-entering");
    el.classList.add("is-closing");
    const hide = () => { if (app.status === "closed") { el.style.display = "none"; el.classList.remove("is-closing"); } };
    setTimeout(hide, 170);
    if (id === "cd") destroyEmbed(app.el);   /* unload the official embed → audio stops */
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
    </div>`;
  }

  /* ── Work ──────────────────────────────────────────────────── */
  function codeLine(line) {
    let h = esc(line);
    h = h.replace(/(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;)/g, '<i class="s">$1</i>');
    h = h.replace(/(#[^<]*$|\/\/[^<]*$)/, '<i class="c">$1</i>');
    return h;
  }

  function miniPreview(p, w) {
    if (!p) return "";
    if (p.type === "web") {
      return `<div class="pv pv-web">
        <div class="pv-left">
          <div class="pv-h"><b></b><b class="w70"></b></div>
          <div class="pv-line w90"></div>
          <div class="pv-line w60"></div>
          <span class="pv-pill"></span>
        </div>
        <div class="pv-card">
          ${(p.rows || []).map((r, i) => `<em class="pv-row"><i class="pv-dot"></i><span>${esc(r)}</span></em>`).join("")}
        </div>
      </div>`;
    }
    if (p.type === "table") {
      return `<div class="pv pv-table">
        <div class="pv-thead"><span></span><span></span><span></span><span></span></div>
        ${(p.rows || []).map((r) => `<div class="pv-trow">
            <span class="c1">${esc(r[0])}</span><span class="c2">${esc(r[1])}</span><span class="c3">${esc(r[2])}</span>
            <em class="st ${r[3] === "warn" ? "warn" : "ok"}"></em></div>`).join("")}
      </div>`;
    }
    /* code */
    return `<pre class="pv pv-code">${(p.code || []).map((l) => `<span>${codeLine(l) || "&nbsp;"}</span>`).join("")}</pre>`;
  }

  function workLinks(w) {
    const l = w.links || {};
    let out = "";
    if (l.live) out += `<a class="work-link" href="${esc(l.live)}" target="_blank" rel="noopener">Live ↗</a>`;
    if (l.source) out += `<a class="work-link" href="${esc(l.source)}" target="_blank" rel="noopener">Source ↗</a>`;
    return out;
  }

  function workCard(w) {
    return `<article class="work-card" style="--acc:${esc(w.accent || "#3b7ddd")}">
      <div class="work-thumb">
        <div class="mini-win">
          <div class="mini-bar"><i></i><i></i><i></i><span>${esc((w.preview && w.preview.url) || "")}</span></div>
          <div class="mini-body">${miniPreview(w.preview, w)}</div>
        </div>
      </div>
      <div class="work-info">
        <div class="work-top"><h3>${esc(w.title)}</h3><span class="work-year">${esc(w.year || "")}</span></div>
        <p class="work-blurb">${esc(w.blurb)}</p>
        <div class="work-foot">
          <div class="tags">${(w.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
          <div class="work-links">${workLinks(w)}</div>
        </div>
      </div>
    </article>`;
  }

  function workRow(w, i) {
    return `<div class="work-row" style="--acc:${esc(w.accent || "#3b7ddd")}">
      <span class="wr-idx">${pad2(i + 1)}</span>
      <div class="wr-main">
        <div class="wr-top"><h3>${esc(w.title)}</h3><span class="work-year">${esc(w.year || "")}</span></div>
        <p>${esc(w.blurb)}</p>
      </div>
      <div class="wr-side">
        <div class="tags">${(w.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        <div class="work-links">${workLinks(w)}</div>
      </div>
    </div>`;
  }

  function buildWork() {
    const works = DATA.works;
    return `
    <div class="win-app work-app">
      <div class="app-toolbar">
        <div class="seg" role="tablist" aria-label="Work view">
          <button type="button" class="seg-btn" data-workview="grid" role="tab" aria-selected="true">Grid</button>
          <button type="button" class="seg-btn" data-workview="list" role="tab" aria-selected="false">List</button>
        </div>
        <span class="toolbar-meta">${works.length} items · public repositories</span>
      </div>
      <div class="pad work-scroll">
        <div class="work-grid" data-panel="grid">${works.map(workCard).join("")}</div>
        <div class="work-list" data-panel="list" hidden>${works.map(workRow).join("")}</div>
      </div>
    </div>`;
  }

  function initWork(el) {
    const grid = el.querySelector('[data-panel="grid"]');
    const list = el.querySelector('[data-panel="list"]');
    const btns = $$("[data-workview]", el);
    const apply = (v) => {
      state.workView = v === "list" ? "list" : "grid";
      lsSet(LS.workView, state.workView);
      btns.forEach((b) => {
        const on = b.dataset.workview === state.workView;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      grid.hidden = state.workView !== "grid";
      list.hidden = state.workView !== "list";
    };
    btns.forEach((b) => b.addEventListener("click", () => { apply(b.dataset.workview); Sound.chime("tick"); }));
    el._applyWorkView = apply;
    apply(state.workView);
  }

  function toggleWorkView() {
    state.workView = state.workView === "grid" ? "list" : "grid";
    lsSet(LS.workView, state.workView);
    const app = state.apps.work;
    if (app && app.el._applyWorkView) {
      app.el._applyWorkView(state.workView);
    } else {
      openApp("work");
      if (state.apps.work && state.apps.work.el._applyWorkView) state.apps.work.el._applyWorkView(state.workView);
    }
    toast("work · " + state.workView);
  }

  /* ── Archive ───────────────────────────────────────────────── */
  function buildArchive() {
    const items = DATA.archive.map((a, i) => {
      const wide = /wallpaper|art\//.test(a.image || "");
      return `
      <button type="button" class="arch-card" data-arch="${i}">
        <div class="arch-thumb ${wide ? "is-wide" : "is-icon"}"><img src="${esc(a.image)}" alt="" loading="lazy" draggable="false"></div>
        <div class="arch-meta"><span class="arch-file">${esc(a.title)}</span><span class="arch-year">${esc(a.year || "")}</span></div>
        <span class="arch-note">${esc(a.blurb)}</span>
      </button>`;
    }).join("");
    const motion = (DATA.gallery || []).map((g, i) => {
      const thumb = g.kind === "gif" ? (g.poster || g.src) : g.src;
      return `
      <button type="button" class="motion-card" data-gi="${i}" aria-label="open ${esc(g.title)} in the viewer">
        <span class="motion-thumb"><img src="${esc(thumb)}" alt="" loading="lazy" draggable="false"><i class="motion-tag">${g.kind === "gif" ? "GIF" : "CRT"}</i></span>
        <span class="motion-cap"><b>${pad2(i + 1)}</b>${esc(g.title)}</span>
      </button>`;
    }).join("");
    return `
    <div class="win-app archive-app">
      <div class="app-toolbar">
        <span class="toolbar-title">contact sheet</span>
        <span class="toolbar-meta">${DATA.archive.length} files</span>
      </div>
      <div class="motion-strip" role="group" aria-label="Motion signals">
        <div class="motion-strip-head"><span>motion</span><em>${(DATA.gallery || []).length} signals · click to play</em></div>
        <div class="motion-row">${motion}</div>
      </div>
      <div class="pad work-scroll">
        <div class="arch-grid">${items}</div>
      </div>
    </div>`;
  }

  function initArchive(el) {
    el.addEventListener("click", (e) => {
      const m = e.target.closest(".motion-card");
      if (m) { Sound.chime("tick"); openGalleryAt(parseInt(m.dataset.gi, 10) || 0); return; }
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

  function buildCD() {
    const t0 = DATA.tracks[0];
    return `
    <div class="win-app cd-app">
      <div class="pad cd-scroll">
        <div class="cd is-stream" id="cdRoot">
          <div class="cd-stage">
            <span class="cd-halo" aria-hidden="true"></span>
            <div class="cd-disc" aria-hidden="true"><span class="cd-sheen"></span></div>
          </div>
          <div class="cd-now">
            <span class="cd-now-tag" id="cdNowTag">now playing</span>
            <span class="cd-now-title" id="cdNowTitle">${esc(t0.title)}</span>
            <span class="cd-now-sub" id="cdNowSub">${esc(t0.sub || "")}</span>
          </div>
          <div class="cd-embed" id="cdEmbed">
            <div class="cd-embed-top">
              <span class="cd-embed-tag" id="cdEmbedTag">YOUTUBE · OFFICIAL EMBED</span>
              <div class="cd-embed-switch" id="cdProvSwitch" role="tablist" aria-label="Embed source"></div>
            </div>
            <div class="cd-embed-frame"><div class="cd-embed-host" id="cdEmbedHost"></div></div>
            <div class="cd-embed-foot">
              <span class="cd-embed-note" id="cdEmbedNote">official embeds only — nothing hosted here.</span>
              <span class="cd-embed-links" id="cdEmbedLinks"></span>
            </div>
          </div>
          <div class="cd-controls" id="cdControls">
            <button type="button" class="cd-btn" id="cdPrev" aria-label="Previous track">${SVG_PREV}</button>
            <button type="button" class="cd-btn cd-play" id="cdPlay" aria-label="Play">${SVG_PLAY}${SVG_PAUSE}</button>
            <button type="button" class="cd-btn" id="cdNext" aria-label="Next track">${SVG_NEXT}</button>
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
    const t1 = el.querySelector("#cdNowTitle");
    if (t1) t1.textContent = t.title;
    const t2 = el.querySelector("#cdNowSub");
    if (t2) t2.textContent = t.sub || "";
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
    mountStream(el, false);
    updateCDUI(el);
  }

  /* ══════════════════════════════════════════════════════════════
     MOTION VIEWER — 6 signals (2 real GIF loops + 4 CRT stills)
     ══════════════════════════════════════════════════════════════ */
  const VIEWER_INTERVAL = 4400;
  const V_SVG_PREV = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M15.5 5.5v13L6.8 12z" fill="currentColor"/></svg>`;
  const V_SVG_NEXT = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8.5 5.5v13L17.2 12z" fill="currentColor"/></svg>`;
  const V_SVG_PAUSE = `<svg class="v-ic-pause" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 5.5h3.4v13H7zM13.6 5.5H17v13h-3.4z" fill="currentColor"/></svg>`;
  const V_SVG_PLAY = `<svg class="v-ic-play" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5.6v12.8L19.2 12z" fill="currentColor"/></svg>`;

  function buildViewer(id) {
    const list = DATA.gallery || [];
    const start = VIEWER_START[id] || 0;
    const slides = list.map((g, i) => `
      <div class="vsl${i === start ? " is-active" : ""}" data-i="${i}" data-kind="${esc(g.kind)}">
        <img alt="${esc(g.title)}" draggable="false"${i === start ? ` src="${esc(g.kind === "gif" ? g.src : g.src)}"` : ""}>
      </div>`).join("");
    const dots = list.map((g, i) => `<button type="button" class="v-dot${i === start ? " is-active" : ""}" data-vgo="${i}" aria-label="${esc(g.title)}"></button>`).join("");
    return `
    <div class="win-app viewer-app" data-viewer="${esc(id)}">
      <div class="viewer-wrap">
        <div class="viewer-screen" tabindex="0" role="button" aria-label="next signal">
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
          <button type="button" class="v-btn" data-vact="prev" aria-label="Previous signal">${V_SVG_PREV}</button>
          <button type="button" class="v-btn v-play" data-vact="play" aria-label="Pause">${V_SVG_PAUSE}${V_SVG_PLAY}</button>
          <button type="button" class="v-btn" data-vact="next" aria-label="Next signal">${V_SVG_NEXT}</button>
          <span class="viewer-count">${pad2(start + 1)} / ${pad2(list.length)}</span>
          <span class="viewer-name">${esc(list[start] ? list[start].title : "")}</span>
        </div>
        <div class="viewer-foot">
          <div class="viewer-dots" role="group" aria-label="Signals">${dots}</div>
          <span class="viewer-note">${esc(list[start] ? list[start].note : "")}</span>
        </div>
      </div>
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
    vs.timer = setTimeout(() => {
      if (state.apps[id] && state.apps[id].status === "open" && state.viewers[id] && state.viewers[id].playing) viewerStep(el, id, 1);
    }, VIEWER_INTERVAL);
  }

  function viewerStep(el, id, dir) {
    const list = viewerList();
    if (!list.length) return;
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
    el.querySelector(".viewer-note").textContent = g.note || "";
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

  /* ── Info ──────────────────────────────────────────────────── */
  function buildInfo() {
    const s = DATA.site, info = DATA.info;
    return `
    <div class="win-app info-app">
      <div class="pad">
        <div class="info-hero">
          <img src="assets/icons/info.png" alt="" class="info-hero-icon">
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

  /* ── Lab (CRT controls + bubbles) ──────────────────────────── */
  function buildLab() {
    const v = state.lab;
    const row = (id, name, min, max, val, unit) => `
      <label class="slider-row" for="${id}">
        <span class="s-name">${name}</span>
        <input type="range" id="${id}" min="${min}" max="${max}" value="${val}">
        <span class="s-val" id="${id}Val">${val}${unit}</span>
      </label>`;
    return `
    <div class="win-app lab-app">
      <div class="pad">
        <div class="lab-head">
          <h2>lab</h2>
          <p>applies to the whole desktop. nothing is sent anywhere.</p>
        </div>
        <div class="lab-presets" role="group" aria-label="Display preset">
          <button type="button" class="lab-preset${v.phosphor ? " is-active" : ""}" data-preset="phosphor"><i class="led-dot" aria-hidden="true"></i>Phosphor CRT</button>
          <button type="button" class="lab-preset${v.phosphor ? "" : " is-active"}" data-preset="quiet">Quiet</button>
        </div>
        <div class="lab-sliders">
          ${row("labScan", "Scanlines", 0, 100, v.scan, "%")}
          ${row("labTint", "Chrome Tint", -90, 90, v.tint, "°")}
          ${row("labBloom", "Bloom", 0, 100, v.bloom, "%")}
          ${row("labContrast", "Contrast", -30, 40, v.contrast, "")}
        </div>
        <div class="lab-actions">
          <button type="button" class="aqua-btn" id="labBubbles">Bubble Machine</button>
          <button type="button" class="aqua-btn aqua-btn-alt" id="labReset">Reset CRT</button>
        </div>
        <button type="button" class="lab-feed" id="labFeed" aria-label="Open the signal viewer">
          <span class="lab-feed-thumb"><img src="${esc((DATA.gallery && DATA.gallery[0] && DATA.gallery[0].poster) || "")}" alt="" draggable="false"><i class="lab-feed-rec" aria-hidden="true"></i></span>
          <span class="lab-feed-txt"><b>signal feed</b><em>${(DATA.gallery || []).length} gif / crt loops · press to open</em></span>
          <span class="lab-feed-go" aria-hidden="true">▶</span>
        </button>
        <div class="lab-preview">
          <div class="lab-crt">
            <div class="lab-crt-screen"><img src="assets/wallpaper-crt-phosphor.jpg" alt=""><span class="lab-crt-scan"></span></div>
            <span class="lab-crt-led"></span>
          </div>
          <span class="lab-preview-cap">preview</span>
        </div>
      </div>
    </div>`;
  }

  function applyLab(persist) {
    const v = state.lab;
    const root = document.documentElement;
    const phos = !!v.phosphor;
    root.style.setProperty("--scan-op", (Math.max(phos ? 34 : 0, v.scan) / 100 * 0.8).toFixed(3));
    root.style.setProperty("--tint", v.tint + "deg");
    root.style.setProperty("--bloom", (v.bloom / 100).toFixed(3));
    root.style.setProperty("--contrast", String(v.contrast));
    root.style.setProperty("--phosphor", phos ? "1" : "0");
    root.dataset.phosphor = phos ? "1" : "0";
    syncMenuBar();
    if (persist !== false) lsSet(LS.lab, state.lab);
  }

  function togglePhosphor(force) {
    state.lab.phosphor = typeof force === "boolean" ? (force ? 1 : 0) : (state.lab.phosphor ? 0 : 1);
    applyLab(true);
    const labEl = state.apps.lab && state.apps.lab.el;
    if (labEl && labEl._labBound) {
      $$(".lab-preset", labEl).forEach((b) => b.classList.toggle("is-active", (b.dataset.preset === "phosphor") === !!state.lab.phosphor));
    }
    toast(state.lab.phosphor ? "Phosphor CRT · ON" : "Quiet mode · ON");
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
      $$(".lab-preset", el).forEach((b) => b.classList.toggle("is-active", (b.dataset.preset === "phosphor") === !!state.lab.phosphor));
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
        togglePhosphor(b.dataset.preset === "phosphor");
        Sound.chime("tick");
      });
    });
    el.querySelector("#labBubbles").addEventListener("click", () => { spawnBubbles(26); Sound.chime("pop"); });
    el.querySelector("#labFeed").addEventListener("click", () => { Sound.chime("open"); openGalleryAt(0); });
    el.querySelector("#labReset").addEventListener("click", () => {
      state.lab = { scan: 0, tint: 0, bloom: 0, contrast: 0, phosphor: 1 };
      applyLab(true);
      el.querySelector("#labScan").value = 0;
      el.querySelector("#labTint").value = 0;
      el.querySelector("#labBloom").value = 0;
      el.querySelector("#labContrast").value = 0;
      $$(".lab-preset", el).forEach((b) => b.classList.toggle("is-active", b.dataset.preset === "phosphor"));
      updateLabLabels(el);
      toast("CRT reset");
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
    state.lab = { scan: 0, tint: 0, bloom: 0, contrast: 0, phosphor: 1 };
    applyLab(true);
    const labEl = state.apps.lab && state.apps.lab.el;
    if (labEl && labEl._labBound) {
      ["labScan", "labTint", "labBloom", "labContrast"].forEach((id) => { const n = labEl.querySelector("#" + id); if (n) n.value = 0; });
      $$(".lab-preset", labEl).forEach((b) => b.classList.toggle("is-active", b.dataset.preset === "phosphor"));
      updateLabLabels(labEl);
    }
    closeAllApps();
    layoutIcons();
    Sound.chime("close");
    toast("layout reset");
    if (!isMobile()) setTimeout(() => openApp("about"), 180);
  }

  /* ══════════════════════════════════════════════════════════════
     AFTER-BUILD / AFTER-OPEN HOOKS
     ══════════════════════════════════════════════════════════════ */
  const AFTER_BUILD = {
    work: initWork,
    archive: initArchive,
    cd: initCD,
    info: initInfo,
    contact: initContact,
    lab: initLab,
    gallery: initViewer,
    orb: initViewer,
    crt01: initViewer,
    sky: initViewer,
    call: initViewer,
    unknown: initViewer
  };
  const AFTER_OPEN = {
    work: (el) => { if (el._applyWorkView) { /* keep view */ } },
    cd: (el) => { if (!el.querySelector("#cdEmbedHost").firstChild) mountStream(el, false); updateCDUI(el); },
    lab: (el) => initLab(el),
    gallery: viewerResume,
    orb: viewerResume,
    crt01: viewerResume,
    sky: viewerResume,
    call: viewerResume,
    unknown: viewerResume
  };

  /* ══════════════════════════════════════════════════════════════
     GLOBAL EVENTS + BOOT
     ══════════════════════════════════════════════════════════════ */
  function bindGlobals() {
    /* click empty desktop → deselect */
    $("#desktop").addEventListener("pointerdown", (e) => {
      if (e.target === $("#desktop") || e.target.classList.contains("bubble")) {
        selectIcon(null);
        setMenu(null);
      }
    });

    /* sound toggle */
    $("#soundToggle").addEventListener("click", () => toggleSound());

    /* lightbox Escape + keyboard shortcuts */
    document.addEventListener("keydown", (e) => {
      const lb = $("#lightbox");
      if (e.key === "Escape") {
        if (!lb.hidden) { closeLightbox(); return; }
        if (openMenu) { setMenu(null); return; }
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

  function init() {
    applyLab(false);
    initMenus();
    buildDesktop();
    buildDock();
    layoutIcons();          /* again now that the dock has its height */
    initLightbox();
    bindGlobals();
    tickClock();
    setInterval(tickClock, 1000);

    /* reset sound button to off (default) */
    const sb = $("#soundToggle");
    sb.classList.remove("is-on");
    sb.setAttribute("aria-pressed", "false");
    sb.title = "Sound off";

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
