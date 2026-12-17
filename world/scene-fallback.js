/**
 * Atmospheric 2D Canvas Deep-Space Fallback for SUNANDA WORLD Cockpit when WebGL is unavailable.
 * Renders multi-band cosmic nebulae, parallax radial warp streaks, distinct atmospheric planets,
 * and subtle peripheral spacecraft canopy framing with zero external dependencies.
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

    let w = global.innerWidth;
    let h = global.innerHeight;
    function syncCanvasSize() {
      const dpr = Math.min(2.5, global.devicePixelRatio || 1);
      w = global.innerWidth;
      h = global.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    syncCanvasSize();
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

    const stars = Array.from({ length: 340 }, (_, i) => ({
      angle: Math.random() * Math.PI * 2,
      dist: 0.03 + Math.random() * 0.97,
      speed: 0.1 + Math.random() * 0.4,
      size: 0.7 + (i % 4) * 0.35,
      tint: i % 9 === 0 ? "#ffb88c" : i % 6 === 0 ? "#8cf6ff" : "#e2ecf8",
    }));

    function projectDest(dest) {
      const cx = w * 0.5 + (mouse.x - 0.5) * -28;
      const cy = h * 0.46 + (mouse.y - 0.5) * -18;
      const x = cx + (dest.pos[0] / 9.2) * (w * 0.44);
      const y = cy - (dest.pos[1] / 5.2) * (h * 0.32);
      return { x, y, r: (dest.radius || 1.2) * Math.min(w, h) * 0.03 };
    }

    function onResize() {
      syncCanvasSize();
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

    function drawCockpitFrame() {
      ctx.save();
      ctx.fillStyle = "rgba(8, 12, 18, 0.85)";
      ctx.strokeStyle = "rgba(140, 246, 255, 0.16)";
      ctx.lineWidth = 1.5;

      // Left peripheral A-pillar
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.045, 0);
      ctx.lineTo(w * 0.02, h * 0.56);
      ctx.lineTo(w * 0.055, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right peripheral A-pillar
      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w * 0.955, 0);
      ctx.lineTo(w * 0.98, h * 0.56);
      ctx.lineTo(w * 0.945, h);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function draw(now) {
      rafId = global.requestAnimationFrame(draw);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const m = reducedMotion ? 0.05 : speedMult;

      warpFactor += (targetWarp - warpFactor) * Math.min(1, dt * 4.2);

      // Deep space galactic gradient backdrop
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.36, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
      bg.addColorStop(0, "#0b1424");
      bg.addColorStop(0.45, "#060913");
      bg.addColorStop(1, "#020307");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Atmospheric deep-space dust clouds
      const neb1 = ctx.createRadialGradient(w * 0.28, h * 0.28, 10, w * 0.28, h * 0.28, w * 0.44);
      neb1.addColorStop(0, "rgba(180, 42, 74, 0.14)");
      neb1.addColorStop(1, "rgba(4, 5, 9, 0)");
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, w, h);

      const neb2 = ctx.createRadialGradient(w * 0.74, h * 0.46, 10, w * 0.74, h * 0.46, w * 0.46);
      neb2.addColorStop(0, "rgba(70, 210, 235, 0.12)");
      neb2.addColorStop(1, "rgba(4, 5, 9, 0)");
      ctx.fillStyle = neb2;
      ctx.fillRect(0, 0, w, h);

      // Streaming parallax stars & warp light trails
      const vpX = w * focusNorm.x;
      const vpY = h * focusNorm.y;
      const diag = Math.hypot(w, h) * 0.68;

      stars.forEach((s) => {
        s.dist += s.speed * (0.12 + warpFactor * 3.1) * m * dt;
        if (s.dist > 1.06) s.dist = 0.03;
        const r = s.dist * diag;
        const x1 = vpX + Math.cos(s.angle) * r;
        const y1 = vpY + Math.sin(s.angle) * r;
        const len = 1.8 + warpFactor * 48;
        const x0 = vpX + Math.cos(s.angle) * Math.max(2, r - len);
        const y0 = vpY + Math.sin(s.angle) * Math.max(2, r - len);

        ctx.strokeStyle = s.tint;
        ctx.globalAlpha = Math.min(0.95, 0.35 + s.dist * 0.65);
        ctx.lineWidth = warpFactor > 0.1 ? 1.5 : s.size;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;

      // Render atmospheric worlds cleanly on left half when docked
      destinations.forEach((d) => {
        if (flightState !== "cruise" && d.id !== activeDestId) return;
        const base = projectDest(d);
        const isDocked = d.id === activeDestId && (flightState === "docking" || flightState === "docked");
        const drawX = isDocked ? w * 0.25 : base.x;
        const drawY = isDocked ? h * 0.48 : base.y;
        const rad = isDocked ? base.r * 3.4 : base.r * (hoveredDestId === d.id ? 1.2 : 1) * zoomScale;

        // Outer Rayleigh atmospheric corona
        const halo = ctx.createRadialGradient(drawX, drawY, rad * 0.85, drawX, drawY, rad * 1.48);
        halo.addColorStop(0, d.accent);
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(drawX, drawY, rad * 1.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Lit terminator globe shading
        const g = ctx.createRadialGradient(drawX - rad * 0.34, drawY - rad * 0.34, rad * 0.08, drawX, drawY, rad * 1.15);
        g.addColorStop(0, "#eef6ff");
        g.addColorStop(0.28, d.accent);
        g.addColorStop(0.75, "#0b111c");
        g.addColorStop(1, "#03050a");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(drawX, drawY, rad, 0, Math.PI * 2);
        ctx.fill();

        if (d.kind === "dream" || d.kind === "station" || d.kind === "relay" || d.kind === "planet") {
          ctx.strokeStyle = d.secondary;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(drawX, drawY, rad * 1.68, rad * 0.42, -0.28, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      });

      drawCockpitFrame();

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
        }, 880);
        tB = global.setTimeout(() => {
          flightState = "docked";
          targetWarp = 0;
          if (onPhase) onPhase("docked", dest);
          if (onDocked) onDocked(dest);
        }, 1520);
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
