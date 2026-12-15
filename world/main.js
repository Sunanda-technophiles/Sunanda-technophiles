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
        tm.className = "target-marker";
        tm.dataset.dest = d.id;
        tm.style.left = coords.left;
        tm.style.top = coords.top;
        tm.style.setProperty("--tm-accent", d.accent);
        tm.innerHTML = `
          <span class="tm-pip"></span>
          <span class="tm-copy">
            <span class="tm-coord">${d.coord}</span>
            <span class="tm-title">${d.title}</span>
          </span>
        `;
        tm.addEventListener("mouseenter", () => sceneController && sceneController.setTargetHover(d.id));
        tm.addEventListener("mouseleave", () => sceneController && sceneController.setTargetHover(null));
        tm.addEventListener("click", () => initiateTravel(d.id));
        canopyTargets.appendChild(tm);
      }
    });

    function showBridgeWelcome() {
      mode = "bridge";
      activeDestId = null;
      if (sceneController) sceneController.returnToCruise();
      if (threshold) threshold.classList.remove("is-hidden");
      if (canopyTargets) canopyTargets.hidden = true;
      if (locationStage) locationStage.hidden = true;
      if (returnWorldBtn) returnWorldBtn.hidden = true;
      if (warpBanner) warpBanner.hidden = true;
      updateMissionHud("BRIDGE STANDBY", false);
      updateProgressHud();
    }

    function returnToCockpit() {
      mode = "cruise";
      activeDestId = null;
      if (navSwitchBay) navSwitchBay.classList.remove("is-open");
      if (mobileNavToggle) mobileNavToggle.setAttribute("aria-expanded", "false");
      if (threshold) threshold.classList.add("is-hidden");
      if (locationStage) locationStage.hidden = true;
      if (warpBanner) warpBanner.hidden = true;
      if (returnWorldBtn) returnWorldBtn.hidden = true;
      if (canopyTargets) canopyTargets.hidden = false;
      if (sceneController) sceneController.returnToCruise();
      updateMissionHud("CRUISE FLIGHT", false);
      updateProgressHud();
    }

    function initiateTravel(destId) {
      const dest = destinations.find((d) => d.id === destId);
      if (!dest) return;
      if (navSwitchBay) navSwitchBay.classList.remove("is-open");
      if (mobileNavToggle) mobileNavToggle.setAttribute("aria-expanded", "false");

      mode = "traveling";
      activeDestId = dest.id;
      if (threshold) threshold.classList.add("is-hidden");
      if (canopyTargets) canopyTargets.hidden = true;
      if (locationStage) locationStage.hidden = true;
      if (returnWorldBtn) returnWorldBtn.hidden = true;
      updateProgressHud();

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
            updateMissionHud(`DOCKING: ${targetDest.switchLabel}`, true);
          } else if (phase === "docked") {
            if (warpBanner) warpBanner.hidden = true;
          }
        },
        (targetDest) => openDockedVisor(targetDest)
      );
    }

    function openDockedVisor(dest) {
      mode = "docked";
      activeDestId = dest.id;
      discoveredSet.add(dest.id);
      if (warpBanner) warpBanner.hidden = true;
      if (canopyTargets) canopyTargets.hidden = true;
      if (returnWorldBtn) returnWorldBtn.hidden = false;

      if (locationStage) {
        locationStage.hidden = false;
        locationStage.scrollTop = 0;
      }
      document.querySelectorAll(".dest-view").forEach((view) => {
        view.hidden = view.id !== `dest-${dest.id}`;
      });
      updateMissionHud(`DOCKED // ${dest.title}`, false);
      updateProgressHud();
    }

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

    updateProgressHud();

    if (loader) {
      if (reducedMotion) {
        if (loaderFill) loaderFill.style.width = "100%";
        if (loaderPct) loaderPct.textContent = "100%";
        loader.classList.add("is-done");
      } else {
        let pct = 15;
        const timer = global.setInterval(() => {
          pct = Math.min(100, pct + Math.floor(Math.random() * 14 + 10));
          if (loaderFill) loaderFill.style.width = `${pct}%`;
          if (loaderPct) loaderPct.textContent = `${pct}%`;
          if (pct >= 100) {
            global.clearInterval(timer);
            global.setTimeout(() => loader.classList.add("is-done"), 180);
          }
        }, 42);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})(window);
