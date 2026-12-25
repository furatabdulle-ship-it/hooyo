// One line per station, from its date on the axis to its title in the index.
// Everything is visible at once; a click opens the station in a panel.
(() => {
  const root = document.querySelector("[data-timeline]");
  if (!root) return;

  const stage = root.querySelector(".tl-stage");
  const canvas = root.querySelector(".tl-canvas");
  const index = root.querySelector(".tl-index");
  const intro = root.querySelector(".tl-intro");
  const context = root.querySelector(".tl-context");
  const audience = root.querySelector(".tl-audience");
  const panel = root.querySelector("[data-panel]");
  const entriesBox = root.querySelector(".tl-entries");
  const entries = [...root.querySelectorAll(".tl-entry")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 820px)");
  const colours = { g: "#ff8296", b: "#cfa6ee", f: "#ffa765" };

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  // In index order: grouped by strand, newest first, so lines hardly cross.
  const stations = [...index.querySelectorAll("a")].map(link => {
    const entry = document.getElementById(link.hash.slice(1));
    return { link, id: entry.id, strand: entry.dataset.strand, time: Number(entry.dataset.time), startX: 0, startY: 0, endY: 0 };
  });
  const count = stations.length;

  /* ---------- Drawing ---------- */

  const FIRST = 2005;
  const LAST = 2027;
  let width = 0, height = 0, left = 0, axisEnd = 0, right = 0, axisY = 0, trunkY = 0, spacing = 0, fanFrom = 0;
  let seats = [];
  let near = -1, open = -1;
  let began = 0, frame = 0;
  // The axis runs backwards: the present is on the left, the past on the right.
  const timeX = t => mix(left, axisEnd, (LAST - t) / (LAST - FIRST));

  function measure() {
    const base = stage.getBoundingClientRect();
    const box = el => {
      const r = el.getBoundingClientRect();
      return { left: r.left - base.left, top: r.top - base.top, bottom: r.bottom - base.top, right: r.right - base.left };
    };
    width = base.width;
    height = base.height;
    const compact = narrow.matches;
    const list = box(index);
    left = compact ? 16 : box(intro).left + 4;
    right = list.left - 2;
    axisEnd = mix(left, right, compact ? .74 : .78);
    axisY = compact ? list.bottom + 8 : height - 62;
    for (const s of stations) {
      const r = box(s.link);
      s.endY = (r.top + r.bottom) / 2;
    }

    seats = [];
    let seatsTop = axisY - 20;
    if (audience.offsetParent !== null) {
      const caption = box(audience);
      const pitch = clamp((axisEnd - left) * .5 / 60, 5, 8);
      seatsTop = caption.top - 14 - 20 * pitch;
      for (let n = 0; n < 1200; n++) {
        seats.push({
          x: left + (n % 60) * pitch,
          y: seatsTop + Math.floor(n / 60) * pitch,
          size: pitch * .3,
          delay: (n * 7919 % 997) / 997,
          strand: "ffbfgf"[Math.floor((n * 7919 % 997) / 167)]
        });
      }
    }
    // The first line starts in the gap between the introduction and the seats.
    trunkY = compact ? (list.top + list.bottom) / 2 : (box(intro).bottom + seatsTop) / 2;
    spacing = compact ? 4 : clamp(height / 58, 8, 16);
    fanFrom = timeX(2016);
    if (seats.length) {
      // Between the introduction and the seats the lines stay close together.
      const text = box(intro.querySelector("p"));
      spacing = clamp((seatsTop - text.bottom - 24) / count, 3, spacing);
      fanFrom = Math.max(fanFrom, Math.max(text.right, seats[59].x) - 40);
    }
  }

  function drawLine(ctx, points) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let k = 2; k < points.length - 2; k += 2) {
      ctx.quadraticCurveTo(points[k], points[k + 1],
        (points[k] + points[k + 2]) / 2, (points[k + 1] + points[k + 3]) / 2);
    }
    ctx.lineTo(points[points.length - 2], points[points.length - 1]);
    ctx.stroke();
  }

  function draw(now) {
    frame = 0;
    const still = reduced.matches;
    const compact = narrow.matches;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const progress = still ? 1 : clamp((now - began) / 2600, 0, 1);
    const front = mix(left, right, 1 - Math.pow(1 - progress, 2));
    const clock = still ? 0 : now / 1000;
    const focus = near >= 0 ? near : open;

    // Seats in the audience light up once the lines have arrived.
    for (const seat of seats) {
      const lit = still ? 1 : ease((now - began - 1300 - seat.delay * 1900) / 500);
      ctx.globalAlpha = mix(.16, still ? .9 : .78 + .17 * Math.sin(clock * 1.4 + seat.delay * 40), lit);
      ctx.fillStyle = colours[seat.strand];
      ctx.beginPath();
      ctx.arc(seat.x, seat.y, seat.size, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = "600 12px system-ui, -apple-system, 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    for (let year = FIRST; year <= LAST - 1; year++) {
      const labelled = compact ? year === 2005 || year === 2025 : year % 5 === 0;
      const x = timeX(year);
      ctx.fillStyle = "#8f789b";
      ctx.fillRect(x, axisY, 1, labelled ? 8 : 4);
      if (labelled) {
        ctx.fillStyle = "#cbbad0";
        ctx.fillText(String(year), x, axisY + 22);
      }
    }

    const join = (right - left) * .1;
    const present = new Float32Array(count);
    const rowAt = x => {
      let total = 0;
      for (let i = 0; i < count; i++) total += present[i] = ease((x - timeX(stations[i].time)) / join);
      const fan = ease((x - fanFrom) / (right - fanFrom));
      const calm = 1 - ease((x - axisEnd) / (right - axisEnd));
      let sum = 0;
      return stations.map((s, i) => {
        const offset = sum + present[i] / 2 - total / 2;
        sum += present[i];
        const wave = Math.sin(x / width * 9 + clock * .5) * spacing * .9
          + Math.sin(x / width * 15 + i * .55 + clock * .8) * spacing * .3;
        return mix(trunkY + offset * spacing, s.endY, fan) + wave * calm;
      });
    };

    const paths = stations.map(() => []);
    const step = compact ? 3 : 8;
    stations.forEach((s, i) => {
      s.startX = timeX(s.time);
      s.startY = rowAt(s.startX)[i];
      if (s.startX <= front) paths[i].push(s.startX, s.startY);
    });
    for (let x = left; ; x = Math.min(x + step, front)) {
      const row = rowAt(x);
      for (let i = 0; i < count; i++) if (x > stations[i].startX) paths[i].push(x, row[i]);
      if (x >= front) break;
    }

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const paint = (i, glow) => {
      if (paths[i].length < 4) return;
      const strong = i === focus;
      const faded = focus >= 0 && !strong;
      ctx.strokeStyle = colours[stations[i].strand];
      ctx.lineWidth = glow ? (compact ? 5 : 14) : strong ? 4 : compact ? 1.3 : 2.2;
      ctx.globalAlpha = glow ? (strong ? .3 : faded ? .04 : .13) : faded ? .28 : .95;
      drawLine(ctx, paths[i]);
    };
    for (let i = 0; i < count; i++) paint(i, true);
    for (let i = 0; i < count; i++) if (i !== focus) paint(i, false);
    if (focus >= 0) paint(focus, false);

    stations.forEach((s, i) => {
      if (s.startX > front) return;
      ctx.globalAlpha = focus >= 0 && i !== focus ? .4 : 1;
      ctx.fillStyle = colours[s.strand];
      ctx.strokeStyle = "#261b31";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(s.startX, s.startY, i === focus ? 8 : compact ? 3 : 5, 0, 7);
      ctx.fill();
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    if (!still && !document.hidden) request();
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  /* ---------- Pointing ---------- */

  function setNear(i) {
    if (i === near) return;
    near = i;
    stations.forEach((s, k) => s.link.classList.toggle("is-near", k === i));
    canvas.classList.toggle("is-near", i >= 0);
    request();
  }
  function nearest(event) {
    const box = canvas.getBoundingClientRect();
    let best = -1, limit = 40;
    stations.forEach((s, i) => {
      const distance = Math.hypot(s.startX - event.clientX + box.left, s.startY - event.clientY + box.top);
      if (distance < limit) { best = i; limit = distance; }
    });
    return best;
  }
  canvas.addEventListener("pointermove", event => {
    if (event.pointerType !== "touch") setNear(nearest(event));
  });
  canvas.addEventListener("pointerleave", () => setNear(-1));
  canvas.addEventListener("click", event => {
    const i = nearest(event);
    if (i >= 0) show(stations[i].id);
  });
  stations.forEach((s, i) => {
    s.link.addEventListener("pointerenter", event => { if (event.pointerType !== "touch") setNear(i); });
    s.link.addEventListener("pointerleave", () => setNear(-1));
    s.link.addEventListener("focus", () => { if (s.link.matches(":focus-visible")) setNear(i); });
    s.link.addEventListener("blur", () => setNear(-1));
  });

  /* ---------- Panel ---------- */

  const bar = panel.querySelector(".tl-panel-bar");
  const previous = panel.querySelector("[data-prev]");
  const next = panel.querySelector("[data-next]");
  const outside = [document.querySelector(".site-header"), stage, document.querySelector(".site-footer")];
  let current = -1;
  let returnTo = null;

  function show(id, { updateUrl = true } = {}) {
    const position = entries.findIndex(entry => entry.id === id);
    if (position < 0) return;
    if (current < 0) returnTo = root.querySelector(`.tl-stage a[href="#${id}"]`);
    current = position;
    entries.forEach((entry, i) => entry.classList.toggle("is-open", i === position));
    previous.disabled = position === 0;
    next.disabled = position === entries.length - 1;
    open = stations.findIndex(s => s.id === id);
    stations.forEach((s, i) => {
      if (i === open) s.link.setAttribute("aria-current", "true");
      else s.link.removeAttribute("aria-current");
    });
    panel.hidden = false;
    coverPage();
    entriesBox.scrollTop = 0;
    if (updateUrl) history.replaceState(null, "", `#${id}`);
    entries[position].querySelector("h2").focus({ preventScroll: true });
    request();
  }

  function hide() {
    if (current < 0) return;
    const back = root.querySelector(`.tl-stage a[href="#${entries[current].id}"]`) || returnTo;
    current = open = -1;
    panel.hidden = true;
    stations.forEach(s => s.link.removeAttribute("aria-current"));
    coverPage();
    history.replaceState(null, "", location.pathname + location.search);
    back?.focus({ preventScroll: true });
    request();
  }

  // On small screens the panel covers everything, so the page behind it rests.
  function coverPage() {
    const covered = current >= 0 && narrow.matches;
    outside.forEach(el => { el.inert = covered; });
    document.documentElement.style.overflow = covered ? "hidden" : "";
  }

  previous.addEventListener("click", () => show(entries[current - 1].id));
  next.addEventListener("click", () => show(entries[current + 1].id));
  panel.querySelector("[data-close]").addEventListener("click", hide);
  document.addEventListener("keydown", event => {
    if (current < 0) return;
    if (event.key === "Escape") hide();
    else if (event.key === "ArrowLeft" && current > 0) show(entries[current - 1].id);
    else if (event.key === "ArrowRight" && current < entries.length - 1) show(entries[current + 1].id);
  });
  stage.addEventListener("click", event => {
    const link = event.target.closest("a[href^='#']");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    show(link.hash.slice(1));
  });
  addEventListener("hashchange", () => show(location.hash.slice(1), { updateUrl: false }));

  root.classList.add("is-ready");
  bar.hidden = false;
  panel.hidden = true;
  measure();
  new ResizeObserver(() => { measure(); request(); }).observe(stage);
  narrow.addEventListener("change", () => { coverPage(); measure(); request(); });
  reduced.addEventListener("change", request);
  document.addEventListener("visibilitychange", request);
  began = performance.now();
  if (location.hash) { scrollTo(0, 0); show(location.hash.slice(1), { updateUrl: false }); }
  request();
})();
