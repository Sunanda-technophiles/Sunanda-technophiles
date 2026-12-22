/**
 * Interactive Civilization Controller for CREATOR PLANET (SEC-01) — SUNANDA WORLD.
 * Manages the 8 city architectural districts, smooth surface camera panning,
 * city beacon synchronization, Skill Matrix inspector, Story chronicle, Explorations hub,
 * Horizon vision arcs, Acoustic Falls music trigger, and Subspace Comms terminal.
 */
(function (global) {
  "use strict";

  const DISTRICTS = {
    identity: {
      index: 0,
      code: "DIST-01 // CITADEL SPIRE ATRIUM",
      accent: "#f5b971",
      panX: "1.4%",
      panY: "1.2%",
      zoom: "1.055",
      telemetry: "SURFACE // CITADEL ATRIUM · IDENTITY CORE",
    },
    story: {
      index: 1,
      code: "DIST-02 // CANYON VIADUCT CHRONICLE",
      accent: "#38bdf8",
      panX: "0.0%",
      panY: "0.6%",
      zoom: "1.045",
      telemetry: "SURFACE // VIADUCT CHRONICLE · MY STORY",
    },
    skills: {
      index: 2,
      code: "DIST-03 // ORBITAL LATTICE MATRIX",
      accent: "#2ce8f5",
      panX: "0.8%",
      panY: "0.2%",
      zoom: "1.06",
      telemetry: "SURFACE // LATTICE MATRIX · SKILL MATRIX",
    },
    interests: {
      index: 3,
      code: "DIST-04 // CRIMSON BLOSSOM OBSERVATORY",
      accent: "#fb7185",
      panX: "1.8%",
      panY: "-0.6%",
      zoom: "1.055",
      telemetry: "SURFACE // BLOSSOM OBSERVATORY · INTERESTS",
    },
    explorations: {
      index: 4,
      code: "DIST-05 // EASTERN CLIFF FRONTIER LAB",
      accent: "#a78bfa",
      panX: "-1.5%",
      panY: "-0.4%",
      zoom: "1.055",
      telemetry: "SURFACE // FRONTIER LAB · EXPLORATIONS",
    },
    vision: {
      index: 5,
      code: "DIST-06 // SOLARIS HORIZON OBELISK",
      accent: "#facc15",
      panX: "-1.8%",
      panY: "1.0%",
      zoom: "1.06",
      telemetry: "SURFACE // SOLARIS OBELISK · FUTURE VISION",
    },
    personal: {
      index: 6,
      code: "DIST-07 // ACOUSTIC FALLS PAVILION",
      accent: "#f472b6",
      panX: "-0.5%",
      panY: "-0.6%",
      zoom: "1.05",
      telemetry: "SURFACE // ACOUSTIC FALLS · PERSONAL SIDE",
    },
    comms: {
      index: 7,
      code: "DIST-08 // LANDING PAD H-01 SUBSPACE DECK",
      accent: "#34d399",
      panX: "0.0%",
      panY: "-1.6%",
      zoom: "1.05",
      telemetry: "SURFACE // PAD H-01 · COMMUNICATION TERMINAL",
    },
  };

  const DISTRICT_ORDER = Object.keys(DISTRICTS);

  const SKILL_DETAILS = {
    c: {
      name: "C Language",
      tier: "VERIFIED APPLIED",
      summary: "Built foundational problem-solving discipline, control flow, structured data logic, and memory awareness.",
    },
    python: {
      name: "Python",
      tier: "VERIFIED APPLIED",
      summary: "Used for clean scripting, algorithmic practice, and actively extending into Flask backend APIs and AI/ML exploration.",
    },
    javascript: {
      name: "JavaScript",
      tier: "VERIFIED APPLIED",
      summary: "Powers interactive DOM applications (Nutrient Analyzer), external REST fetches, Three.js scenes, and multi-provider audio playback.",
    },
    html: {
      name: "HTML5",
      tier: "VERIFIED APPLIED",
      summary: "Semantic web structures, accessible forms, SVG layouts, and multi-layer GitHub Pages documents.",
    },
    css: {
      name: "CSS3",
      tier: "VERIFIED APPLIED",
      summary: "Responsive Flexbox & Grid systems, custom properties, keyframe choreography, and glass/hologram UI design.",
    },
    aiml: {
      name: "AI & Machine Learning",
      tier: "FRONTIER TRACK (LEARNING)",
      summary: "Currently studying applied ML concepts, generative AI tooling, and intelligent product integration—kept transparently separate from production experience.",
    },
    cyber: {
      name: "Cybersecurity",
      tier: "FRONTIER TRACK (LEARNING)",
      summary: "Studying security-first application design, defensive fundamentals, authentication awareness, and resilient workflows.",
    },
  };

  function initCreatorWorld(opts) {
    const root = document.getElementById("dest-house");
    if (!root) return;

    const stage = document.getElementById("creator-surface-stage");
    const reducedMotion = Boolean(
      global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    const onTelemetry = (opts && opts.onTelemetry) || (() => {});
    const onDistrictDiscover = (opts && opts.onDistrictDiscover) || (() => {});

    const tabs = Array.from(root.querySelectorAll("[data-rail='house'][data-tab]"));
    const beacons = Array.from(root.querySelectorAll("[data-cp-beacon]"));
    const panels = Array.from(root.querySelectorAll("[data-realm-panel='house'][data-panel]"));
    const districtLabel = document.getElementById("cp-active-code");
    const prevBtn = document.getElementById("cp-prev-district");
    const nextBtn = document.getElementById("cp-next-district");
    const exploredCountEl = document.getElementById("cp-explored-count");

    const visitedDistricts = new Set(["identity"]);
    let currentDistrict = "identity";

    function activateDistrict(key, pushTelemetry) {
      const cfg = DISTRICTS[key];
      if (!cfg) return;
      currentDistrict = key;
      visitedDistricts.add(key);

      // Reveal narrative shell if user clicked a city beacon while in vista-only mode
      if (root.classList.contains("is-vista-only")) {
        root.classList.remove("is-vista-only");
        const viewBtn = document.getElementById("creator-view-toggle");
        if (viewBtn) {
          viewBtn.setAttribute("aria-pressed", "false");
          viewBtn.textContent = "HIDE UI";
        }
      }

      root.style.setProperty("--cp-accent", cfg.accent);
      if (stage && !reducedMotion) {
        stage.style.setProperty("--cp-pan-x", cfg.panX);
        stage.style.setProperty("--cp-pan-y", cfg.panY);
        stage.style.setProperty("--cp-zoom", cfg.zoom);
      }

      tabs.forEach((btn) => btn.classList.toggle("is-active", btn.dataset.tab === key));
      beacons.forEach((b) => {
        const isOn = b.dataset.cpBeacon === key;
        b.classList.toggle("is-active", isOn);
        b.setAttribute("aria-pressed", String(isOn));
      });
      panels.forEach((panel) => {
        const show = panel.dataset.panel === key;
        panel.hidden = !show;
        if (show) {
          panel.classList.remove("is-entering");
          void panel.offsetWidth;
          panel.classList.add("is-entering");
        }
      });

      if (districtLabel) districtLabel.textContent = cfg.code;
      if (exploredCountEl) {
        exploredCountEl.textContent = `${visitedDistricts.size} / ${DISTRICT_ORDER.length} NODES`;
      }
      if (pushTelemetry !== false) {
        onTelemetry(cfg.telemetry);
      }
      onDistrictDiscover(key, visitedDistricts.size);
    }

    tabs.forEach((btn) => {
      btn.addEventListener("click", () => activateDistrict(btn.dataset.tab, true));
    });
    beacons.forEach((beacon) => {
      beacon.addEventListener("click", () => activateDistrict(beacon.dataset.cpBeacon, true));
    });

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        const idx = DISTRICT_ORDER.indexOf(currentDistrict);
        const prevIdx = (idx - 1 + DISTRICT_ORDER.length) % DISTRICT_ORDER.length;
        activateDistrict(DISTRICT_ORDER[prevIdx], true);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        const idx = DISTRICT_ORDER.indexOf(currentDistrict);
        const nextIdx = (idx + 1) % DISTRICT_ORDER.length;
        activateDistrict(DISTRICT_ORDER[nextIdx], true);
      });
    }

    // Subtle cursor drift parallax on Creator Planet skyline without breaking camera pan
    if (stage && !reducedMotion) {
      let mxRaf = 0;
      global.addEventListener("mousemove", (ev) => {
        if (root.hidden || mxRaf) return;
        mxRaf = global.requestAnimationFrame(() => {
          mxRaf = 0;
          const dx = (ev.clientX / Math.max(1, global.innerWidth) - 0.5) * -10;
          const dy = (ev.clientY / Math.max(1, global.innerHeight) - 0.5) * -6;
          stage.style.setProperty("--cp-mouse-x", `${dx.toFixed(1)}px`);
          stage.style.setProperty("--cp-mouse-y", `${dy.toFixed(1)}px`);
        });
      });
    }

    // 02. MY STORY — Chronicle Era Switcher
    const storyEraBtns = Array.from(root.querySelectorAll("[data-story-era]"));
    const storyEraPanels = Array.from(root.querySelectorAll("[data-story-body]"));
    storyEraBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.storyEra;
        storyEraBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.storyEra === target));
        storyEraPanels.forEach((p) => {
          p.hidden = p.dataset.storyBody !== target;
        });
      });
    });

    // 03. SKILL MATRIX — Interactive Filter + Lattice Node Spec Inspector
    const skillFilters = Array.from(root.querySelectorAll("[data-skill-filter]"));
    const skillNodes = Array.from(root.querySelectorAll("[data-skill-node]"));
    const skillSpecTitle = document.getElementById("cp-skill-title");
    const skillSpecTier = document.getElementById("cp-skill-tier");
    const skillSpecDesc = document.getElementById("cp-skill-desc");

    function selectSkill(key) {
      const info = SKILL_DETAILS[key];
      if (!info) return;
      skillNodes.forEach((n) => n.classList.toggle("is-active", n.dataset.skillNode === key));
      if (skillSpecTitle) skillSpecTitle.textContent = info.name;
      if (skillSpecTier) skillSpecTier.textContent = info.tier;
      if (skillSpecDesc) skillSpecDesc.textContent = info.summary;
    }

    skillNodes.forEach((node) => {
      node.addEventListener("click", () => selectSkill(node.dataset.skillNode));
    });

    skillFilters.forEach((flt) => {
      flt.addEventListener("click", () => {
        const cat = flt.dataset.skillFilter;
        skillFilters.forEach((f) => f.classList.toggle("is-active", f.dataset.skillFilter === cat));
        let firstVisible = null;
        skillNodes.forEach((n) => {
          const match = cat === "all" || n.dataset.skillCat === cat;
          n.hidden = !match;
          if (match && !firstVisible) firstVisible = n.dataset.skillNode;
        });
        const activeVisible = skillNodes.some((n) => !n.hidden && n.classList.contains("is-active"));
        if (!activeVisible && firstVisible) selectSkill(firstVisible);
      });
    });

    // 04. CREATIVE INTERESTS — Synthesis Pillar Triptych
    const pillarBtns = Array.from(root.querySelectorAll("[data-interest-pillar]"));
    const pillarViews = Array.from(root.querySelectorAll("[data-interest-detail]"));
    pillarBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.interestPillar;
        pillarBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.interestPillar === target));
        pillarViews.forEach((v) => {
          v.hidden = v.dataset.interestDetail !== target;
        });
      });
    });

    // 05. CURRENT EXPLORATIONS — Dual Blueprint Switch (Building vs Learning)
    const expTabs = Array.from(root.querySelectorAll("[data-exp-tab]"));
    const expViews = Array.from(root.querySelectorAll("[data-exp-view]"));
    expTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const key = tab.dataset.expTab;
        expTabs.forEach((t) => t.classList.toggle("is-active", t.dataset.expTab === key));
        expViews.forEach((v) => {
          v.hidden = v.dataset.expView !== key;
        });
      });
    });

    // 06. FUTURE VISION — Orbital Horizon Arcs
    const visionBtns = Array.from(root.querySelectorAll("[data-vision-step]"));
    const visionViews = Array.from(root.querySelectorAll("[data-vision-panel]"));
    visionBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const step = btn.dataset.visionStep;
        visionBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.visionStep === step));
        visionViews.forEach((v) => {
          v.hidden = v.dataset.visionPanel !== step;
        });
      });
    });

    // 07. PERSONAL SIDE — Open Existing Audio Comms Deck Directly
    const openMusicBtn = document.getElementById("cp-open-music-btn");
    if (openMusicBtn) {
      openMusicBtn.addEventListener("click", () => {
        if (global.SUNANDA_WORLD_AUDIO) {
          const ctrl = global.SUNANDA_WORLD_AUDIO.getController();
          if (ctrl && ctrl.openDrawer) ctrl.openDrawer();
        }
      });
    }

    // 08. COMMUNICATION TERMINAL — Email Copy + Interactive Uplink Log
    const copyEmailBtn = document.getElementById("cp-copy-email-btn");
    const commsLog = document.getElementById("cp-comms-log");
    const commsCmdBtns = Array.from(root.querySelectorAll("[data-comms-cmd]"));

    function appendCommsLine(text) {
      if (!commsLog) return;
      const line = document.createElement("div");
      line.className = "cp-log-line";
      line.textContent = text;
      commsLog.appendChild(line);
      while (commsLog.children.length > 4) {
        commsLog.removeChild(commsLog.firstChild);
      }
    }

    async function copyVerifiedEmail() {
      const email = "vsunandadey07@gmail.com";
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(email);
        }
        appendCommsLine(`> UPLINK READY: Copied ${email} to clipboard.`);
        if (copyEmailBtn) {
          copyEmailBtn.textContent = "COPIED EMAIL";
          global.setTimeout(() => {
            copyEmailBtn.textContent = "COPY EMAIL";
          }, 2200);
        }
      } catch (_err) {
        appendCommsLine(`> DIRECT CHANNEL: ${email}`);
      }
    }

    if (copyEmailBtn) {
      copyEmailBtn.addEventListener("click", copyVerifiedEmail);
    }

    commsCmdBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const cmd = btn.dataset.commsCmd;
        if (cmd === "email") {
          copyVerifiedEmail();
        } else if (cmd === "github") {
          appendCommsLine("> ROUTING: github.com/Sunanda-technophiles [VERIFIED PUBLIC]");
          global.open("https://github.com/Sunanda-technophiles", "_blank", "noopener,noreferrer");
        } else if (cmd === "status") {
          appendCommsLine("> VESSEL SC-01: Docked at Pad H-01 · Systems nominal · SoundCloud/Apple active.");
        }
      });
    });

    // Keyboard navigation when Creator Planet surface is open
    global.addEventListener("keydown", (e) => {
      if (root.hidden) return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      if (e.key === "ArrowRight") {
        const idx = DISTRICT_ORDER.indexOf(currentDistrict);
        activateDistrict(DISTRICT_ORDER[(idx + 1) % DISTRICT_ORDER.length], true);
      } else if (e.key === "ArrowLeft") {
        const idx = DISTRICT_ORDER.indexOf(currentDistrict);
        activateDistrict(DISTRICT_ORDER[(idx - 1 + DISTRICT_ORDER.length) % DISTRICT_ORDER.length], true);
      }
    });

    // Initialize default Identity Core without clobbering boot telemetry
    activateDistrict("identity", false);

    return {
      resetToIdentity() {
        activateDistrict("identity", false);
      },
      focusDistrict(key) {
        activateDistrict(key, true);
      },
    };
  }

  global.SUNANDA_CREATOR_WORLD = { init: initCreatorWorld };
})(window);
