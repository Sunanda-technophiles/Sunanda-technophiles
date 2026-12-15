/**
 * Main orchestrator for SUNANDA WORLD — Explorable Spatial Portfolio.
 * Manages threshold entrance, Overworld landmark discovery, hover identity reticle,
 * smooth camera transitions, compass navigation, and discovery/secret counters.
 */
(function (global) {
  "use strict";

  function bootstrap() {
    const reducedMotion = Boolean(
      global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    const destinations = global.SUNANDA_DESTINATIONS || [];

    const loader = document.getElementById("world-loader");
    const canvas = document.getElementById("world-canvas");
    const threshold = document.getElementById("threshold-overlay");
    const thresholdCenter = document.getElementById("threshold-center");
    const enterBtn = document.getElementById("enter-world-btn");
    const rendererBadge = document.getElementById("renderer-badge");

    const worldHud = document.getElementById("world-hud");
    const overworldPrompt = document.getElementById("overworld-prompt");
    const locationStage = document.getElementById("location-stage");
    const returnWorldBtn = document.getElementById("return-overworld-btn");
    const returnThresholdBtn = document.getElementById("return-threshold-btn");
    const currentLocLabel = document.getElementById("hud-location-label");
    const discoveryStat = document.getElementById("hud-discovery-stat");
    const gateVisitedStat = document.getElementById("gate-visited-stat");
    const gateSecretsStat = document.getElementById("gate-secrets-stat");
    const compassMap = document.getElementById("compass-map");

    const reticle = document.getElementById("hover-reticle");
    const reticleCoord = document.getElementById("reticle-coord");
    const reticleTitle = document.getElementById("reticle-title");
    const reticleSub = document.getElementById("reticle-sub");

    const discoveredSet = new Set();
    const secretsSet = new Set();
    let currentDestId = null;

    function updateProgressHud() {
      const visitedCount = discoveredSet.size;
      const noteCount = secretsSet.size;
      if (discoveryStat) {
        discoveryStat.textContent = `EXPLORED ${visitedCount}/6 · NOTES ${noteCount}/3`;
      }
      if (gateVisitedStat) gateVisitedStat.textContent = `${visitedCount} / 6`;
      if (gateSecretsStat) gateSecretsStat.textContent = `${noteCount} / 3`;

      document.querySelectorAll(".compass-node").forEach((node) => {
        const id = node.dataset.dest;
        node.classList.toggle("is-discovered", discoveredSet.has(id));
        node.classList.toggle("is-active", id === currentDestId);
      });
    }

    function handleHover(dest, screenPos) {
      if (!reticle) return;
      if (!dest || !screenPos) {
        reticle.hidden = true;
        if (canvas) canvas.style.cursor = "default";
        return;
      }
      if (canvas) canvas.style.cursor = "pointer";
      reticle.hidden = false;
      const clampedX = Math.max(130, Math.min(global.innerWidth - 130, screenPos.x));
      const clampedY = Math.max(90, Math.min(global.innerHeight - 130, screenPos.y - 36));
      reticle.style.left = `${clampedX}px`;
      reticle.style.top = `${clampedY}px`;
      reticle.style.setProperty("--reticle-accent", dest.accent);
      if (reticleCoord) reticleCoord.textContent = dest.coord;
      if (reticleTitle) reticleTitle.textContent = dest.title;
      if (reticleSub) reticleSub.textContent = dest.subtitle;
    }

    let sceneController = null;
    const sceneOpts = {
      reducedMotion,
      destinations,
      onHover: handleHover,
      onSelect: (dest) => openDestination(dest.id),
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

    // Build Compass / Mini-Map Nodes
    if (compassMap) {
      compassMap.innerHTML = "";
      destinations.forEach((d) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "compass-node";
        btn.dataset.dest = d.id;
        btn.style.setProperty("--node-accent", d.accent);
        btn.innerHTML = `<span class="cnode-num">0${d.index}</span><span class="cnode-name">${d.shortName}</span>`;
        btn.addEventListener("click", () => openDestination(d.id));
        compassMap.appendChild(btn);
      });
    }

    function enterOverworld() {
      currentDestId = null;
      if (threshold) threshold.classList.add("is-hidden");
      if (worldHud) worldHud.hidden = false;
      if (overworldPrompt) overworldPrompt.hidden = false;
      if (locationStage) {
        locationStage.classList.remove("is-active");
        locationStage.hidden = true;
      }
      if (returnWorldBtn) returnWorldBtn.hidden = true;
      if (currentLocLabel) currentLocLabel.textContent = "OVERWORLD // CENTRAL SANCTUARY";
      if (sceneController) sceneController.setOverworld();
      updateProgressHud();
    }

    function returnToThreshold() {
      currentDestId = null;
      if (worldHud) worldHud.hidden = true;
      if (overworldPrompt) overworldPrompt.hidden = true;
      if (locationStage) {
        locationStage.classList.remove("is-active");
        locationStage.hidden = true;
      }
      if (threshold) threshold.classList.remove("is-hidden");
      if (sceneController) sceneController.setThreshold();
    }

    function openDestination(destId) {
      const dest = destinations.find((d) => d.id === destId);
      if (!dest) return;
      currentDestId = destId;
      discoveredSet.add(destId);

      if (overworldPrompt) overworldPrompt.hidden = true;
      if (reticle) reticle.hidden = true;
      if (returnWorldBtn) returnWorldBtn.hidden = false;
      if (currentLocLabel) currentLocLabel.textContent = `${dest.coord} // ${dest.title}`;

      document.querySelectorAll(".dest-view").forEach((view) => {
        view.classList.toggle("is-active", view.id === `loc-${destId}`);
      });

      if (locationStage) {
        locationStage.hidden = false;
        global.requestAnimationFrame(() => locationStage.classList.add("is-active"));
      }
      if (sceneController) sceneController.focusDestination(destId);
      updateProgressHud();
    }

    if (enterBtn) enterBtn.addEventListener("click", enterOverworld);
    if (returnWorldBtn) returnWorldBtn.addEventListener("click", enterOverworld);
    if (returnThresholdBtn) returnThresholdBtn.addEventListener("click", returnToThreshold);

    // Dismiss preloader
    global.setTimeout(() => {
      if (loader) loader.classList.add("is-dismissed");
      if (thresholdCenter) thresholdCenter.classList.add("is-revealed");
    }, reducedMotion ? 80 : 600);

    // Initialize audio bridge & 6 unique destination interactions
    if (global.SUNANDA_WORLD_AUDIO) global.SUNANDA_WORLD_AUDIO.init();
    if (global.SUNANDA_REALMS) {
      global.SUNANDA_REALMS.init({
        onNoteOpened: (noteId) => {
          secretsSet.add(noteId);
          updateProgressHud();
        },
        onAuraChange: (val) => {
          if (sceneController && sceneController.setAuraBoost) {
            sceneController.setAuraBoost(val);
          }
        },
      });
    }

    updateProgressHud();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})(window);
