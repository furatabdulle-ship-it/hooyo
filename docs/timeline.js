// Draws one line per station: once as an overview on a time axis, once as a
// stream that runs down the page and gains a line at every station.
(() => {
  const flow = document.querySelector("[data-flow]");
  const overview = document.querySelector("[data-overview]");
  if (!flow || !overview) return;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const light = { g: "#b3304a", b: "#6d4391", f: "#bd5a22" };
  const dark = { g: "#ff8296", b: "#cfa6ee", f: "#ffa765" };
  const strandOrder = { g: 0, b: 1, f: 2 };
  const STEP = 9;
  const OVERSCAN = 260;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  const stations = [...document.querySelectorAll(".tl-station")].map(el => ({
    el,
    strand: el.dataset.strand,
    time: Number(el.dataset.time),
    date: el.querySelector(".tl-date").firstChild.textContent,
    title: el.querySelector("h3").textContent
  }));
  const count = stations.length;
  // Lines keep their neighbours: grouped by strand, then by time.
  const lanes = stations.map((_, i) => i).sort((a, b) =>
    strandOrder[stations[a].strand] - strandOrder[stations[b].strand] ||
    stations[a].time - stations[b].time);

  // Offsets of all lines around the stream's centre, in units of line spacing.
  // presence(i) grows from 0 to 1 as line i joins, so neighbours make room.
  const present = new Float32Array(count);
  const offsets = new Float32Array(count);
  function layLines(presence) {
    let total = 0;
    for (let i = 0; i < count; i++) total += present[i] = presence(i);
    let sum = 0;
    for (const i of lanes) {
      offsets[i] = sum + present[i] / 2 - total / 2;
      sum += present[i];
    }
    return offsets;
  }

  function sizeCanvas(canvas, width, height) {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return ctx;
  }

  function strokePoints(ctx, points) {
    if (points.length < 4) return;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let k = 2; k < points.length - 2; k += 2) {
      ctx.quadraticCurveTo(points[k], points[k + 1],
        (points[k] + points[k + 2]) / 2, (points[k + 1] + points[k + 3]) / 2);
    }
    ctx.lineTo(points[points.length - 2], points[points.length - 1]);
    ctx.stroke();
  }

  /* ---------- Overview ---------- */

  const overviewCanvas = overview.querySelector("canvas");
  const tip = overview.querySelector(".tl-tip");
  const FIRST = 2005;
  let ow = 0, oh = 0, plotLeft = 0, plotRight = 0;
  let active = -1;
  let overviewStart = 0;
  const overviewDots = stations.map(() => ({ x: 0, y: 0 }));
  const timeX = t => mix(plotLeft, plotRight, (t - FIRST) / (2027 - FIRST));

  function drawOverview(now) {
    const ctx = sizeCanvas(overviewCanvas, ow, oh);
    ctx.clearRect(0, 0, ow, oh);
    const axisY = oh - 34;
    const middle = axisY / 2 + 4;
    const still = reduced.matches;
    const reveal = still ? 1 : clamp((now - overviewStart) / 2600, 0, 1);
    const front = mix(plotLeft, ow + 40, 1 - Math.pow(1 - reveal, 2.2));
    const clock = still ? 0 : now / 1000;
    const spacing = (axisY - 36) / count;
    const join = ow * .085;

    ctx.font = "600 12px system-ui, -apple-system, 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    for (let year = FIRST; year <= 2026; year++) {
      const x = timeX(year);
      const labelled = year % 5 === 0;
      ctx.fillStyle = "#c9b9ca";
      ctx.fillRect(x, axisY, 1, labelled ? 9 : 5);
      if (labelled) {
        ctx.fillStyle = "#4d4350";
        ctx.fillText(String(year), x, axisY + 25);
      }
    }

    const paths = stations.map(() => []);
    const pointAt = (i, x) => {
      const u = x / ow;
      const spread = mix(1.5, 1, ease((x - timeX(2012)) / (timeX(2024) - timeX(2012))));
      return middle + offsets[i] * spacing * spread
        + Math.sin(u * 7 + clock * .45) * oh * .035
        + Math.sin(u * 13 + i * .55 + clock * .7) * spacing * .55;
    };
    for (let x = plotLeft; x <= ow + 12; x += 8) {
      layLines(i => ease((x - timeX(stations[i].time)) / join + .02));
      for (let i = 0; i < count; i++) {
        if (x >= timeX(stations[i].time) && x <= front) paths[i].push(x, pointAt(i, x));
      }
    }
    ctx.lineCap = "round";
    stations.forEach((s, i) => {
      const x = timeX(s.time);
      layLines(j => ease((x - timeX(stations[j].time)) / join + .02));
      const y = pointAt(i, x);
      overviewDots[i].x = x;
      overviewDots[i].y = y;
      if (x > front) return;
      paths[i].unshift(x, y);
      ctx.strokeStyle = light[s.strand];
      ctx.globalAlpha = active < 0 || active === i ? .2 : .07;
      ctx.lineWidth = spacing * 1.25;
      strokePoints(ctx, paths[i]);
      ctx.globalAlpha = active < 0 ? .9 : active === i ? 1 : .2;
      ctx.lineWidth = active === i ? 4 : ow < 760 ? 1.6 : 2.4;
      strokePoints(ctx, paths[i]);
    });
    stations.forEach((s, i) => {
      const { x, y } = overviewDots[i];
      if (x > front) return;
      ctx.globalAlpha = active < 0 || active === i ? 1 : .3;
      ctx.fillStyle = light[s.strand];
      ctx.beginPath();
      ctx.arc(x, y, active === i ? 7 : 4, 0, 7);
      ctx.fill();
      ctx.strokeStyle = "#f8f5ee";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  function setActive(index) {
    if (index === active) return;
    active = index;
    overview.classList.toggle("is-near", index >= 0);
    tip.hidden = index < 0;
    if (index >= 0) {
      const s = stations[index];
      const date = document.createElement("small");
      date.textContent = s.date;
      tip.replaceChildren(date, s.title);
      tip.href = `#${s.el.id}`;
      const dot = overviewDots[index];
      const left = clamp(dot.x - tip.offsetWidth / 2, 12, ow - tip.offsetWidth - 12);
      const above = dot.y - tip.offsetHeight - 16;
      tip.style.transform = `translate(${left}px, ${above > 0 ? above : dot.y + 16}px)`;
    }
    request();
  }

  function nearest(event) {
    const box = overviewCanvas.getBoundingClientRect();
    const px = event.clientX - box.left;
    const py = event.clientY - box.top;
    let best = -1, bestDistance = event.pointerType === "touch" ? 48 : 60;
    overviewDots.forEach((dot, i) => {
      const distance = Math.hypot(dot.x - px, dot.y - py);
      if (distance < bestDistance) { best = i; bestDistance = distance; }
    });
    return best;
  }
  overviewCanvas.addEventListener("pointermove", event => {
    if (event.pointerType !== "touch") setActive(nearest(event));
  });
  overview.addEventListener("pointerleave", event => {
    if (event.pointerType !== "touch") setActive(-1);
  });
  // A mouse click goes straight to the station; a tap first shows its label,
  // which is itself the link.
  overviewCanvas.addEventListener("pointerup", event => {
    const index = nearest(event);
    if (event.pointerType === "touch") setActive(index);
    else if (index >= 0) location.hash = stations[index].el.id;
  });

  /* ---------- Stream ---------- */

  const stream = flow.querySelector(".tl-stream");
  const beam = flow.querySelector(".tl-beam");
  const seatsBox = flow.querySelector(".tl-seats");
  const caption = flow.querySelector(".tl-audience-caption");
  const dusk = flow.querySelector(".tl-dusk");
  const outlook = flow.querySelector(".tl-outlook");
  const AUDIENCE = 1200;
  let fw = 0, flowHeight = 0, compact = false;
  let bends = [], joins = [], seats = [];
  let unit = 0, joinLength = 0, duskTop = 0, duskBottom = 0;
  let beamTop = 0, beamBottom = 0, seatsBottom = 0, captionBottom = 0, tail = 0;
  let front = 0;

  function measure() {
    ow = overview.clientWidth;
    oh = overview.clientHeight;
    const wrap = document.querySelector(".tl-intro-copy").getBoundingClientRect();
    plotLeft = wrap.left;
    plotRight = Math.min(wrap.right, ow - 24);

    fw = flow.clientWidth;
    compact = innerWidth <= 760;

    // Seats sit on arcs, like rows in a cinema.
    const columns = compact ? 30 : 60;
    const rows = AUDIENCE / columns;
    const hall = Math.min(fw * (compact ? .9 : .86), 1300);
    const pitch = hall / columns;
    const rowPitch = compact ? pitch * 1.05 : pitch * .95;
    const sag = compact ? 22 : 70;
    seatsBox.style.setProperty("--seats-height", `${Math.round(rows * rowPitch + sag + 20)}px`);

    const base = flow.getBoundingClientRect();
    const top = el => el.getBoundingClientRect().top - base.top;
    const bottom = el => el.getBoundingClientRect().bottom - base.top;
    flowHeight = base.height;
    unit = compact ? 1.55 : clamp(fw / 130, 6, 11);
    joinLength = compact ? 110 : 260;

    duskTop = top(dusk);
    duskBottom = bottom(dusk);
    beamTop = top(beam);
    beamBottom = bottom(beam);
    seatsBottom = bottom(seatsBox);
    captionBottom = bottom(caption);
    tail = top(outlook) - 12;

    // Where the stream rests beside each year; it swings across in between.
    bends = [];
    const content = flow.querySelector(".tl-year").getBoundingClientRect();
    const inner = { left: content.left, right: content.right, width: content.width };
    const laneLeft = compact ? inner.left + 20 : inner.left + inner.width * .235;
    const laneRight = compact ? laneLeft : inner.right - inner.width * .235;
    flow.querySelectorAll(".tl-year").forEach(year => {
      const cardsRight = year.classList.contains("tl-year--right");
      // Overlap the ends of each year a little so the bends stay soft.
      bends.push({ top: top(year) + 90, bottom: bottom(year) - 60, x: cardsRight ? laneLeft : laneRight });
    });
    bends.push({ top: beamTop + (beamBottom - beamTop) * .3, bottom: seatsBottom, x: fw / 2 });
    bends.push({ top: top(outlook) - (compact ? 0 : 60), bottom: flowHeight, x: compact ? laneLeft : fw / 2 });
    bends.sort((a, b) => a.top - b.top);

    joins = stations.map(({ el }) => {
      const box = el.getBoundingClientRect();
      const cardsRight = el.parentElement.classList.contains("tl-year--right");
      return {
        x: compact || cardsRight ? box.left - (compact ? 14 : 26) : box.right + 26,
        y: box.top - base.top + 12
      };
    });

    seats = [];
    for (let r = 0; r < rows; r++) {
      const width = hall * mix(.8, 1, r / (rows - 1));
      for (let c = 0; c < columns; c++) {
        const u = columns > 1 ? c / (columns - 1) * 2 - 1 : 0;
        const n = seats.length;
        seats.push({
          x: fw / 2 + u * width / 2,
          y: beamBottom + 10 + r * rowPitch + (1 - u * u) * sag,
          size: pitch * mix(.2, .3, r / (rows - 1)),
          delay: (n * 7919 % 997) / 997,
          strand: "ffbfgf"[n * 31 % 6]
        });
      }
    }
  }

  function centreAt(y) {
    if (y <= bends[0].bottom) return bends[0].x;
    for (let k = 1; k < bends.length; k++) {
      const a = bends[k - 1], b = bends[k];
      if (y < b.top) return mix(a.x, b.x, ease((y - a.bottom) / (b.top - a.bottom)));
      if (y <= b.bottom) return b.x;
    }
    return bends[bends.length - 1].x;
  }

  // 0 beside the stations, 1 where the beam is fully open.
  const openness = y => y < beamBottom
    ? Math.pow(clamp((y - beamTop) / (beamBottom - beamTop), 0, 1), 1.7)
    : 1 - ease((y - seatsBottom) / 340);

  const hex = value => [1, 3, 5].map(k => parseInt(value.slice(k, k + 2), 16)).join(",");

  function strandGradient(ctx, strand, offset, alphaLight, alphaDark) {
    const l = hex(light[strand]), d = hex(dark[strand]);
    const g = ctx.createLinearGradient(0, -offset, 0, flowHeight - offset);
    const at = (y, rgb, a) => g.addColorStop(clamp(y / flowHeight, 0, 1), `rgba(${rgb},${a})`);
    at(0, l, alphaLight);
    at(mix(duskTop, duskBottom, .25), l, alphaLight);
    at(mix(duskTop, duskBottom, .55), d, alphaDark);
    at(beamTop, d, alphaDark);
    at(beamBottom, d, alphaDark * .5);
    at(beamBottom + 50, d, 0);
    at(captionBottom, d, 0);
    at(captionBottom + 130, d, alphaDark);
    at(tail - 170, d, alphaDark);
    at(tail, d, 0);
    return g;
  }

  function drawStream(now) {
    const flowTop = flow.getBoundingClientRect().top;
    const height = Math.min(innerHeight + OVERSCAN * 2, flowHeight);
    const offset = clamp(-flowTop - OVERSCAN, 0, flowHeight - height);
    const still = reduced.matches;
    const clock = still ? 0 : now / 1000;

    // The lines grow towards the reader and never retract.
    const target = still ? flowHeight : Math.max(front, -flowTop + innerHeight * .74);
    if (still || target - front > innerHeight * 2) front = still ? target : target - innerHeight * .8;
    front += (target - front) * .09;
    if (target - front < .5) front = target;

    const ctx = sizeCanvas(stream, fw, height);
    stream.style.height = `${height}px`;
    stream.style.transform = `translateY(${offset}px)`;
    ctx.clearRect(0, 0, fw, height);

    const end = Math.min(offset + height, front, tail);
    const startRow = Math.floor(offset / STEP) * STEP;
    const paths = stations.map(() => []);
    const fan = fw * (compact ? .9 : .82) / count;
    const xAt = (i, y, centre, gap, open) => {
      const wave = (Math.sin(y * .0052 + clock * .5) * unit * 1.4
        + Math.sin(y * .0085 + i * .62 + clock * .8) * unit * .8) * (1 - open);
      const streamX = centre + offsets[i] * gap + wave;
      return mix(joins[i].x, streamX, ease((y - joins[i].y) / joinLength));
    };
    const presenceAt = y => i => ease((y - joins[i].y) / joinLength);
    const addRow = y => {
      layLines(presenceAt(y));
      const open = openness(y);
      const gap = mix(unit, fan, open);
      const centre = centreAt(y);
      for (let i = 0; i < count; i++) {
        if (y >= joins[i].y) paths[i].push(xAt(i, y, centre, gap, open), y - offset);
      }
    };
    stations.forEach((_, i) => {
      if (joins[i].y >= startRow && joins[i].y <= end) paths[i].push(joins[i].x, joins[i].y - offset);
    });
    for (let y = startRow; y < end; y += STEP) addRow(y);
    if (end > startRow) addRow(end);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const strokes = {}, glows = {};
    for (const s of ["g", "b", "f"]) {
      strokes[s] = strandGradient(ctx, s, offset, .85, .92);
      glows[s] = strandGradient(ctx, s, offset, .16, .16);
    }
    stations.forEach((s, i) => {
      ctx.strokeStyle = glows[s.strand];
      ctx.lineWidth = compact ? 4 : 13;
      strokePoints(ctx, paths[i]);
      ctx.strokeStyle = strokes[s.strand];
      ctx.lineWidth = compact ? 1.1 : 2.1;
      strokePoints(ctx, paths[i]);
    });

    // Station markers, and a bright tip while a line is still growing.
    const growing = !still && target - front > 2 && front < tail - 200 &&
      (front < beamBottom || front > captionBottom + 130);
    stations.forEach((s, i) => {
      const colour = joins[i].y > duskTop ? dark[s.strand] : light[s.strand];
      if (joins[i].y > offset - 20 && joins[i].y < end) {
        const age = clamp((front - joins[i].y) / 220, 0, 1);
        const y = joins[i].y - offset;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(joins[i].x, y, compact ? 4 : 6, 0, 7);
        ctx.fill();
        if (age < 1) {
          ctx.globalAlpha = 1 - age;
          ctx.strokeStyle = colour;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(joins[i].x, y, 8 + age * (compact ? 18 : 42), 0, 7);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      const path = paths[i];
      if (growing && path.length > 2) {
        ctx.fillStyle = front > mix(duskTop, duskBottom, .5) ? dark[s.strand] : light[s.strand];
        ctx.beginPath();
        ctx.arc(path[path.length - 2], path[path.length - 1], compact ? 1.8 : 3, 0, 7);
        ctx.fill();
      }
    });

    // Seats light up as the beam reaches them.
    if (offset < seatsBottom && offset + height > beamBottom) {
      for (const seat of seats) {
        const y = seat.y - offset;
        if (y < -10 || y > height + 10) continue;
        const lit = still ? 1 : ease((front - beamBottom - (seat.y - beamBottom) * .55 - seat.delay * 200) / 90);
        const shimmer = still ? 1 : .86 + .14 * Math.sin(clock * 1.3 + seat.delay * 40);
        ctx.fillStyle = lit > .02 ? dark[seat.strand] : "#cfa6ee";
        ctx.globalAlpha = mix(.13, .95 * shimmer, lit);
        ctx.beginPath();
        ctx.arc(seat.x, y, seat.size * mix(.7, 1, lit), 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- Loop ---------- */

  let frame = 0;
  let overviewVisible = true, flowVisible = false;
  function tick(now) {
    frame = 0;
    if (overviewVisible) drawOverview(now);
    if (flowVisible) drawStream(now);
    if (!reduced.matches && !document.hidden && (overviewVisible || flowVisible)) request();
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  new IntersectionObserver(entries => {
    overviewVisible = entries[entries.length - 1].isIntersecting;
    request();
  }, { rootMargin: "120px" }).observe(overview);
  new IntersectionObserver(entries => {
    flowVisible = entries[entries.length - 1].isIntersecting;
    request();
  }, { rootMargin: "120px" }).observe(flow);

  const navLinks = [...document.querySelectorAll(".tl-nav a")];
  const navTargets = navLinks.map(link => document.querySelector(link.hash));
  function markChapter() {
    let current = -1;
    navTargets.forEach((el, i) => { if (el.getBoundingClientRect().top < innerHeight * .45) current = i; });
    navLinks.forEach((link, i) => {
      if (i === current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }

  new ResizeObserver(() => { measure(); request(); }).observe(flow);
  addEventListener("resize", () => { measure(); request(); });
  addEventListener("scroll", () => { markChapter(); request(); }, { passive: true });
  document.addEventListener("visibilitychange", request);
  reduced.addEventListener("change", request);

  measure();
  markChapter();
  overviewStart = performance.now();
  request();
})();
