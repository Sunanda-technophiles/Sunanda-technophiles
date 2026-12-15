/**
 * 2D Canvas Deep-Space Fallback for SUNANDA WORLD Cockpit when WebGL is unavailable.
 * Draws radial streaming warp stars, cosmic nebulae, all 6 distinct planets/stations,
 * and smooth acceleration + docking zoom transitions.
 */
(function (global) {
  "use strict";

  function create2DFallback(canvas, opts) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const reducedMotion = Boolean(opts && opts.reducedMotion);
    const destinations = (opts && opts.destinations) || [];
    const onSelect = (opts && opts.onSelect) || (() => {});
    const onHover = (opts && opts.onHover) || (() => {});
    const onTelemetry = (opts && opts.onTelemetry) || (() => {});

    let w = (canvas.width = global.innerWidth);
    let h = (canvas.height = global.innerHeight);
    let flightState = "cruise";
    let activeDestId = null;
    let hoveredDestId = null;
    let warpFactor = 0;
    let targetWarp = 0;
    let zoomScale = 1;
    let focusNorm = { x: 0.5, y: 0.45 };
    let mouse = { x: 0.5, y: 0.5 };
    let speedMult = 1;
    let rafId = 0;
    let tA = 0;
    let tB = 0;

    const stars = Array.from({ length: 240 }, (_, i) => ({
      angle: Math.random() * Math.PI * 2,
      dist: 0.05 + Math.random() * 0.95,
      speed: 0.12 + Math.random() * 0.35,
      crimson: i % 8 === 0,
      cyan: i % 6 === 0,
    }));

    function projectDest(dest) {
      const cx = w * 0.5 + (mouse.x - 0.5) * -28;
      const cy = h * 0.46 + (mouse.y - 0.5) * -18;
      const x = cx + (dest.pos[0] / 9.2) * (w * 0.44);
      const y = cy - (dest.pos[1] / 5.2) * (h * 0.32);
      return { x, y, r: (dest.radius || 1.2) * Math.min(w, h) * 0.028 };
    }

    function onResize() {
      w = canvas.width = global.innerWidth;
      h = canvas.height = global.innerHeight;
    }

    function onMouseMove(e) {
      mouse.x = e.clientX / Math.max(1, w);
      mouse.y = e.clientY / Math.max(1, h);
      if (flightState !== "cruise") return;
      const hit = destinations.find((d) => {
        const p = projectDest(d);
        return Math.hypot(e.clientX - p.x, e.clientY - p.y) <= p.r * 2.1;
      });
      hoveredDestId = hit ? hit.id : null;
      if (hit) {
        const p = projectDest(hit);
        onHover(hit, { x: p.x, y: p.y - p.r });
      } else {
        onHover(null, null);
      }
    }

    function onClick(e) {
      if (flightState !== "cruise") return;
      const hit = destinations.find((d) => {
        const p = projectDest(d);
        return Math.hypot(e.clientX - p.x, e.clientY - p.y) <= p.r * 2.1;
      });
      if (hit) onSelect(hit);
    }

    global.addEventListener("resize", onResize);
    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("click", onClick);

    let last = performance.now();
    let lastTel = 0;

    function draw(now) {
      rafId = global.requestAnimationFrame(draw);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const m = reducedMotion ? 0.05 : speedMult;

      warpFactor += (targetWarp - warpFactor) * Math.min(1, dt * 4.5);

      ctx.fillStyle = "#040509";
      ctx.fillRect(0, 0, w, h);

      // Nebula clouds
      const neb1 = ctx.createRadialGradient(w * 0.25, h * 0.3, 10, w * 0.25, h * 0.3, w * 0.4);
      neb1.addColorStop(0, "rgba(255, 40, 70, 0.16)");
      neb1.addColorStop(1, "rgba(4, 5, 9, 0)");
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, w, h);

      const neb2 = ctx.createRadialGradient(w * 0.78, h * 0.55, 10, w * 0.78, h * 0.55, w * 0.42);
      neb2.addColorStop(0, "rgba(44, 232, 245, 0.12)");
      neb2.addColorStop(1, "rgba(4, 5, 9, 0)");
      ctx.fillStyle = neb2;
      ctx.fillRect(0, 0, w, h);

      // Streaming radial stars / warp streaks
      const vpX = w * focusNorm.x;
      const vpY = h * focusNorm.y;
      const diag = Math.hypot(w, h) * 0.65;

      stars.forEach((s) => {
        s.dist += s.speed * (0.14 + warpFactor * 2.8) * m * dt;
        if (s.dist > 1.05) s.dist = 0.03;
        const r = s.dist * diag;
        const x1 = vpX + Math.cos(s.angle) * r;
        const y1 = vpY + Math.sin(s.angle) * r;
        const len = 2 + warpFactor * 38;
        const x0 = vpX + Math.cos(s.angle) * Math.max(2, r - len);
        const y0 = vpY + Math.sin(s.angle) * Math.max(2, r - len);

        ctx.strokeStyle = s.crimson ? "rgba(255,40,70,0.75)" : s.cyan ? "rgba(44,232,245,0.75)" : "rgba(235,242,250,0.72)";
        ctx.lineWidth = warpFactor > 0.1 ? 1.5 : 1.1;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      });

      // Draw destinations
      destinations.forEach((d) => {
        if (flightState !== "cruise" && d.id !== activeDestId) return;
        const base = projectDest(d);
        const isDocked = d.id === activeDestId && (flightState === "docking" || flightState === "docked");
        const drawX = isDocked ? w * 0.28 : base.x;
        const drawY = isDocked ? h * 0.48 : base.y;
        const rad = isDocked ? base.r * 3.1 : base.r * (hoveredDestId === d.id ? 1.2 : 1) * zoomScale;

        const g = ctx.createRadialGradient(drawX - rad * 0.3, drawY - rad * 0.3, rad * 0.1, drawX, drawY, rad * 1.4);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.28, d.accent);
        g.addColorStop(0.7, "#0f1522");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(drawX, drawY, rad, 0, Math.PI * 2);
        ctx.fill();

        if (d.kind === "dream" || d.kind === "station" || d.kind === "relay") {
          ctx.strokeStyle = d.secondary;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(drawX, drawY, rad * 1.55, rad * 0.42, -0.3, 0, Math.PI * 2);
          ctx.stroke();
        }
      });

      if (now - lastTel > 120) {
        lastTel = now;
        onTelemetry({
          speedC: (0.08 + warpFactor * 4.72).toFixed(2),
          hdg: Math.round(180 + (mouse.x - 0.5) * 40),
          pitch: ((mouse.y - 0.5) * -18).toFixed(1),
          warpFactor,
          flightState,
        });
      }
    }

    rafId = global.requestAnimationFrame(draw);

    return {
      modeLabel: "2D COCKPIT CORE",
      travelTo(destId, onPhase, onDocked) {
        const dest = destinations.find((d) => d.id === destId);
        if (!dest) return;
        global.clearTimeout(tA);
        global.clearTimeout(tB);
        activeDestId = destId;
        onHover(null, null);

        if (reducedMotion) {
          flightState = "docked";
          targetWarp = 0;
          if (onPhase) onPhase("docked", dest);
          if (onDocked) onDocked(dest);
          return;
        }
        flightState = "accelerating";
        targetWarp = 1;
        if (onPhase) onPhase("accelerating", dest);
        tA = global.setTimeout(() => {
          flightState = "docking";
          targetWarp = 0.12;
          if (onPhase) onPhase("docking", dest);
        }, 720);
        tB = global.setTimeout(() => {
          flightState = "docked";
          targetWarp = 0;
          if (onPhase) onPhase("docked", dest);
          if (onDocked) onDocked(dest);
        }, 1260);
      },
      returnToCruise() {
        global.clearTimeout(tA);
        global.clearTimeout(tB);
        flightState = "cruise";
        activeDestId = null;
        targetWarp = 0;
        zoomScale = 1;
        focusNorm = { x: 0.5, y: 0.45 };
      },
      setTargetHover(destId) {
        hoveredDestId = destId || null;
      },
      setSpeedMultiplier(v) {
        speedMult = Math.max(0.4, Math.min(2.4, Number(v) || 1));
      },
      destroy() {
        global.cancelAnimationFrame(rafId);
        global.clearTimeout(tA);
        global.clearTimeout(tB);
        global.removeEventListener("resize", onResize);
        canvas.removeEventListener("mousemove", onMouseMove);
        canvas.removeEventListener("click", onClick);
      },
    };
  }

  global.SUNANDA_WORLD_2D = { create: create2DFallback };
})(window);
