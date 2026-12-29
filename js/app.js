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
    lab: "eunbino.archive.lab.v1",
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
    lab: Object.assign({ scan: 0, tint: 0, bloom: 0, contrast: 0 }, lsGet(LS.lab, {}) || {}),
    soundOn: false,
    dolphinIdx: -1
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
      { label: "Close Window", action: "close", key: "⌘W" },
      { label: "Minimize Window", action: "minimize", key: "⌘M" }
    ]},
    { id: "view", label: "View", items: [
      { label: "Work: Toggle Grid / List", action: "toggleView" },
      { label: "Zoom Focused Window", action: "zoom" },
      { label: "Toggle Sound", action: "sound" },
      { sep: true },
      { label: "Reset Layout", action: "reset" }
    ]},
    { id: "archive", label: "Archive", items: [
      { label: "Work Folder", app: "work" },
      { label: "Archive Folder", app: "archive" },
      { label: "CD 01 Player", app: "cd" },
      { sep: true },
      { label: "Info", app: "info" },
      { label: "Contact", app: "contact" },
      { label: "Lab", app: "lab" }
    ]}
  ];

  let openMenu = null;

  function initMenus() {
    const wrap = $("#mbMenus");
    wrap.innerHTML = MENUS.map((m) => `
      <div class="mb-item has-drop" data-menu="${m.id}">
        <button type="button" class="mb-btn" aria-haspopup="true" aria-expanded="false">${esc(m.label)}</button>
        <div class="mb-drop" role="menu">
          ${m.items.map((it) => it.sep
            ? `<div class="mb-sep" role="separator"></div>`
            : `<button type="button" class="mb-action" role="menuitem"${it.app ? ` data-app="${it.app}"` : ""}${it.action ? ` data-action="${it.action}"` : ""}>
                 <span>${esc(it.label)}</span>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ""}
               </button>`).join("")}
        </div>
      </div>`).join("");

    /* the direct “Reset Layout” item listed in the menu bar */
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "mb-btn mb-plain";
    reset.id = "resetLayoutBtn";
    reset.textContent = "Reset Layout";
    wrap.parentNode.insertBefore(reset, wrap.nextSibling);
    reset.addEventListener("click", () => { setMenu(null); resetLayout(); });

    /* dropdown behaviour */
    $$(".has-drop", $("#menubar")).forEach((item) => {
      const btn = item.querySelector(":scope > .mb-btn");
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

    $("#mbMark").addEventListener("click", () => { setMenu(null); openApp("about"); });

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
  }

  function setMenu(item) {
    $$(".has-drop.is-open").forEach((x) => {
      if (x !== item) {
        x.classList.remove("is-open");
        const b = x.querySelector(":scope > .mb-btn");
        if (b) b.setAttribute("aria-expanded", "false");
      }
    });
    if (item) {
      item.classList.add("is-open");
      const b = item.querySelector(":scope > .mb-btn");
      if (b) b.setAttribute("aria-expanded", "true");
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
  function tickClock() {
    const now = new Date();
    $("#clockBtn").textContent = now.toLocaleTimeString("en-US", { timeZone: "Asia/Seoul", hour: "numeric", minute: "2-digit" });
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
    toast(state.soundOn ? "UI sound on — open a window to hear it" : "UI sound off");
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
      btn.className = "desk-icon" + (icon.app === "dolphin" ? " is-dolphin" : "");
      btn.dataset.id = icon.id;
      btn.dataset.app = icon.app;
      const stored = state.positions[icon.id] || { x: icon.x, y: icon.y };
      btn.style.left = (stored.x * 100).toFixed(3) + "%";
      btn.style.top = (stored.y * 100).toFixed(3) + "%";
      btn.setAttribute("aria-label", icon.label + (icon.app === "dolphin" ? " — say hi" : " — open " + icon.label));
      btn.innerHTML =
        `<span class="desk-icon-img"><img src="${esc(icon.icon)}" alt="" draggable="false"></span>` +
        `<span class="desk-icon-label">${esc(icon.label)}</span>`;
      desk.appendChild(btn);
      attachIconEvents(btn, icon);
    });
    layoutIcons();
  }

  function layoutIcons() {
    const desk = $("#desktop");
    const W = desk.clientWidth, H = desk.clientHeight;
    $$(".desk-icon", desk).forEach((btn) => {
      const icon = DATA.desk.icons.find((i) => i.id === btn.dataset.id);
      if (!icon) return;
      if (isMobile()) { btn.style.left = ""; btn.style.top = ""; return; }
      const pos = state.positions[icon.id] || { x: icon.x, y: icon.y };
      const w = btn.offsetWidth, h = btn.offsetHeight;
      const cx = clamp(pos.x * W, w / 2 + 4, W - w / 2 - 4);
      const cy = clamp(pos.y * H, h / 2 + 4, H - h / 2 - 4);
      btn.style.left = (cx / W * 100).toFixed(3) + "%";
      btn.style.top = (cy / H * 100).toFixed(3) + "%";
    });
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
    if (icon.app === "dolphin") { dolphinHop(); return; }
    openApp(icon.app);
  }

  function attachIconEvents(btn, icon) {
    let drag = null;

    btn.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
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
        if (icon.app === "dolphin") { dolphinHop(); return; }
        const touchLike = pType !== "mouse" || coarse();
        if (touchLike) activateIcon(icon);
      }
    };
    btn.addEventListener("pointerup", endDrag);
    btn.addEventListener("pointercancel", () => {
      drag = null;
      btn.classList.remove("is-dragging", "is-pressing");
    });

    btn.addEventListener("dblclick", (e) => {
      e.preventDefault();
      if (icon.app === "dolphin") { dolphinHop(); return; }
      activateIcon(icon);
    });

    btn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectIcon(btn);
        if (icon.app === "dolphin") dolphinHop(); else activateIcon(icon);
      }
    });
  }

  /* ── Dolphin easter egg ────────────────────────────────────── */
  let bubbleTimer = null;
  function dolphinHop() {
    const btn = $('.desk-icon[data-app="dolphin"]');
    if (!btn) return;
    btn.classList.remove("is-hopping");
    void btn.offsetWidth;
    btn.classList.add("is-hopping");
    setTimeout(() => btn.classList.remove("is-hopping"), 950);

    const quotes = DATA.dolphinQuotes || ["hello!"];
    /* rotating index, steps of 3 so it is not purely sequential */
    state.dolphinTick = (state.dolphinTick || 0) + 1;
    const q = quotes[(state.dolphinTick * 3 - 1) % quotes.length];
    showDolphinBubble(q);
    Sound.chime("bubble");
    spawnBubbles(3, btn);
  }

  function showDolphinBubble(text) {
    const btn = $('.desk-icon[data-app="dolphin"]');
    const b = $("#dolphinBubble");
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
    about:   { title: "About",   width: 448, height: 308, anchor: "br",     build: buildAbout },
    work:    { title: "Work",    width: 792, height: 548, anchor: "center", build: buildWork },
    archive: { title: "Archive", width: 792, height: 576, anchor: "center", build: buildArchive },
    cd:      { title: "CD 01",   width: 452, height: 592, anchor: "center", build: buildCD },
    info:    { title: "Info",    width: 480, height: 566, anchor: "center", build: buildInfo },
    contact: { title: "Contact", width: 436, height: 372, anchor: "center", build: buildContact },
    lab:     { title: "Lab",     width: 496, height: 498, anchor: "center", build: buildLab }
  };

  const DOCK_APPS = [
    { id: "about",   label: "About",   icon: "assets/icons/doc.svg" },
    { id: "work",    label: "Work",    icon: "assets/icons/folder.png" },
    { id: "archive", label: "Archive", icon: "assets/icons/folder-archive.png" },
    { id: "cd",      label: "CD 01",   icon: "assets/icons/cd.png" },
    { id: "info",    label: "Info",    icon: "assets/icons/hdd.png" },
    { id: "contact", label: "Contact", icon: "assets/icons/at.png" },
    { id: "lab",     label: "Lab",     icon: "assets/icons/crt.png" }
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
      <div class="win-body">${def.build()}</div>`;
    $("#windowsLayer").appendChild(el);
    attachWindowEvents(el, id);
    const after = AFTER_BUILD[id];
    if (after) after(el);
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
    syncDockStates();
  }

  function openApp(id) {
    if (id === "dolphin") { dolphinHop(); return; }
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
    if (after) after(el);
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
    if (id === "cd") stopCDLoop();
    if (id === "cd" && Sound.state().playing) Sound.pause();
    Sound.chime("close");
    if (state.focused === id) {
      state.focused = null;
      const nextApp = Object.values(state.apps)
        .filter((a) => a.status === "open")
        .sort((a, b) => (parseInt(b.el.style.zIndex, 10) || 0) - (parseInt(a.el.style.zIndex, 10) || 0))[0];
      if (nextApp) focusWindow(nextApp.el);
    }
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
    if (id === "cd") stopCDLoop();
    Sound.chime("min");
    if (state.focused === id) {
      state.focused = null;
      const nextApp = Object.values(state.apps)
        .filter((a) => a.status === "open")
        .sort((a, b) => (parseInt(b.el.style.zIndex, 10) || 0) - (parseInt(a.el.style.zIndex, 10) || 0))[0];
      if (nextApp) focusWindow(nextApp.el);
    }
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
    if (after) after(app.el);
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
    if (Sound.state().playing) Sound.pause();
    stopCDLoop();
    state.focused = null;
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
        <div class="about-title"><strong>${esc(s.handle)}</strong> — ${esc(s.title.replace(s.handle + " — ", ""))}</div>
        <p class="about-role">${esc(s.role)}</p>
        <p class="about-line">${esc(s.location)} · ${esc(s.years)}</p>
        <p class="about-topics">${esc(s.topics)}</p>
        <p class="about-ko">${esc(s.taglineKo)}</p>
        <p class="about-contact">Contact: <a href="${esc(s.github)}" target="_blank" rel="noopener">${esc(s.github.replace(/^https?:\/\//, ""))}</a></p>
        <p class="about-quote">“${esc(s.quote)}”</p>
        <div class="about-foot">
          <img src="assets/icons/crt.png" alt="" class="about-foot-ico">
          <span>${esc(s.aboutTip)}</span>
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
    toast("Work view · " + (state.workView === "grid" ? "Grid" : "List"));
  }

  /* ── Archive ───────────────────────────────────────────────── */
  function buildArchive() {
    const items = DATA.archive.map((a, i) => `
      <button type="button" class="arch-card" data-arch="${i}">
        <div class="arch-thumb${/wallpaper/.test(a.image || "") ? " is-cover" : ""}"><img src="${esc(a.image)}" alt="" loading="lazy" draggable="false"></div>
        <div class="arch-meta"><span class="arch-kind">${esc(a.kind)}</span><span>${esc(a.year || "")}</span></div>
        <h3>${esc(a.title)}</h3>
        <p>${esc(a.blurb)}</p>
      </button>`).join("");
    return `
    <div class="win-app archive-app">
      <div class="app-toolbar">
        <span class="toolbar-title">Curated visual notes &amp; small experiments</span>
        <span class="toolbar-meta">${DATA.archive.length} items</span>
      </div>
      <div class="pad work-scroll">
        <div class="arch-grid">${items}</div>
      </div>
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
    media.classList.toggle("is-wide", /wallpaper/.test(a.image || ""));
    $("#lightboxMeta").textContent = `${a.kind} · ${a.year || ""}`;
    $("#lightboxTitle").textContent = a.title;
    $("#lightboxText").textContent = a.blurb;
    const btn = $("#lightboxAction");
    if (a.action) {
      btn.hidden = false;
      btn.textContent = a.cta || "Open";
      btn.onclick = () => {
        closeLightbox();
        if (a.action === "dolphin") dolphinHop(); else openApp(a.action);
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

  /* ── CD 01 player ──────────────────────────────────────────── */
  const SVG_PREV = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 6h2.2v12H7zM19 6.6v10.8L9.2 12z" fill="currentColor"/></svg>`;
  const SVG_NEXT = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M14.8 6H17v12h-2.2zM5 6.6L14.8 12 5 17.4z" fill="currentColor"/></svg>`;
  const SVG_PLAY = `<svg class="ic-play" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.6v12.8L19.2 12z" fill="currentColor"/></svg>`;
  const SVG_PAUSE = `<svg class="ic-pause" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 5.5h3.4v13H7zM13.6 5.5H17v13h-3.4z" fill="currentColor"/></svg>`;
  const SVG_VOL = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4.5 9.3h3.3L13 5.7v12.6l-5.2-3.6H4.5z" fill="currentColor"/><path d="M15.8 9.3a3.8 3.8 0 0 1 0 5.4M18.2 7a7 7 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

  function buildCD() {
    const t0 = DATA.tracks[0];
    return `
    <div class="win-app cd-app">
      <div class="pad cd-scroll">
        <div class="cd">
          <div class="cd-stage">
            <span class="cd-halo" aria-hidden="true"></span>
            <div class="cd-disc" aria-hidden="true"><span class="cd-sheen"></span></div>
          </div>
          <canvas class="cd-viz" id="cdViz" width="680" height="72" aria-hidden="true"></canvas>
          <div class="cd-now">
            <span class="cd-now-tag">NOW PLAYING</span>
            <span class="cd-now-title" id="cdNowTitle">${esc(t0.title)}</span>
            <span class="cd-now-sub" id="cdNowSub">${t0.bpm} BPM · ${esc(t0.key)} · ${esc(t0.mood)}</span>
          </div>
          <div class="cd-prog"><div class="cd-prog-fill" id="cdProgFill"></div></div>
          <div class="cd-time"><span id="cdElapsed">0:00</span><span id="cdLoop">loop ${fmtTime(Sound.trackDuration(t0.id))}</span></div>
          <div class="cd-controls">
            <button type="button" class="cd-btn" id="cdPrev" aria-label="Previous track">${SVG_PREV}</button>
            <button type="button" class="cd-btn cd-play" id="cdPlay" aria-label="Play">${SVG_PLAY}${SVG_PAUSE}</button>
            <button type="button" class="cd-btn" id="cdNext" aria-label="Next track">${SVG_NEXT}</button>
            <label class="cd-vol" aria-label="Volume">${SVG_VOL}<input type="range" id="cdVol" min="0" max="100" value="70" aria-label="Volume"></label>
          </div>
          <ol class="cd-tracks" id="cdTracks">
            ${DATA.tracks.map((t, i) => `
              <li><button type="button" class="cd-track${i === 0 ? " is-active" : ""}" data-track="${i}">
                <span class="cd-num">${pad2(i + 1)}</span>
                <span class="cd-name">${esc(t.title)}</span>
                <span class="cd-meta">${t.bpm} BPM</span>
              </button></li>`).join("")}
          </ol>
          <p class="cd-note">Synthesized live in your browser with Web Audio — no MP3s.</p>
        </div>
      </div>
    </div>`;
  }

  let cdRaf = null;
  let cdLastElapsed = 0;
  let cdBars = [];

  function updateCDUI(el) {
    if (!el) el = state.apps.cd && state.apps.cd.el;
    if (!el) return;
    const st = Sound.state();
    const t = DATA.tracks[st.index] || DATA.tracks[0];
    const cd = el.querySelector(".cd");
    if (cd) cd.classList.toggle("is-playing", st.playing);
    const playBtn = el.querySelector("#cdPlay");
    if (playBtn) playBtn.setAttribute("aria-label", st.playing ? "Pause" : "Play");
    const t1 = el.querySelector("#cdNowTitle");
    if (t1) t1.textContent = t.title;
    const t2 = el.querySelector("#cdNowSub");
    if (t2) t2.textContent = `${t.bpm} BPM · ${t.key} · ${t.mood}`;
    el.querySelectorAll(".cd-track").forEach((b, i) => b.classList.toggle("is-active", i === st.index));
    const loop = el.querySelector("#cdLoop");
    if (loop) loop.textContent = "loop " + fmtTime(Sound.trackDuration(t.id));
  }

  function startCDLoop(el) {
    stopCDLoop();
    const canvas = el.querySelector("#cdViz");
    if (!canvas) return;
    const g = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    const N = 36;

    const draw = () => {
      const app = state.apps.cd;
      if (!app || app.status === "closed" || app.el.style.display === "none") { cdRaf = null; return; }
      const st = Sound.state();
      const prog = Sound.getProgress();
      if (st.playing) cdLastElapsed = prog.elapsed;
      const pct = prog.duration ? (Math.min(prog.elapsed, prog.duration) / prog.duration) * 100 : 0;
      const fill = el.querySelector("#cdProgFill");
      if (fill) fill.style.width = (st.playing ? pct : (prog.elapsed / prog.duration) * 100 || 0).toFixed(1) + "%";
      const tEl = el.querySelector("#cdElapsed");
      if (tEl) tEl.textContent = fmtTime(st.playing ? prog.elapsed : cdLastElapsed);

      /* visualizer bars */
      const bars = st.playing ? (Sound.getBars(N) || []) : [];
      if (cdBars.length !== N) cdBars = new Array(N).fill(0);
      g.clearRect(0, 0, W, H);
      const gap = W / N;
      const bw = gap * 0.52;
      for (let i = 0; i < N; i++) {
        const target = bars[i] || 0;
        cdBars[i] += (target - cdBars[i]) * (target > cdBars[i] ? 0.45 : 0.12);
        const bh = Math.max(6, cdBars[i] * H * 0.94);
        const x = i * gap + (gap - bw) / 2;
        const grd = g.createLinearGradient(0, H - bh, 0, H);
        grd.addColorStop(0, "#f4f8fc");
        grd.addColorStop(0.45, "#9fc1ec");
        grd.addColorStop(1, "#4d80d4");
        g.fillStyle = grd;
        const r = bw / 2;
        const yy = H - bh;
        g.beginPath();
        g.moveTo(x, H); g.lineTo(x, yy + r); g.arc(x + r, yy + r, r, Math.PI, 0); g.lineTo(x + bw, H); g.closePath();
        g.fill();
      }
      cdRaf = requestAnimationFrame(draw);
    };
    cdRaf = requestAnimationFrame(draw);
  }

  function stopCDLoop() {
    if (cdRaf) { cancelAnimationFrame(cdRaf); cdRaf = null; }
  }

  function initCD(el) {
    if (!el._cdBound) {
      el._cdBound = true;
      el.querySelector("#cdPlay").addEventListener("click", () => Sound.toggle());
      el.querySelector("#cdPrev").addEventListener("click", () => {
        if (Sound.state().playing) Sound.prev(); else { Sound.prev(); Sound.play(); }
      });
      el.querySelector("#cdNext").addEventListener("click", () => {
        if (Sound.state().playing) Sound.next(); else { Sound.next(); Sound.play(); }
      });
      el.querySelector("#cdVol").addEventListener("input", (e) => Sound.setVolume(e.target.value / 100));
      el.querySelectorAll(".cd-track").forEach((b) => {
        b.addEventListener("click", () => {
          const i = parseInt(b.dataset.track, 10);
          const st = Sound.state();
          if (st.playing && st.index === i) Sound.pause();
          else if (st.playing) Sound.selectTrack(i);
          else { Sound.selectTrack(i); Sound.play(); }
        });
      });
      el.querySelector("#cdViz").addEventListener("click", () => Sound.toggle());
    }
    updateCDUI(el);
    startCDLoop(el);
  }

  /* ── Info ──────────────────────────────────────────────────── */
  function buildInfo() {
    const s = DATA.site, info = DATA.info;
    return `
    <div class="win-app info-app">
      <div class="pad">
        <div class="info-hero">
          <img src="assets/icons/hdd.png" alt="" class="info-hero-icon">
          <div>
            <h2>${esc(info.name)} <span>${esc(s.version)}</span></h2>
            <p>“${esc(s.edition)}” · ${esc(s.domain)}</p>
          </div>
        </div>
        <dl class="spec-list">
          ${info.specs.map(([k, v]) => `<div class="spec-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}
        </dl>
        <div class="info-actions">
          <button type="button" class="aqua-btn" id="infoResetBtn">Reset Icon Layout</button>
          <a class="aqua-btn aqua-btn-alt" href="${esc(s.github)}" target="_blank" rel="noopener">GitHub ↗</a>
        </div>
        <div class="info-log">
          <h4>Update Log</h4>
          <ul>
            ${info.changelog.map(([v, d, t]) => `<li><span class="log-v">${esc(v)}</span><span class="log-d">${esc(d)}</span><span class="log-t">${esc(t)}</span></li>`).join("")}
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
          btn.textContent = "Copied ✓";
          btn.classList.add("is-copied");
          toast("Copied to clipboard — " + btn.dataset.copy);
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
          <h2>CRT Lab</h2>
          <p>Live experiments applied to the whole desktop. Nothing leaves this page.</p>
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
        <div class="lab-preview">
          <div class="lab-crt">
            <div class="lab-crt-screen"><img src="assets/wallpaper.jpg" alt=""><span class="lab-crt-scan"></span></div>
            <span class="lab-crt-led"></span>
          </div>
          <span class="lab-preview-cap">live preview · drag the sliders</span>
        </div>
      </div>
    </div>`;
  }

  function applyLab(persist) {
    const v = state.lab;
    const root = document.documentElement;
    root.style.setProperty("--scan-op", (v.scan / 100 * 0.8).toFixed(3));
    root.style.setProperty("--tint", v.tint + "deg");
    root.style.setProperty("--bloom", (v.bloom / 100).toFixed(3));
    root.style.setProperty("--contrast", String(v.contrast));
    if (persist !== false) lsSet(LS.lab, state.lab);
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

    el.querySelector("#labBubbles").addEventListener("click", () => { spawnBubbles(26); Sound.chime("pop"); });
    el.querySelector("#labReset").addEventListener("click", () => {
      state.lab = { scan: 0, tint: 0, bloom: 0, contrast: 0 };
      applyLab(true);
      el.querySelector("#labScan").value = 0;
      el.querySelector("#labTint").value = 0;
      el.querySelector("#labBloom").value = 0;
      el.querySelector("#labContrast").value = 0;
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
    state.lab = { scan: 0, tint: 0, bloom: 0, contrast: 0 };
    applyLab(true);
    const labEl = state.apps.lab && state.apps.lab.el;
    if (labEl && labEl._labBound) {
      ["labScan", "labTint", "labBloom", "labContrast"].forEach((id) => { const n = labEl.querySelector("#" + id); if (n) n.value = 0; });
      updateLabLabels(labEl);
    }
    closeAllApps();
    layoutIcons();
    Sound.chime("close");
    toast("Layout reset — all icons back to their places");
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
    lab: initLab
  };
  const AFTER_OPEN = {
    work: (el) => { if (el._applyWorkView) { /* keep view */ } },
    cd: (el) => { updateCDUI(el); startCDLoop(el); },
    lab: (el) => initLab(el)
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
      if (e.metaKey || e.ctrlKey) {
        const k = e.key.toLowerCase();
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
        const b = $("#dolphinBubble");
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
    initLightbox();
    bindGlobals();
    tickClock();
    setInterval(tickClock, 1000);

    /* audio → UI sync */
    Sound.onChange = function () {
      updateCDUI();
    };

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
