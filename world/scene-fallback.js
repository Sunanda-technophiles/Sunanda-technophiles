/**
 * Graceful 2D Canvas Interactive Overworld Fallback for SUNANDA WORLD.
 * Supports all 6 interactive landmarks, hover identity tooltips, and focus transitions.
 */
(function (global) {
  "use strict";

  function createFallbackScene(canvas, opts) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const reducedMotion = Boolean(opts && opts.reducedMotion);
    const destinations = opts.destinations || [];
    const onHover = opts.onHover || (() => {});
    const onSelect = opts.onSelect || (() => {});

    let width = (canvas.width = global.innerWidth);
    let height = (canvas.height = global.innerHeight);
    let viewState = "threshold";
    let focusedId = null;
    let hoveredId = null;
    let pointerX = 0;
    let pointerY = 0;
    let auraBoost = 1;
    let time = 0;
    let rafId = null;

    const motes = Array.from({ length: 140 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.8 + Math.random() * 1.9,
      vx: -0.15 + Math.random() * 0.3,
      vy: -0.25 + Math.random() * 0.15,
      alpha: 0.25 + Math.random() * 0.55,
      color: i % 5 === 0 ? "92,225,230" : i % 4 === 0 ? "226,183,110" : "244,239,230",
    }));

    function getLandmarkScreenPos(dest, idx) {
      const bob = reducedMotion ? 0 : Math.sin(time * 1.3 + idx) * 6;
      return {
        x: dest.pos2d[0] * width + pointerX * 0.35,
        y: dest.pos2d[1] * height + bob + pointerY * 0.35,
      };
    }

    function hitTest(mx, my) {
      if (viewState !== "overworld") return null;
      for (let i = 0; i < destinations.length; i += 1) {
        const d = destinations[i];
        const p = getLandmarkScreenPos(d, i);
        const dist = Math.hypot(mx - p.x, my - p.y);
        if (dist <= 44) return { dest: d, pos: p };
      }
      return null;
    }

    function onResize() {
      width = canvas.width = global.innerWidth;
      height = canvas.height = global.innerHeight;
      if (reducedMotion) draw();
    }

    function onPointerMove(e) {
      pointerX = ((e.clientX / width) * 2 - 1) * 16;
      pointerY = ((e.clientY / height) * 2 - 1) * 10;
      const hit = hitTest(e.clientX, e.clientY);
      hoveredId = hit ? hit.dest.id : null;
      onHover(hit ? hit.dest : null, hit ? hit.pos : null);
      if (reducedMotion) draw();
    }

    function onCanvasClick(e) {
      if (viewState !== "overworld") return;
      if (e.target && e.target.closest && e.target.closest("button, a, input, nav, aside, .location-stage")) {
        return;
      }
      const hit = hitTest(e.clientX, e.clientY);
      if (hit) onSelect(hit.dest);
    }

    global.addEventListener("resize", onResize);
    global.addEventListener("pointermove", onPointerMove, { passive: true });
    global.addEventListener("click", onCanvasClick);

    function drawLandmarkGlyph(dest, x, y, isHovered) {
      const r = isHovered ? 24 : 18;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = dest.accent;
      ctx.fillStyle = "rgba(9, 14, 28, 0.88)";
      ctx.lineWidth = isHovered ? 2 : 1.3;

      ctx.beginPath();
      if (dest.geometry === "house") {
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.9, -r * 0.15);
        ctx.lineTo(r * 0.7, -r * 0.15);
        ctx.lineTo(r * 0.7, r * 0.85);
        ctx.lineTo(-r * 0.7, r * 0.85);
        ctx.lineTo(-r * 0.7, -r * 0.15);
        ctx.lineTo(-r * 0.9, -r * 0.15);
      } else if (dest.geometry === "lab") {
        ctx.moveTo(0, -r);
        ctx.lineTo(r, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r, 0);
      } else if (dest.geometry === "city") {
        ctx.rect(-r * 0.75, -r * 0.3, r * 0.4, r * 1.1);
        ctx.rect(-r * 0.2, -r * 0.95, r * 0.45, r * 1.75);
        ctx.rect(r * 0.4, -r * 0.1, r * 0.38, r * 0.9);
      } else if (dest.geometry === "music") {
        ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
      } else if (dest.geometry === "garden") {
        for (let k = 0; k < 6; k += 1) {
          const a = (k / 6) * Math.PI * 2;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          const a2 = ((k + 0.5) / 6) * Math.PI * 2;
          ctx.lineTo(Math.cos(a2) * r * 0.48, Math.sin(a2) * r * 0.48);
        }
      } else {
        ctx.arc(0, 0, r * 0.82, Math.PI, 0);
        ctx.lineTo(r * 0.82, r * 0.8);
        ctx.lineTo(r * 0.48, r * 0.8);
        ctx.lineTo(r * 0.48, 0);
        ctx.arc(0, 0, r * 0.48, 0, Math.PI, true);
        ctx.lineTo(-r * 0.48, r * 0.8);
        ctx.lineTo(-r * 0.82, r * 0.8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle outer halo
      ctx.beginPath();
      ctx.arc(0, 0, r + (isHovered ? 12 : 6), 0, Math.PI * 2);
      ctx.strokeStyle = dest.accent;
      ctx.globalAlpha = isHovered ? 0.5 : 0.2;
      ctx.stroke();
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5 + pointerX * 0.5;
      const cy = height * 0.48 + pointerY * 0.5;

      const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.min(width, height) * 0.52);
      aura.addColorStop(0, "rgba(92, 225, 230, 0.14)");
      aura.addColorStop(0.45, "rgba(226, 183, 110, 0.08)");
      aura.addColorStop(0.75, "rgba(157, 123, 255, 0.05)");
      aura.addColorStop(1, "rgba(4, 6, 13, 0)");
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);

      // Perspective Horizon Grid
      ctx.save();
      ctx.strokeStyle = "rgba(92, 225, 230, 0.08)";
      const horizonY = height * 0.74;
      for (let i = -8; i <= 8; i += 1) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 32, horizonY);
        ctx.lineTo(cx + i * 160, height);
        ctx.stroke();
      }
      ctx.restore();

      // Central Astrolabe
      const baseR = Math.min(width, height) * (viewState === "location" ? 0.11 : 0.17);
      ctx.save();
      ctx.translate(cx, cy);
      [
        { rx: baseR * 1.4, ry: baseR * 0.5, rot: 0.4 + time * 0.22, color: "rgba(226,183,110,0.42)" },
        { rx: baseR * 1.2, ry: baseR * 0.42, rot: -0.55 - time * 0.18, color: "rgba(92,225,230,0.35)" },
      ].forEach((ring) => {
        ctx.save();
        ctx.rotate(ring.rot);
        ctx.strokeStyle = ring.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();

      // Draw interactive Overworld landmarks
      if (viewState === "overworld") {
        destinations.forEach((d, idx) => {
          const p = getLandmarkScreenPos(d, idx);
          ctx.save();
          ctx.strokeStyle = d.accent;
          ctx.globalAlpha = 0.16;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          ctx.restore();
          drawLandmarkGlyph(d, p.x, p.y, d.id === hoveredId);
        });
      }

      // Motes
      for (const m of motes) {
        if (!reducedMotion) {
          m.x += m.vx * auraBoost;
          m.y += m.vy * auraBoost;
          if (m.y < -4) m.y = height + 4;
          if (m.x < 0) m.x = width;
          if (m.x > width) m.x = 0;
        }
        ctx.fillStyle = `rgba(${m.color}, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop() {
      time += 0.011 * auraBoost;
      draw();
      rafId = global.requestAnimationFrame(loop);
    }

    if (reducedMotion) draw();
    else loop();

    return {
      modeLabel: "2D ATMOSPHERE",
      setOverworld() {
        viewState = "overworld";
        focusedId = null;
        if (reducedMotion) draw();
      },
      setThreshold() {
        viewState = "threshold";
        focusedId = null;
        hoveredId = null;
        onHover(null, null);
        if (reducedMotion) draw();
      },
      focusDestination(destId) {
        viewState = "location";
        focusedId = destId;
        hoveredId = null;
        onHover(null, null);
        if (reducedMotion) draw();
      },
      setAuraBoost(val) {
        auraBoost = Math.max(0.4, Math.min(2.5, Number(val) || 1));
      },
      destroy() {
        if (rafId) global.cancelAnimationFrame(rafId);
        global.removeEventListener("resize", onResize);
        global.removeEventListener("pointermove", onPointerMove);
        global.removeEventListener("click", onCanvasClick);
      },
    };
  }

  global.SUNANDA_WORLD_2D = { create: createFallbackScene };
})(window);
