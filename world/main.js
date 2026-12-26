/**
 * Spacecraft Flight Computer & Orchestrator for SUNANDA WORLD — SC-01 Cockpit.
 * Controls preloader boot sequence, bridge welcome, canopy celestial targeting markers,
 * lower-deck switch bay, warp-acceleration -> docking transitions, and live telemetry.
 */
(function (global) {
  "use strict";

  function bootstrap() {
    const reducedMotion = Boolean(
      global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    const destinations = global.SUNANDA_DESTINATIONS || [];

    const loader = document.getElementById("world-loader");
    const loaderFill = document.getElementById("loader-bar-fill");
    const loaderPct = document.getElementById("loader-pct");
    const loaderArc = document.getElementById("loader-arc");
    const loaderStatusMsg = document.getElementById("loader-status-msg");
    const loaderRendererHint = document.getElementById("loader-renderer-hint");
    const loaderSubTelemetry = document.getElementById("loader-sub-telemetry");
    const loaderStarfield = document.getElementById("loader-starfield");
    const loaderStageEls = Array.from(document.querySelectorAll("#loader-stages .ls-node"));
    const canvas = document.getElementById("world-canvas");

    const threshold = document.getElementById("threshold-overlay");
    const enterBtn = document.getElementById("enter-world-btn");
    const rendererBadge = document.getElementById("renderer-badge");

    const topLogoBtn = document.getElementById("top-logo-btn");
    const missionPill = document.getElementById("mission-status-pill");
    const missionStateEl = document.getElementById("hud-mission-state");
    const telVel = document.getElementById("tel-vel");
    const telHdg = document.getElementById("tel-hdg");
    const telPitch = document.getElementById("tel-pitch");
    const discoveryStat = document.getElementById("hud-discovery-stat");
    const gateVisitedStat = document.getElementById("gate-visited-stat");
    const gateSecretsStat = document.getElementById("gate-secrets-stat");

    const returnWorldBtn = document.getElementById("return-overworld-btn");
    const mobileNavToggle = document.getElementById("mobile-nav-toggle");
    const navSwitchBay = document.getElementById("nav-switch-bay");
    const canopyTargets = document.getElementById("canopy-targets");
    const locationStage = document.getElementById("location-stage");

    const reticle = document.getElementById("hover-reticle");
    const reticleCoord = document.getElementById("reticle-coord");
    const reticleTitle = document.getElementById("reticle-title");
    const reticleSub = document.getElementById("reticle-sub");

    const warpBanner = document.getElementById("warp-banner");
    const warpPhaseTag = document.getElementById("warp-phase-tag");
    const warpDestTitle = document.getElementById("warp-dest-title");
    const warpDestSub = document.getElementById("warp-dest-sub");

    const discoveredSet = new Set();
    const secretsSet = new Set();
    let mode = "bridge"; // bridge | cruise | traveling | docked
    let activeDestId = null;

    function updateMissionHud(label, isWarping) {
      if (missionStateEl) missionStateEl.textContent = label;
      if (missionPill) missionPill.classList.toggle("is-warping", Boolean(isWarping));
    }

    function updateProgressHud() {
      const visited = discoveredSet.size;
      const notes = secretsSet.size;
      if (discoveryStat) discoveryStat.textContent = `${visited}/6 DOCKED`;
      if (gateVisitedStat) gateVisitedStat.textContent = `${visited} / 6`;
      if (gateSecretsStat) gateSecretsStat.textContent = `${notes} / 3`;

      document.querySelectorAll(".cockpit-switch").forEach((sw) => {
        const id = sw.dataset.dest;
        sw.classList.toggle("is-discovered", discoveredSet.has(id));
        sw.classList.toggle("is-active", id === activeDestId);
      });
      document.querySelectorAll(".target-marker").forEach((tm) => {
        tm.classList.toggle("is-discovered", discoveredSet.has(tm.dataset.dest));
      });
    }

    function handleHover(dest, screenPos) {
      if (!reticle) return;
      if (!dest || !screenPos || mode !== "cruise") {
        reticle.hidden = true;
        if (canvas) canvas.style.cursor = "default";
        return;
      }
      if (canvas) canvas.style.cursor = "pointer";
      reticle.hidden = false;
      const x = Math.max(120, Math.min(global.innerWidth - 120, screenPos.x));
      const y = Math.max(90, Math.min(global.innerHeight - 130, screenPos.y - 26));
      reticle.style.left = `${x}px`;
      reticle.style.top = `${y}px`;
      if (reticleCoord) reticleCoord.textContent = dest.coord;
      if (reticleTitle) reticleTitle.textContent = dest.title;
      if (reticleSub) reticleSub.textContent = dest.subtitle;
    }

    function handleTelemetry(tel) {
      if (!tel) return;
      if (telVel) telVel.textContent = `${tel.speedC}c`;
      if (telHdg) telHdg.textContent = `${tel.hdg}\u00b0`;
      if (telPitch) telPitch.textContent = `${tel.pitch}\u00b0`;
    }

    let sceneController = null;
    const sceneOpts = {
      reducedMotion,
      destinations,
      onHover: handleHover,
      onSelect: (dest) => initiateTravel(dest.id),
      onTelemetry: handleTelemetry,
    };

    if (canvas && global.SUNANDA_WORLD_3D) {
      sceneController = global.SUNANDA_WORLD_3D.create(canvas, sceneOpts);
    }
    if (!sceneController && canvas && global.SUNANDA_WORLD_2D) {
      sceneController = global.SUNANDA_WORLD_2D.create(canvas, sceneOpts);
    }

    if (rendererBadge && sceneController) {
      rendererBadge.textContent = reducedMotion
        ? `${sceneController.modeLabel} · REDUCED MOTION`
        : sceneController.modeLabel;
    }

    // Build Canopy Floating Beacons + Lower Console Hardware Switches
    const canopyPositions = {
      house: { left: "18%", top: "30%" },
      lab: { left: "39%", top: "24%" },
      city: { left: "63%", top: "27%" },
      music: { left: "82%", top: "36%" },
      garden: { left: "26%", top: "68%" },
      gate: { left: "71%", top: "68%" },
    };

    if (navSwitchBay) navSwitchBay.innerHTML = "";
    if (canopyTargets) canopyTargets.innerHTML = "";

    destinations.forEach((d) => {
      if (navSwitchBay) {
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "cockpit-switch";
        sw.dataset.dest = d.id;
        sw.style.setProperty("--sw-accent", d.accent);
        sw.innerHTML = `
          <span class="sw-led"></span>
          <span class="sw-meta">
            <span class="sw-dist">${d.distanceAu}</span>
            <span class="sw-name">${d.switchLabel}</span>
          </span>
        `;
        sw.addEventListener("mouseenter", () => sceneController && sceneController.setTargetHover(d.id));
        sw.addEventListener("mouseleave", () => sceneController && sceneController.setTargetHover(null));
        sw.addEventListener("click", () => initiateTravel(d.id));
        navSwitchBay.appendChild(sw);
      }

      if (canopyTargets) {
        const coords = canopyPositions[d.id] || { left: "50%", top: "50%" };
        const tm = document.createElement("button");
        tm.type = "button";
        const holoPositions = {
          house: { left: "38.5%", top: "35.2%" },
          lab: { left: "53.2%", top: "31.2%" },
          city: { left: "60.5%", top: "35.5%" },
          music: { left: "65.8%", top: "41.8%" },
          garden: { left: "41.5%", top: "55.5%" },
          gate: { left: "58.2%", top: "57.8%" },
        };
        const placement = holoPositions[d.id] || coords;
        tm.className = "target-marker";
        tm.dataset.dest = d.id;
        tm.style.left = placement.left;
        tm.style.top = placement.top;
        tm.style.setProperty("--tm-accent", d.accent);
        tm.innerHTML = `
          <span class="tm-pip"></span>
          <span class="tm-lead" aria-hidden="true"></span>
          <span class="tm-copy">
            <span class="tm-coord">${d.coord}</span>
            <span class="tm-title">${d.title}</span>
          </span>
        `;
        tm.addEventListener("mouseenter", () => {
          if (sceneController) sceneController.setTargetHover(d.id);
          setCanopyReadout(d);
        });
        tm.addEventListener("mouseleave", () => {
          if (sceneController) sceneController.setTargetHover(null);
          setCanopyReadout(null);
        });
        tm.addEventListener("focus", () => setCanopyReadout(d));
        tm.addEventListener("blur", () => setCanopyReadout(null));
        tm.addEventListener("click", () => initiateTravel(d.id));
        canopyTargets.appendChild(tm);
      }
    });

    const worldApp = document.getElementById("world-app");
    const bridgeStage = document.getElementById("bridge-stage");
    const bridgeVideo = document.getElementById("bridge-video");
    const bridgeLoopVideo = document.getElementById("bridge-video-loop");
    const bridgeLiveFx = document.getElementById("bridge-live-fx");
    const bridgeApproachBar = document.getElementById("bridge-approach-bar");
    const canopyActions = document.getElementById("canopy-actions");
    const canopyReadout = document.getElementById("canopy-readout");
    const replayApproachBtn = document.getElementById("replay-approach-btn");
    let hoveredHoloDest = null;

    function syncBodyMode(nextMode) {
      document.body.classList.toggle("mode-bridge", nextMode === "bridge");
      document.body.classList.toggle("mode-cruise", nextMode === "cruise");
      document.body.classList.toggle("is-warping", nextMode === "traveling");
      document.body.classList.toggle("is-docked", nextMode === "docked");
    }

    function hexToRgba(hex, alpha) {
      const clean = (hex || "").replace("#", "");
      if (clean.length !== 6) return `rgba(44, 232, 245, ${alpha})`;
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    function setCanopyReadout(dest) {
      hoveredHoloDest = dest || null;
      if (bridgeStage) {
        bridgeStage.style.setProperty(
          "--bridge-accent",
          dest ? hexToRgba(dest.accent, 0.28) : "rgba(140, 246, 255, 0.2)"
        );
      }
      if (!canopyReadout) return;
      canopyReadout.classList.toggle("is-active", Boolean(dest));
      const tag = canopyReadout.querySelector(".cr-tag");
      const title = canopyReadout.querySelector(".cr-title");
      const sub = canopyReadout.querySelector(".cr-sub");
      if (!tag || !title || !sub) return;
      if (dest) {
        tag.textContent = `${dest.coord} // ${dest.classification}`;
        title.textContent = dest.title;
        sub.textContent = `${dest.subtitle} · Click to engage warp`;
      } else {
        tag.textContent = "HOLOGRAM NAV ARMED";
        title.textContent = "SELECT AN ORBITAL NODE";
        sub.textContent = "Hover hologram node to lock sector telemetry";
      }
    }

    function playBridgeApproach(fromStart) {
      if (!bridgeVideo || reducedMotion) return;
      try {
        bridgeVideo.classList.remove("is-loop-handed-off");
        if (bridgeLoopVideo && !bridgeLoopVideo.paused) {
          bridgeLoopVideo.pause();
        }
        if (fromStart) bridgeVideo.currentTime = 0;
        const promise = bridgeVideo.play();
        if (promise && typeof promise.catch === "function") {
          promise.catch(() => {});
        }
      } catch (_err) {
        /* Poster frame handles environments that restrict autoplay */
      }
    }

    if (bridgeVideo) {
      bridgeVideo.loop = false;
      if (bridgeLoopVideo) {
        bridgeLoopVideo.loop = false;
        bridgeLoopVideo.pause();
      }
      if (reducedMotion) {
        bridgeVideo.removeAttribute("autoplay");
        bridgeVideo.pause();
        if (bridgeApproachBar) bridgeApproachBar.style.width = "100%";
      } else {
        bridgeVideo.addEventListener("timeupdate", () => {
          if (bridgeApproachBar && bridgeVideo.duration) {
            const ratio = Math.min(100, Math.round((bridgeVideo.currentTime / bridgeVideo.duration) * 100));
            bridgeApproachBar.style.width = `${ratio}%`;
          }
          if (mode === "bridge" && bridgeVideo.currentTime >= 5.2) {
            returnToCockpit();
          }
        });
        bridgeVideo.addEventListener("ended", () => {
          if (bridgeApproachBar) bridgeApproachBar.style.width = "100%";
          if (Number.isFinite(bridgeVideo.duration) && bridgeVideo.duration > 0.25) {
            bridgeVideo.currentTime = Math.max(0, bridgeVideo.duration - 0.12);
          }
          bridgeVideo.pause();
        });
      }
    }

    // 60fps Live Windshield Starlight Drift + Rotating Hologram Telemetry Arcs
    if (bridgeLiveFx && !reducedMotion) {
      const fxCtx = bridgeLiveFx.getContext("2d");
      const fxCoords = {
        house: [0.385, 0.352],
        lab: [0.532, 0.312],
        city: [0.605, 0.355],
        music: [0.658, 0.418],
        garden: [0.415, 0.555],
        gate: [0.582, 0.578],
      };
      const motes = Array.from({ length: 84 }, () => ({
        a: Math.random() * Math.PI * 2,
        d: 0.04 + Math.random() * 0.42,
        s: 0.0005 + Math.random() * 0.0014,
        r: 0.6 + Math.random() * 1.4,
        alpha: 0.16 + Math.random() * 0.5,
      }));
      let fxWidth = 0;
      let fxHeight = 0;
      let lastTs = 0;

      const resizeLiveFx = () => {
        if (!bridgeLiveFx) return;
        const dpr = Math.min(2.5, global.devicePixelRatio || 1);
        fxWidth = Math.max(320, bridgeLiveFx.clientWidth || global.innerWidth);
        fxHeight = Math.max(180, bridgeLiveFx.clientHeight || global.innerHeight);
        bridgeLiveFx.width = Math.round(fxWidth * dpr);
        bridgeLiveFx.height = Math.round(fxHeight * dpr);
        if (fxCtx) fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      resizeLiveFx();
      global.addEventListener("resize", resizeLiveFx);

      const renderLiveFx = (ts) => {
        global.requestAnimationFrame(renderLiveFx);
        if (!fxCtx || (mode !== "bridge" && mode !== "cruise")) return;
        const dt = Math.min(50, lastTs ? ts - lastTs : 16);
        lastTs = ts;
        const t = ts * 0.001;

        fxCtx.clearRect(0, 0, fxWidth, fxHeight);
        const cx = fxWidth * 0.5;
        const cy = fxHeight * 0.47;

        // Subtle live starlight drifting outward inside panoramic windshield band
        const boost = hoveredHoloDest ? 2.1 : 1;
        motes.forEach((m) => {
          m.d += m.s * boost * (dt * 0.06);
          if (m.d > 0.52) m.d = 0.03;
          const x = cx + Math.cos(m.a) * m.d * fxWidth;
          const y = cy * 0.72 + Math.sin(m.a) * m.d * fxHeight * 0.66;
          if (y > fxHeight * 0.55 || y < fxHeight * 0.06) return;
          const fade = Math.min(1, (m.d - 0.03) * 8) * (1 - Math.max(0, (m.d - 0.38) * 6));
          fxCtx.fillStyle = `rgba(182, 249, 255, ${(m.alpha * fade).toFixed(3)})`;
          fxCtx.beginPath();
          fxCtx.arc(x, y, m.r, 0, Math.PI * 2);
          fxCtx.fill();
        });

        // Subtle rotating vector rings over the ship's center holographic projection
        if (mode === "cruise") {
          const rx = fxWidth * 0.145;
          const ry = fxHeight * 0.068;
          fxCtx.save();
          fxCtx.translate(fxWidth * 0.5, fxHeight * 0.485);
          fxCtx.strokeStyle = "rgba(140, 246, 255, 0.24)";
          fxCtx.lineWidth = 1;
          fxCtx.setLineDash([10, 14]);
          fxCtx.lineDashOffset = -t * 18;
          fxCtx.beginPath();
          fxCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          fxCtx.stroke();

          fxCtx.strokeStyle = "rgba(245, 166, 91, 0.22)";
          fxCtx.setLineDash([5, 19]);
          fxCtx.lineDashOffset = t * 14;
          fxCtx.beginPath();
          fxCtx.ellipse(0, 0, rx * 0.74, ry * 0.74, 0, 0, Math.PI * 2);
          fxCtx.stroke();
          fxCtx.restore();

          // Live targeting beam from holographic emitter to hovered beacon
          if (hoveredHoloDest && fxCoords[hoveredHoloDest.id]) {
            const [txRatio, tyRatio] = fxCoords[hoveredHoloDest.id];
            const tx = fxWidth * txRatio;
            const ty = fxHeight * tyRatio;
            const ex = fxWidth * 0.5;
            const ey = fxHeight * 0.59;
            fxCtx.save();
            fxCtx.strokeStyle = "rgba(140, 246, 255, 0.55)";
            fxCtx.lineWidth = 1.25;
            fxCtx.setLineDash([4, 6]);
            fxCtx.lineDashOffset = -t * 28;
            fxCtx.beginPath();
            fxCtx.moveTo(ex, ey);
            fxCtx.lineTo(tx, ty);
            fxCtx.stroke();
            fxCtx.restore();
          }
        }
      };

      global.requestAnimationFrame(renderLiveFx);
    }

    // Subtle live cockpit instrument drift when cruising in cinema mode
    if (!reducedMotion) {
      global.setInterval(() => {
        if (mode !== "bridge" && mode !== "cruise") return;
        const now = Date.now() * 0.001;
        if (telVel) telVel.textContent = (0.08 + Math.sin(now * 0.9) * 0.02 + (hoveredHoloDest ? 0.04 : 0)).toFixed(2) + "c";
        if (telHdg) telHdg.textContent = (180 + Math.sin(now * 0.45) * 0.8).toFixed(1) + "\u00b0";
        if (telPitch) telPitch.textContent = (Math.cos(now * 0.6) * 0.4).toFixed(1) + "\u00b0";
      }, 420);
    }

    if (replayApproachBtn) {
      replayApproachBtn.addEventListener("click", () => {
        playBridgeApproach(true);
      });
    }

    if (worldApp && !reducedMotion) {
      let parallaxRaf = 0;
      global.addEventListener("mousemove", (event) => {
        if (mode !== "bridge" && mode !== "cruise") return;
        if (parallaxRaf) return;
        parallaxRaf = global.requestAnimationFrame(() => {
          parallaxRaf = 0;
          const nx = Math.round((event.clientX / Math.max(1, global.innerWidth) - 0.5) * -8);
          const ny = Math.round((event.clientY / Math.max(1, global.innerHeight) - 0.5) * -6);
          worldApp.style.setProperty("--px", `${nx}px`);
          worldApp.style.setProperty("--py", `${ny}px`);
        });
      });
    }

    function setCreatorSurfaceActive(isActive) {
      document.body.classList.toggle("is-creator-surface", Boolean(isActive));
    }

    function setLabSurfaceActive(isActive) {
      document.body.classList.toggle("is-lab-surface", Boolean(isActive));
      if (!isActive) {
        stopLabAmbience(true);
      }
    }

    function showBridgeWelcome() {
      ++travelVideoToken;
      hideTravelVideo();
      setCreatorSurfaceActive(false);
      setLabSurfaceActive(false);
      mode = "bridge";
      activeDestId = null;
      syncBodyMode(mode);
      if (sceneController) sceneController.returnToCruise();
      if (threshold) threshold.classList.remove("is-hidden");
      if (canopyTargets) canopyTargets.hidden = true;
      if (canopyActions) canopyActions.hidden = true;
      if (locationStage) locationStage.hidden = true;
      if (returnWorldBtn) returnWorldBtn.hidden = true;
      if (warpBanner) warpBanner.hidden = true;
      setCanopyReadout(null);
      playBridgeApproach(true);
      updateMissionHud("BRIDGE STANDBY", false);
      updateProgressHud();
    }

    function returnToCockpit() {
      ++travelVideoToken;
      hideTravelVideo();
      setCreatorSurfaceActive(false);
      setLabSurfaceActive(false);
      mode = "cruise";
      activeDestId = null;
      syncBodyMode(mode);
      if (navSwitchBay) navSwitchBay.classList.remove("is-open");
      if (mobileNavToggle) mobileNavToggle.setAttribute("aria-expanded", "false");
      if (threshold) threshold.classList.add("is-hidden");
      if (locationStage) locationStage.hidden = true;
      if (warpBanner) warpBanner.hidden = true;
      if (returnWorldBtn) returnWorldBtn.hidden = true;
      if (canopyTargets) canopyTargets.hidden = false;
      if (canopyActions) canopyActions.hidden = false;
      if (sceneController) sceneController.returnToCruise();
      setCanopyReadout(null);
      updateMissionHud("CRUISE FLIGHT", false);
      updateProgressHud();
    }

    const travelVideoStage = document.getElementById("travel-video-stage");
    const travelVideo = document.getElementById("travel-video");
    const travelVideoNext = document.getElementById("travel-video-next");
    const travelVideoPhase = document.getElementById("travel-video-phase");
    const travelVideoDestination = document.getElementById("travel-video-destination");
    const travelAudioMuteBtn = document.getElementById("travel-audio-mute");
    const travelAudioVolSlider = document.getElementById("travel-audio-vol");
    const travelAudioPct = document.getElementById("travel-audio-pct");
    const skipTravelBtn = document.getElementById("skip-travel-btn");
    const creatorDestEl = document.getElementById("dest-house");
    const creatorSurfaceBg = document.getElementById("creator-surface-bg");
    const labSurfaceBg = document.getElementById("lab-surface-bg");
    const labAmbienceAudio = document.getElementById("lab-ambience-audio");
    const labAmbienceToggleBtn = document.getElementById("lab-ambience-toggle");
    const creatorEmberFx = document.getElementById("creator-ember-fx");
    const creatorViewToggle = document.getElementById("creator-view-toggle");
    const replayCreatorDescentBtn = document.getElementById("replay-creator-descent-btn");
    const replayLabFlightBtn = document.getElementById("replay-lab-flight-btn");

    // Pre-decode destination surface background images & preload calm facility room tone
    function preloadDestinationBackground(el, fallbackSrc) {
      const src = (el && el.getAttribute("src")) || fallbackSrc;
      const img = new global.Image();
      img.src = src;
      if (typeof img.decode === "function") {
        img.decode().catch(() => {});
      }
    }
    preloadDestinationBackground(creatorSurfaceBg, "assets/world/creator-planet-bg.jpg?v=20261223a");
    preloadDestinationBackground(labSurfaceBg, "assets/world/code-lab.jpg");
    if (labAmbienceAudio && typeof labAmbienceAudio.load === "function") {
      labAmbienceAudio.volume = 0;
      labAmbienceAudio.load();
    }

    // Independent Cinema & Facility Sound Controller (does not interrupt #audio-widget)
    let cinemaVolume = 0.85;
    let cinemaMuted = false;
    let cinemaAutoplayMuted = false;
    let activeClipLayer = 0; // 0 = travelVideo, 1 = travelVideoNext
    let audioFadeRaf = 0;
    let ambienceFadeRaf = 0;
    try {
      const savedVol = parseFloat(global.localStorage.getItem("sunanda_cinema_vol"));
      if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
        cinemaVolume = savedVol;
      }
      cinemaMuted = global.localStorage.getItem("sunanda_cinema_muted") === "1";
    } catch (_err) {
      /* Storage unavailable */
    }

    function effectiveMuted() {
      return cinemaMuted || cinemaAutoplayMuted || cinemaVolume <= 0.005;
    }

    function syncCinemaAudioUi() {
      const isMuted = effectiveMuted();
      const pct = Math.round(cinemaVolume * 100);
      if (travelAudioVolSlider) travelAudioVolSlider.value = String(pct);
      if (travelAudioPct) travelAudioPct.textContent = isMuted ? "MUTE" : `${pct}%`;
      if (travelAudioMuteBtn) {
        travelAudioMuteBtn.textContent = cinemaAutoplayMuted ? "TAP TO UNMUTE" : isMuted ? "MUTED" : "SOUND ON";
        travelAudioMuteBtn.classList.toggle("is-muted", isMuted);
        travelAudioMuteBtn.classList.toggle("is-autoplay-blocked", cinemaAutoplayMuted);
        travelAudioMuteBtn.setAttribute("aria-pressed", String(isMuted));
      }
      if (labAmbienceToggleBtn) {
        labAmbienceToggleBtn.textContent = isMuted ? "AMBIENCE: MUTED" : "AMBIENCE: ON";
        labAmbienceToggleBtn.classList.toggle("is-muted", isMuted);
        labAmbienceToggleBtn.setAttribute("aria-pressed", String(isMuted));
      }
    }

    function applyCinemaVolumeNow() {
      const isMuted = effectiveMuted();
      const targetVol = isMuted ? 0 : cinemaVolume;
      if (!audioFadeRaf) {
        if (travelVideo) {
          travelVideo.muted = isMuted;
          travelVideo.volume = activeClipLayer === 0 ? targetVol : 0;
        }
        if (travelVideoNext) {
          travelVideoNext.muted = isMuted;
          travelVideoNext.volume = activeClipLayer === 1 ? targetVol : 0;
        }
      }
      if (labAmbienceAudio && !ambienceFadeRaf) {
        labAmbienceAudio.muted = isMuted;
        labAmbienceAudio.volume = isMuted ? 0 : Math.min(0.68, cinemaVolume * 0.62);
      }
      syncCinemaAudioUi();
    }

    function stopAudioCrossfade() {
      if (audioFadeRaf) {
        global.cancelAnimationFrame(audioFadeRaf);
        audioFadeRaf = 0;
      }
    }

    function stopLabAmbience(fadeOut) {
      if (!labAmbienceAudio) return;
      if (ambienceFadeRaf) {
        global.cancelAnimationFrame(ambienceFadeRaf);
        ambienceFadeRaf = 0;
      }
      if (!fadeOut || labAmbienceAudio.paused) {
        labAmbienceAudio.pause();
        try {
          labAmbienceAudio.currentTime = 0;
        } catch (_err) {
          /* Ignore seek error before metadata */
        }
        labAmbienceAudio.volume = 0;
        return;
      }
      const startVol = labAmbienceAudio.volume;
      const startTs = global.performance.now();
      const durationMs = 240;
      const stepOut = (now) => {
        const p = Math.min(1, (now - startTs) / durationMs);
        labAmbienceAudio.volume = Math.max(0, startVol * (1 - p));
        if (p < 1) {
          ambienceFadeRaf = global.requestAnimationFrame(stepOut);
        } else {
          ambienceFadeRaf = 0;
          labAmbienceAudio.pause();
          try {
            labAmbienceAudio.currentTime = 0;
          } catch (_err) {
            /* Ignore seek error */
          }
        }
      };
      ambienceFadeRaf = global.requestAnimationFrame(stepOut);
    }

    function startLabAmbience() {
      if (!labAmbienceAudio || reducedMotion) return;
      if (ambienceFadeRaf) {
        global.cancelAnimationFrame(ambienceFadeRaf);
        ambienceFadeRaf = 0;
      }
      const isMuted = effectiveMuted();
      labAmbienceAudio.muted = isMuted;
      labAmbienceAudio.volume = 0;
      const runFadeIn = () => {
        const startTs = global.performance.now();
        const durationMs = 1150;
        const stepIn = (now) => {
          if (mode !== "docked" || activeDestId !== "lab") {
            ambienceFadeRaf = 0;
            return;
          }
          const mutedNow = effectiveMuted();
          const goal = mutedNow ? 0 : Math.min(0.68, cinemaVolume * 0.62);
          labAmbienceAudio.muted = mutedNow;
          const p = Math.min(1, (now - startTs) / durationMs);
          labAmbienceAudio.volume = goal * p;
          if (p < 1) {
            ambienceFadeRaf = global.requestAnimationFrame(stepIn);
          } else {
            ambienceFadeRaf = 0;
          }
        };
        ambienceFadeRaf = global.requestAnimationFrame(stepIn);
      };
      if (labAmbienceAudio.paused) {
        try {
          labAmbienceAudio.currentTime = 0;
        } catch (_err) {
          /* Ignore */
        }
        const p = labAmbienceAudio.play();
        if (p && typeof p.then === "function") {
          p.then(runFadeIn).catch(() => {
            cinemaAutoplayMuted = true;
            syncCinemaAudioUi();
          });
        } else {
          runFadeIn();
        }
      } else {
        runFadeIn();
      }
    }

    function toggleCinemaMute() {
      if (cinemaAutoplayMuted) {
        cinemaAutoplayMuted = false;
        cinemaMuted = false;
      } else {
        cinemaMuted = !cinemaMuted;
      }
      try {
        global.localStorage.setItem("sunanda_cinema_muted", cinemaMuted ? "1" : "0");
      } catch (_err) {
        /* Ignore */
      }
      applyCinemaVolumeNow();
      if (mode === "docked" && activeDestId === "lab" && !effectiveMuted() && labAmbienceAudio && labAmbienceAudio.paused) {
        startLabAmbience();
      }
    }

    function unlockAudioDuringGesture(destId) {
      if (destId !== "lab" || !labAmbienceAudio || effectiveMuted()) return;
      try {
        labAmbienceAudio.muted = false;
        labAmbienceAudio.volume = 0;
        const p = labAmbienceAudio.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            if (mode !== "docked" || activeDestId !== "lab") {
              labAmbienceAudio.pause();
              try {
                labAmbienceAudio.currentTime = 0;
              } catch (_err) {
                /* Ignore */
              }
            }
          }).catch(() => {});
        }
      } catch (_err) {
        /* Ignore unlock failures */
      }
    }

    if (travelVideoStage) {
      travelVideoStage.addEventListener("click", (event) => {
        if (!cinemaAutoplayMuted) return;
        if (event.target && event.target.closest && event.target.closest("button, input")) return;
        toggleCinemaMute();
      });
    }

    if (travelAudioMuteBtn) {
      travelAudioMuteBtn.addEventListener("click", toggleCinemaMute);
    }
    if (labAmbienceToggleBtn) {
      labAmbienceToggleBtn.addEventListener("click", toggleCinemaMute);
    }
    if (travelAudioVolSlider) {
      travelAudioVolSlider.addEventListener("input", () => {
        const val = Math.max(0, Math.min(100, Number(travelAudioVolSlider.value) || 0));
        cinemaVolume = val / 100;
        if (val > 0 && (cinemaMuted || cinemaAutoplayMuted)) {
          cinemaMuted = false;
          cinemaAutoplayMuted = false;
        }
        try {
          global.localStorage.setItem("sunanda_cinema_vol", cinemaVolume.toFixed(2));
          global.localStorage.setItem("sunanda_cinema_muted", cinemaMuted ? "1" : "0");
        } catch (_err) {
          /* Ignore */
        }
        applyCinemaVolumeNow();
      });
    }
    syncCinemaAudioUi();

    // Put the destination Google Flow video clips in assets/world/videos/.
    // Multi-clip destinations play sequentially with automatic preloading on #travel-video-next.
    const travelClips = {
      house: "assets/world/videos/creator-planet.mp4?v=20261223b",
      lab: [
        "assets/world/videos/code_station_1.mp4?v=20261226e",
        "assets/world/videos/code_station_part_2.mp4?v=20261226e",
      ],
      city: "assets/world/videos/project-planet.mp4",
      music: "assets/world/videos/music-satellite.mp4",
      garden: "assets/world/videos/dream-planet.mp4",
      gate: "assets/world/videos/communication-station.mp4",
    };

    let travelVideoToken = 0;
    let activeTravelDest = null;
    let handoffTimerId = 0;

    function resetVideoEl(vid, releaseSource) {
      if (!vid) return;
      vid.ontimeupdate = null;
      vid.onended = null;
      vid.onerror = null;
      vid.oncanplay = null;
      vid.pause();
      vid.volume = 0;
      if (releaseSource) {
        vid.removeAttribute("src");
        vid.load();
      }
    }

    function hideTravelVideo() {
      stopAudioCrossfade();
      if (handoffTimerId) {
        global.clearTimeout(handoffTimerId);
        handoffTimerId = 0;
      }
      document.body.classList.remove("is-video-transit");
      if (!travelVideoStage) return;
      resetVideoEl(travelVideo, true);
      if (travelVideoNext) {
        travelVideoNext.classList.remove("is-visible");
        resetVideoEl(travelVideoNext, true);
      }
      travelVideoStage.classList.remove("is-handoff-out", "is-settled", "is-lab-handoff");
      travelVideoStage.hidden = true;
      activeTravelDest = null;
      activeClipLayer = 0;
    }

    function playVideoWithAutoplayFallback(vid, token, onFail) {
      if (!vid) return;
      const attemptPlay = () => {
        if (token !== travelVideoToken) return;
        const p = vid.play();
        if (p && typeof p.catch === "function") {
          p.catch((err) => {
            if (token !== travelVideoToken) return;
            const errName = err && err.name;
            if (errName === "AbortError") {
              vid.oncanplay = () => {
                vid.oncanplay = null;
                if (token !== travelVideoToken) return;
                const retryAbort = vid.play();
                if (retryAbort && typeof retryAbort.catch === "function") {
                  retryAbort.catch(() => {});
                }
              };
              return;
            }
            if (!vid.muted && (errName === "NotAllowedError" || errName === "SecurityError")) {
              vid.muted = true;
              vid.volume = 0;
              cinemaAutoplayMuted = true;
              syncCinemaAudioUi();
              const retry = vid.play();
              if (retry && typeof retry.catch === "function") {
                retry.catch(onFail);
              }
              return;
            }
            onFail();
          });
        }
      };
      attemptPlay();
    }

    function finishSurfaceHandoff(dest, token) {
      if (travelVideo) travelVideo.pause();
      if (travelVideoNext) travelVideoNext.pause();
      openDockedVisor(dest);
      document.body.classList.remove("is-video-transit");
      if (!travelVideoStage) return;
      const isLab = dest && dest.id === "lab";
      travelVideoStage.classList.toggle("is-lab-handoff", isLab);
      global.requestAnimationFrame(() => {
        if (token !== travelVideoToken) return;
        travelVideoStage.classList.add("is-handoff-out");
        handoffTimerId = global.setTimeout(() => {
          handoffTimerId = 0;
          if (token === travelVideoToken) hideTravelVideo();
        }, isLab ? 1380 : 520);
      });
    }

    if (skipTravelBtn) {
      skipTravelBtn.addEventListener("click", () => {
        if (!activeTravelDest) return;
        const dest = activeTravelDest;
        const token = ++travelVideoToken;
        if (dest.id === "house" || dest.id === "lab") {
          finishSurfaceHandoff(dest, token);
        } else {
          hideTravelVideo();
          openDockedVisor(dest);
        }
      });
    }

    function updateClipPhaseHud(destId, clipIndex, currentTime) {
      if (!travelVideoPhase || !travelVideoStage) return;
      if (destId === "house") {
        if (currentTime >= 9.9) {
          travelVideoPhase.textContent = "TOUCHDOWN LOCKED // LANDING PAD H-01";
          travelVideoStage.classList.add("is-settled");
        } else if (currentTime >= 7.9) {
          travelVideoPhase.textContent = "FINAL APPROACH // LANDING PAD H-01";
        } else if (currentTime >= 4.2) {
          travelVideoPhase.textContent = "THERMAL ATMOSPHERIC PLUNGE";
        } else {
          travelVideoPhase.textContent = "ORBITAL APPROACH // SEC-01";
        }
        return;
      }
      if (destId === "lab") {
        if (clipIndex === 0) {
          if (currentTime >= 11.5) {
            travelVideoPhase.textContent = "03 // DIGITAL CITY ENTRY · TRANSIT VECTOR";
          } else if (currentTime >= 6.0) {
            travelVideoPhase.textContent = "02 // PLANET APPROACH · ORBITAL RINGS";
          } else {
            travelVideoPhase.textContent = "01 // PLANET DISCOVERY · CYBERNETIC WORLD";
          }
        } else {
          if (currentTime >= 18.8) {
            travelVideoStage.classList.add("is-settled");
          }
          if (currentTime >= 12.5) {
            travelVideoPhase.textContent = "05 // FINAL LANDING · CODE STATION DOCK";
          } else if (currentTime >= 5.5) {
            travelVideoPhase.textContent = "04 // TECHNOLOGY COMPLEX · AI & CYBER LABS";
          } else {
            travelVideoPhase.textContent = "03 // DIGITAL CITY · TOWER CORRIDOR";
          }
        }
      }
    }

    function playDestinationClip(dest, token) {
      const rawClip = travelClips[dest.id];
      const clips = Array.isArray(rawClip) ? rawClip : rawClip ? [rawClip] : [];
      if (!travelVideoStage || !travelVideo || !clips.length || reducedMotion) return false;

      if (handoffTimerId) {
        global.clearTimeout(handoffTimerId);
        handoffTimerId = 0;
      }
      activeTravelDest = dest;
      if (dest.id === "house") {
        preloadDestinationBackground(creatorSurfaceBg, "assets/world/creator-planet-bg.jpg?v=20261223a");
      } else if (dest.id === "lab") {
        preloadDestinationBackground(labSurfaceBg, "assets/world/code-lab.jpg");
      }

      document.body.classList.add("is-video-transit");
      travelVideoStage.classList.remove("is-handoff-out", "is-settled", "is-lab-handoff");
      travelVideoStage.hidden = false;
      travelVideoStage.setAttribute("aria-hidden", "false");
      travelVideoDestination.textContent = dest.title;
      updateClipPhaseHud(dest.id, 0, 0);
      if (dest.id !== "house" && dest.id !== "lab") {
        travelVideoPhase.textContent = "WARP TRANSIT";
      }

      resetVideoEl(travelVideo, false);
      if (travelVideoNext) {
        travelVideoNext.classList.remove("is-visible");
        resetVideoEl(travelVideoNext, clips.length < 2);
      }

      const fallbackToScene = () => {
        if (token !== travelVideoToken) return;
        hideTravelVideo();
        runFallbackTravel(dest);
      };

      activeClipLayer = 0;
      const startMuted = effectiveMuted();
      travelVideo.muted = startMuted;
      travelVideo.volume = startMuted ? 0 : cinemaVolume;
      travelVideo.loop = false;
      travelVideo.src = clips[0];

      // Preload and gesture-unlock second clip on #travel-video-next so Clip 2 keeps full unmuted audio at t=20s
      let switchedToSecond = false;
      if (clips.length > 1 && travelVideoNext) {
        travelVideoNext.muted = startMuted;
        travelVideoNext.volume = 0;
        travelVideoNext.loop = false;
        travelVideoNext.src = clips[1];
        const primeNext = travelVideoNext.play();
        if (primeNext && typeof primeNext.then === "function") {
          primeNext
            .then(() => {
              if (token === travelVideoToken && !switchedToSecond && travelVideoNext) {
                travelVideoNext.pause();
                try {
                  travelVideoNext.currentTime = 0;
                } catch (_err) {
                  /* Ignore seek error before metadata */
                }
              }
            })
            .catch(() => {
              /* Fallback handled at handoff if browser defers load */
            });
        }
      }

      const handoffToSecondClip = () => {
        if (switchedToSecond || token !== travelVideoToken || !travelVideoNext || clips.length < 2) return;
        switchedToSecond = true;
        activeClipLayer = 1;
        travelVideo.ontimeupdate = null;
        travelVideo.onended = null;

        travelVideoNext.ontimeupdate = () => {
          if (token !== travelVideoToken) return;
          updateClipPhaseHud(dest.id, 1, travelVideoNext.currentTime);
        };
        travelVideoNext.onended = () => {
          if (token !== travelVideoToken) return;
          if (dest.id === "house" || dest.id === "lab") {
            finishSurfaceHandoff(dest, token);
          } else {
            hideTravelVideo();
            openDockedVisor(dest);
          }
        };
        travelVideoNext.onerror = fallbackToScene;

        let revealed = false;
        const revealVisualNext = () => {
          if (revealed || token !== travelVideoToken || !travelVideoNext) return;
          revealed = true;
          travelVideoNext.classList.add("is-visible");
        };

        if (typeof travelVideoNext.requestVideoFrameCallback === "function") {
          travelVideoNext.requestVideoFrameCallback(revealVisualNext);
        } else {
          global.requestAnimationFrame(revealVisualNext);
        }
        global.setTimeout(revealVisualNext, 90);

        stopAudioCrossfade();
        const mutedNow = effectiveMuted();
        travelVideoNext.muted = mutedNow;
        playVideoWithAutoplayFallback(travelVideoNext, token, fallbackToScene);

        const startFrom = travelVideo ? travelVideo.volume : 0;
        const fadeStart = global.performance.now();
        const fadeMs = 160;
        const stepCrossfade = (now) => {
          if (token !== travelVideoToken) {
            audioFadeRaf = 0;
            return;
          }
          const curMuted = effectiveMuted();
          const goalVol = curMuted ? 0 : cinemaVolume;
          const p = Math.min(1, (now - fadeStart) / fadeMs);
          if (travelVideo) travelVideo.volume = Math.max(0, startFrom * (1 - p));
          if (travelVideoNext && !travelVideoNext.muted) {
            travelVideoNext.volume = goalVol * p;
          }
          if (p < 1) {
            audioFadeRaf = global.requestAnimationFrame(stepCrossfade);
          } else {
            audioFadeRaf = 0;
            if (travelVideoNext) {
              travelVideoNext.muted = curMuted;
              travelVideoNext.volume = goalVol;
            }
            if (travelVideo) {
              travelVideo.volume = 0;
              travelVideo.pause();
            }
          }
        };
        audioFadeRaf = global.requestAnimationFrame(stepCrossfade);
      };

      travelVideo.ontimeupdate = () => {
        if (token !== travelVideoToken) return;
        updateClipPhaseHud(dest.id, 0, travelVideo.currentTime);
        if (
          clips.length > 1 &&
          travelVideoNext &&
          !switchedToSecond &&
          Number.isFinite(travelVideo.duration) &&
          travelVideo.duration > 1.2 &&
          travelVideo.currentTime >= travelVideo.duration - 0.1 &&
          travelVideoNext.readyState >= 3
        ) {
          handoffToSecondClip();
        }
      };

      travelVideo.onerror = fallbackToScene;
      travelVideo.onended = () => {
        if (token !== travelVideoToken) return;
        if (clips.length > 1 && travelVideoNext && !switchedToSecond) {
          handoffToSecondClip();
          return;
        }
        if (dest.id === "house" || dest.id === "lab") {
          finishSurfaceHandoff(dest, token);
        } else {
          hideTravelVideo();
          openDockedVisor(dest);
        }
      };

      playVideoWithAutoplayFallback(travelVideo, token, fallbackToScene);
      return true;
    }

    function runFallbackTravel(dest) {
      if (!sceneController) {
        openDockedVisor(dest);
        return;
      }
      sceneController.travelTo(
        dest.id,
        (phase, targetDest) => {
          if (warpDestTitle) warpDestTitle.textContent = targetDest.title;
          if (phase === "accelerating") {
            if (warpBanner) warpBanner.hidden = false;
            if (warpPhaseTag) warpPhaseTag.textContent = "WARP DRIVE ENGAGED";
            if (warpDestSub) warpDestSub.textContent = `Accelerating toward ${targetDest.coord}...`;
            updateMissionHud(`WARP: ${targetDest.switchLabel}`, true);
          } else if (phase === "docking") {
            if (warpBanner) warpBanner.hidden = false;
            if (warpPhaseTag) warpPhaseTag.textContent = "DOCKING MANEUVER";
            if (warpDestSub) warpDestSub.textContent = `Matching orbital velocity with ${targetDest.title}...`;
            updateMissionHud(`DOCKING: ${targetDest.title}...`, true);
          } else if (phase === "docked" && warpBanner) {
            warpBanner.hidden = true;
          }
        },
        (targetDest) => openDockedVisor(targetDest)
      );
    }

    function initiateTravel(destId) {
      const dest = destinations.find((d) => d.id === destId);
      if (!dest) return;
      if (navSwitchBay) navSwitchBay.classList.remove("is-open");
      if (mobileNavToggle) mobileNavToggle.setAttribute("aria-expanded", "false");

      setCreatorSurfaceActive(false);
      setLabSurfaceActive(false);
      mode = "traveling";
      activeDestId = dest.id;
      syncBodyMode(mode);
      if (threshold) threshold.classList.add("is-hidden");
      if (canopyTargets) canopyTargets.hidden = true;
      if (canopyActions) canopyActions.hidden = true;
      if (locationStage) locationStage.hidden = true;
      if (returnWorldBtn) returnWorldBtn.hidden = true;
      if (warpBanner) warpBanner.hidden = true;
      updateProgressHud();
      updateMissionHud(`WARP: ${dest.switchLabel}`, true);

      const token = ++travelVideoToken;
      unlockAudioDuringGesture(dest.id);
      const hasClip = playDestinationClip(dest, token);
      if (!hasClip) runFallbackTravel(dest);
    }

    function openDockedVisor(dest) {
      mode = "docked";
      activeDestId = dest.id;
      syncBodyMode(mode);
      setCreatorSurfaceActive(dest.id === "house");
      setLabSurfaceActive(dest.id === "lab");
      if (dest.id === "lab") {
        startLabAmbience();
      } else {
        stopLabAmbience(true);
      }
      discoveredSet.add(dest.id);
      if (warpBanner) warpBanner.hidden = true;
      if (canopyTargets) canopyTargets.hidden = true;
      if (canopyActions) canopyActions.hidden = true;
      if (returnWorldBtn) returnWorldBtn.hidden = dest.id === "house";

      if (locationStage) {
        locationStage.hidden = false;
        locationStage.scrollTop = 0;
      }
      document.querySelectorAll(".dest-view").forEach((view) => {
        view.hidden = view.id !== `dest-${dest.id}`;
      });
      updateMissionHud(
        dest.id === "house" ? "SURFACE // PAD H-01 CREATOR PLANET" : `DOCKED // ${dest.title}`,
        false
      );
      updateProgressHud();
    }

    if (creatorViewToggle && creatorDestEl) {
      creatorViewToggle.addEventListener("click", () => {
        const next = !creatorDestEl.classList.contains("is-vista-only");
        creatorDestEl.classList.toggle("is-vista-only", next);
        creatorViewToggle.setAttribute("aria-pressed", String(next));
        creatorViewToggle.textContent = next ? "SHOW UI" : "HIDE UI";
      });
    }

    if (replayCreatorDescentBtn) {
      replayCreatorDescentBtn.addEventListener("click", () => initiateTravel("house"));
    }

    if (replayLabFlightBtn) {
      replayLabFlightBtn.addEventListener("click", () => initiateTravel("lab"));
    }

    // Subtle sunlit volcanic ember motes on Creator Planet surface
    if (creatorEmberFx && !reducedMotion) {
      const eCtx = creatorEmberFx.getContext("2d");
      const embers = Array.from({ length: 42 }, () => ({
        x: Math.random(),
        y: Math.random(),
        vy: 0.015 + Math.random() * 0.032,
        vx: (Math.random() - 0.5) * 0.008,
        r: 0.8 + Math.random() * 1.6,
        alpha: 0.18 + Math.random() * 0.45,
      }));
      let eW = 0;
      let eH = 0;
      let lastEmberTs = 0;
      const resizeEmbers = () => {
        const dpr = Math.min(2, global.devicePixelRatio || 1);
        eW = Math.max(320, creatorEmberFx.clientWidth || global.innerWidth);
        eH = Math.max(180, creatorEmberFx.clientHeight || global.innerHeight);
        creatorEmberFx.width = Math.round(eW * dpr);
        creatorEmberFx.height = Math.round(eH * dpr);
        if (eCtx) eCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resizeEmbers();
      global.addEventListener("resize", resizeEmbers);
      const tickEmbers = (ts) => {
        global.requestAnimationFrame(tickEmbers);
        if (!eCtx || mode !== "docked" || activeDestId !== "house") return;
        const dt = Math.min(0.05, lastEmberTs ? (ts - lastEmberTs) * 0.001 : 0.016);
        lastEmberTs = ts;
        eCtx.clearRect(0, 0, eW, eH);
        embers.forEach((em) => {
          em.y -= em.vy * dt;
          em.x += em.vx * dt;
          if (em.y < -0.02) {
            em.y = 1.02;
            em.x = Math.random();
          }
          eCtx.fillStyle = `rgba(255, 198, 132, ${em.alpha.toFixed(2)})`;
          eCtx.beginPath();
          eCtx.arc(em.x * eW, em.y * eH, em.r, 0, Math.PI * 2);
          eCtx.fill();
        });
      };
      global.requestAnimationFrame(tickEmbers);
    }

    syncBodyMode(mode);

    if (enterBtn) enterBtn.addEventListener("click", returnToCockpit);
    if (returnWorldBtn) returnWorldBtn.addEventListener("click", returnToCockpit);
    if (topLogoBtn) topLogoBtn.addEventListener("click", showBridgeWelcome);

    document.querySelectorAll("[data-return-hub]").forEach((btn) => {
      btn.addEventListener("click", returnToCockpit);
    });

    if (mobileNavToggle && navSwitchBay) {
      mobileNavToggle.addEventListener("click", () => {
        const next = !navSwitchBay.classList.contains("is-open");
        navSwitchBay.classList.toggle("is-open", next);
        mobileNavToggle.setAttribute("aria-expanded", String(next));
      });
    }

    global.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && mode === "docked") {
        returnToCockpit();
      }
    });

    if (global.SUNANDA_WORLD_AUDIO) {
      global.SUNANDA_WORLD_AUDIO.init();
    }

    if (global.SUNANDA_REALMS) {
      global.SUNANDA_REALMS.init({
        onNoteOpened(secretId) {
          secretsSet.add(secretId);
          updateProgressHud();
        },
        onAuraChange(speed) {
          if (sceneController && sceneController.setSpeedMultiplier) {
            sceneController.setSpeedMultiplier(speed);
          }
        },
      });
    }

    if (global.SUNANDA_CREATOR_WORLD) {
      global.SUNANDA_CREATOR_WORLD.init({
        onTelemetry(label) {
          if (mode === "docked" && activeDestId === "house" && label) {
            updateMissionHud(label, false);
          }
        },
      });
    }

    updateProgressHud();

    if (loader) {
      const BOOT_MESSAGES = [
        "SYSTEM WAKE-UP",
        "COCKPIT INITIALIZATION",
        "NAVIGATION SYNCHRONIZATION",
        "DESTINATION SYSTEMS ONLINE",
        "ALL SYSTEMS READY",
      ];
      if (loaderRendererHint && sceneController) {
        loaderRendererHint.textContent = sceneController.modeLabel;
      }

      const withCap = (promise, ms) =>
        new Promise((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            resolve();
          };
          const timer = global.setTimeout(finish, ms);
          Promise.resolve(promise)
            .then(() => {
              global.clearTimeout(timer);
              finish();
            })
            .catch(() => {
              global.clearTimeout(timer);
              finish();
            });
        });

      const waitImageReady = (src) =>
        new Promise((resolve) => {
          const img = new global.Image();
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = src;
        });

      const waitBridgeVideoReady = () =>
        new Promise((resolve) => {
          if (!bridgeVideo || reducedMotion) {
            resolve();
            return;
          }
          if (bridgeVideo.readyState >= 2) {
            resolve();
            return;
          }
          const done = () => {
            bridgeVideo.removeEventListener("loadeddata", done);
            bridgeVideo.removeEventListener("canplay", done);
            bridgeVideo.removeEventListener("error", done);
            resolve();
          };
          bridgeVideo.addEventListener("loadeddata", done, { once: true });
          bridgeVideo.addEventListener("canplay", done, { once: true });
          bridgeVideo.addEventListener("error", done, { once: true });
        });

      if (reducedMotion) {
        if (loaderFill) loaderFill.style.width = "100%";
        if (loaderPct) loaderPct.textContent = "100%";
        if (loaderArc) loaderArc.style.strokeDashoffset = "0";
        if (loaderStatusMsg) loaderStatusMsg.textContent = BOOT_MESSAGES[4];
        loaderStageEls.forEach((node) => node.classList.add("is-complete"));
        loader.classList.add("is-ready", "is-done");
      } else {
        // Subtle deep-space starfield canvas with forward warp drift
        let starRaf = 0;
        let starStopped = false;
        if (loaderStarfield) {
          const sCtx = loaderStarfield.getContext("2d");
          const stars = Array.from({ length: 120 }, () => ({
            x: (Math.random() - 0.5) * 2,
            y: (Math.random() - 0.5) * 2,
            z: 0.15 + Math.random() * 0.85,
            hue: Math.random() > 0.82 ? "255,95,120" : "180,235,255",
          }));
          let sw = 0;
          let sh = 0;
          const sizeStarfield = () => {
            const dpr = Math.min(2, global.devicePixelRatio || 1);
            sw = Math.max(320, global.innerWidth);
            sh = Math.max(200, global.innerHeight);
            loaderStarfield.width = Math.round(sw * dpr);
            loaderStarfield.height = Math.round(sh * dpr);
            if (sCtx) sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          };
          sizeStarfield();
          global.addEventListener("resize", sizeStarfield);
          const tickStars = () => {
            if (starStopped || !sCtx) return;
            sCtx.clearRect(0, 0, sw, sh);
            const cx = sw * 0.5;
            const cy = sh * 0.5;
            stars.forEach((st) => {
              st.z -= 0.0028;
              if (st.z <= 0.05) {
                st.x = (Math.random() - 0.5) * 2;
                st.y = (Math.random() - 0.5) * 2;
                st.z = 1;
              }
              const px = cx + (st.x / st.z) * (sw * 0.36);
              const py = cy + (st.y / st.z) * (sh * 0.36);
              if (px < -10 || px > sw + 10 || py < -10 || py > sh + 10) return;
              const size = Math.max(0.6, (1 - st.z) * 2.1);
              const alpha = Math.min(0.85, (1 - st.z) * 0.95);
              sCtx.fillStyle = `rgba(${st.hue}, ${alpha.toFixed(2)})`;
              sCtx.beginPath();
              sCtx.arc(px, py, size, 0, Math.PI * 2);
              sCtx.fill();
            });
            starRaf = global.requestAnimationFrame(tickStars);
          };
          starRaf = global.requestAnimationFrame(tickStars);
          global.setTimeout(() => {
            if (loader.classList.contains("is-done")) {
              starStopped = true;
              if (starRaf) global.cancelAnimationFrame(starRaf);
              global.removeEventListener("resize", sizeStarfield);
            }
          }, 6000);
        }

        let targetPct = 18;
        let currentPct = 6;
        let completedAll = false;

        const paintBootState = (pct) => {
          const rounded = Math.max(0, Math.min(100, Math.round(pct)));
          if (loaderFill) loaderFill.style.width = `${rounded}%`;
          if (loaderPct) loaderPct.textContent = `${rounded}%`;
          if (loaderArc) {
            const circ = 314.16;
            loaderArc.style.strokeDashoffset = String((circ * (1 - rounded / 100)).toFixed(2));
          }
          const stageIdx =
            rounded >= 98 ? 4 : rounded >= 74 ? 3 : rounded >= 48 ? 2 : rounded >= 24 ? 1 : 0;
          if (loaderStatusMsg) loaderStatusMsg.textContent = BOOT_MESSAGES[stageIdx];
          loaderStageEls.forEach((node, idx) => {
            node.classList.toggle("is-complete", idx < stageIdx || rounded >= 100);
            node.classList.toggle("is-active", idx === stageIdx && rounded < 100);
          });
        };

        const finishBootSequence = () => {
          if (completedAll) return;
          completedAll = true;
          targetPct = 100;
          if (loaderSubTelemetry) loaderSubTelemetry.textContent = "FLIGHT DECK READY // ENGAGE HELM";
        };

        // Run real subsystem gates in clear sequence with timeouts so boot never hangs
        const fontsGate =
          document.fonts && document.fonts.ready ? withCap(document.fonts.ready, 950) : Promise.resolve();
        const posterGate = withCap(waitImageReady("assets/world/bridge-poster.jpg"), 1100);
        const jsonGate = withCap(global.fetch("data/code-station.json?v=20261227a"), 1100);
        const bridgeGate = withCap(waitBridgeVideoReady(), 1650);

        Promise.all([fontsGate, posterGate]).then(() => {
          targetPct = Math.max(targetPct, 48);
          if (loaderSubTelemetry) loaderSubTelemetry.textContent = "VIEWPORT OPTICS & TYPOGRAPHY LOCKED";
        });

        Promise.all([fontsGate, posterGate, jsonGate]).then(() => {
          targetPct = Math.max(targetPct, 74);
          if (loaderSubTelemetry) loaderSubTelemetry.textContent = "SECTOR TELEMETRY & CODE STATION INDEXED";
        });

        Promise.all([fontsGate, posterGate, jsonGate, bridgeGate]).then(() => {
          targetPct = Math.max(targetPct, 94);
          if (loaderSubTelemetry) loaderSubTelemetry.textContent = "ALL DESTINATIONS & AUDIO DECK ARMED";
          global.setTimeout(finishBootSequence, 220);
        });

        // Hard safety failsafe: guarantee preloader never stalls on offline/throttled connections
        global.setTimeout(finishBootSequence, 3200);

        const stepMeter = () => {
          const delta = targetPct - currentPct;
          currentPct += Math.max(0.6, delta * 0.16);
          if (targetPct === 100 && currentPct >= 99.4) {
            currentPct = 100;
            paintBootState(100);
            loader.classList.add("is-ready");
            global.setTimeout(() => {
              loader.classList.add("is-done");
              if (mode === "bridge") playBridgeApproach(true);
            }, 340);
            return;
          }
          currentPct = Math.min(targetPct, currentPct);
          paintBootState(currentPct);
          global.requestAnimationFrame(stepMeter);
        };
        global.requestAnimationFrame(stepMeter);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})(window);
