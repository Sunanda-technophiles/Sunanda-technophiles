/**
 * Interactive realm behaviors grounded strictly in Sunanda Dey's real identity,
 * repositories, skills, creative storytelling, and music engine.
 */
(function (global) {
  "use strict";

  const VERIFIED_REPOS = {
    "assignment-2-nutrient-analyzer": {
      name: "assignment-2-nutrient-analyzer",
      envClass: "env-nutrient",
      envLabel: "ENVIRONMENT // NUTRIENT_LAB",
      description:
        "A web app that takes a food name and quantity, then fetches nutrition data from the Edamam Nutrition Analysis API to render a structured result card.",
      techs: ["HTML5 (1,007 B)", "CSS3 (4,010 B)", "JavaScript (3,010 B)", "Edamam API"],
      url: "https://github.com/Sunanda-technophiles/assignment-2-nutrient-analyzer",
      highlights: [
        "DOM form parsing (#nutrition-form) for food name & quantity",
        "Parses ENERC_KCAL, PROCNT, CHOCDF, FAT, and FIBTG fields",
        "Responsive CSS card layout using custom properties & Flexbox",
      ],
    },
    "Sunanda-technophiles": {
      name: "Sunanda-technophiles",
      envClass: "env-sanctuary",
      envLabel: "ENVIRONMENT // WORLD_SANCTUARY",
      description:
        "GitHub profile engineering & interactive GitHub Pages universe featuring custom pixel-art SVGs, 12-hour contribution snake automation, and authorized music streaming.",
      techs: ["Three.js / WebGL", "JavaScript", "HTML5 & CSS3", "SVG", "GitHub Actions"],
      url: "https://github.com/Sunanda-technophiles/Sunanda-technophiles",
      highlights: [
        "Automated dark & light Platane/snk contribution animations every 12h",
        "3D WebGL Astrolabe Overworld with automatic 2D Canvas fallback",
        "Authorized SoundCloud Widget API & Apple Music embed integration",
      ],
    },
  };

  function initRealms(opts) {
    const onNoteOpened = (opts && opts.onNoteOpened) || (() => {});
    const onAuraChange = (opts && opts.onAuraChange) || (() => {});

    // 1. THE CREATOR'S HOUSE — Personal Reflection Note
    const noteBtn = document.getElementById("house-note-btn");
    const noteBox = document.getElementById("house-note-reveal");
    if (noteBtn && noteBox) {
      noteBtn.addEventListener("click", () => {
        const open = noteBox.hasAttribute("hidden");
        if (open) {
          noteBox.removeAttribute("hidden");
          noteBtn.textContent = "Close Builder's Note";
          onNoteOpened("house-note");
        } else {
          noteBox.setAttribute("hidden", "");
          noteBtn.textContent = "Read Builder's Note";
        }
      });
    }

    // 2. THE CODE LAB — Interactive Circuit Nodes + Workbench + Aura Tuner
    const circuitDetails = {
      languages: {
        title: "Programming Languages",
        status: "APPLIED CORE",
        items: ["C", "Python", "JavaScript"],
        summary: "Foundational CS&E problem solving in C and Python, paired with interactive JavaScript for browser engineering.",
      },
      frontend: {
        title: "Frontend Craft",
        status: "APPLIED + LEARNING",
        items: ["HTML5", "CSS3", "JavaScript", "Responsive Design", "Tailwind CSS (Learning)"],
        summary: "Applied semantic HTML5, CSS3 custom properties, and responsive UI in shipped web apps; actively learning Tailwind CSS.",
      },
      backend: {
        title: "Backend & Data",
        status: "APPLIED + LEARNING",
        items: ["Python", "REST APIs", "JSON", "Flask (Learning)", "Databases (Learning)", "Auth (Learning)"],
        summary: "Applied REST API consumption & JSON parsing today; building toward Python/Flask backends, database management, and authentication.",
      },
      tools: {
        title: "Developer Tools",
        status: "DAILY WORKFLOW",
        items: ["Git", "GitHub", "VS Code", "Linux", "GitHub Actions", "Antigravity"],
        summary: "Daily version control, Linux environment, GitHub Actions automation, and modern AI-assisted engineering workflows.",
      },
      emerging: {
        title: "Emerging Technologies",
        status: "EXPLORING",
        items: ["AI / ML", "Generative AI", "Cybersecurity", "Cloud Computing"],
        summary: "Active exploration tracks shaping future product ideas and resilient software architecture.",
      },
    };

    const circuitNodes = Array.from(document.querySelectorAll(".circuit-node"));
    const cTitle = document.getElementById("circuit-title");
    const cStatus = document.getElementById("circuit-status");
    const cSummary = document.getElementById("circuit-summary");
    const cTags = document.getElementById("circuit-tags");

    function selectCircuitBranch(key) {
      const data = circuitDetails[key];
      if (!data) return;
      circuitNodes.forEach((n) => n.classList.toggle("is-active", n.dataset.branch === key));
      if (cTitle) cTitle.textContent = data.title;
      if (cStatus) cStatus.textContent = `[${data.status}]`;
      if (cSummary) cSummary.textContent = data.summary;
      if (cTags) {
        cTags.innerHTML = "";
        data.items.forEach((item) => {
          const span = document.createElement("span");
          span.className = item.includes("Learning") || data.status === "EXPLORING" ? "tag-chip learning" : "tag-chip";
          span.textContent = item;
          cTags.appendChild(span);
        });
      }
    }

    circuitNodes.forEach((node) => {
      node.addEventListener("click", () => selectCircuitBranch(node.dataset.branch));
    });
    selectCircuitBranch("languages");

    const labForm = document.getElementById("lab-term-form");
    const labInput = document.getElementById("lab-term-input");
    const labOutput = document.getElementById("lab-term-output");
    if (labForm && labInput && labOutput) {
      const cmds = {
        help: "Commands: applied | learning | tools | emerging | philosophy | clear",
        applied: "Applied in repos: C, Python, JavaScript, HTML5, CSS3, REST APIs, Git, GitHub, Linux",
        learning: "Currently building with: Flask, Tailwind CSS, Database Management, Authentication",
        tools: "Environment: Git, GitHub, VS Code, Linux, GitHub Actions, Antigravity",
        emerging: "Exploring: AI/ML, Generative AI, Cybersecurity, Cloud Computing",
        philosophy: "Learn by shipping real code, never inflate experience, keep interfaces intentional.",
      };
      labForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const raw = labInput.value.trim();
        if (!raw) return;
        const cmd = raw.toLowerCase();
        labInput.value = "";
        if (cmd === "clear") {
          labOutput.innerHTML = "";
          return;
        }
        const row = document.createElement("div");
        row.className = "lab-line";
        row.innerHTML = `<span class="lab-prompt">lab:~$</span> <span></span>`;
        row.querySelector("span:last-child").textContent = raw;
        labOutput.appendChild(row);

        const out = document.createElement("div");
        out.className = "lab-out";
        if (cmd === "philosophy") onNoteOpened("lab-philosophy");
        out.textContent = cmds[cmd] || `Unknown command '${raw}'. Type 'help'.`;
        labOutput.appendChild(out);
        labOutput.scrollTop = labOutput.scrollHeight;
      });
    }

    const auraSlider = document.getElementById("aura-tuner");
    const auraVal = document.getElementById("aura-tuner-val");
    if (auraSlider && auraVal) {
      auraSlider.addEventListener("input", () => {
        const val = Number(auraSlider.value);
        auraVal.textContent = `${val.toFixed(1)}x`;
        onAuraChange(val);
      });
    }

    // 3. PROJECT CITY — Unique Visual Environments + Live GitHub Sync
    const towers = Array.from(document.querySelectorAll(".city-tower"));
    const cityStage = document.getElementById("city-env-stage");
    const envLabel = document.getElementById("city-env-label");
    const projTitle = document.getElementById("city-proj-title");
    const projDesc = document.getElementById("city-proj-desc");
    const projTags = document.getElementById("city-proj-tags");
    const projHighlights = document.getElementById("city-proj-highlights");
    const projLink = document.getElementById("city-proj-link");
    const projMeta = document.getElementById("city-proj-meta");
    const previewNutrient = document.getElementById("preview-nutrient");
    const previewSanctuary = document.getElementById("preview-sanctuary");

    function showProject(repoKey) {
      const repo = VERIFIED_REPOS[repoKey];
      if (!repo) return;
      towers.forEach((t) => t.classList.toggle("is-active", t.dataset.repo === repoKey));
      if (cityStage) {
        cityStage.className = `city-env-stage ${repo.envClass}`;
      }
      if (envLabel) envLabel.textContent = repo.envLabel;
      if (projTitle) projTitle.textContent = repo.name;
      if (projDesc) projDesc.textContent = repo.description;
      if (projLink) projLink.href = repo.url;
      if (projTags) {
        projTags.innerHTML = "";
        repo.techs.forEach((t) => {
          const s = document.createElement("span");
          s.className = "tag-chip";
          s.textContent = t;
          projTags.appendChild(s);
        });
      }
      if (projHighlights) {
        projHighlights.innerHTML = "";
        repo.highlights.forEach((h) => {
          const li = document.createElement("li");
          li.textContent = h;
          projHighlights.appendChild(li);
        });
      }
      if (previewNutrient) previewNutrient.hidden = repoKey !== "assignment-2-nutrient-analyzer";
      if (previewSanctuary) previewSanctuary.hidden = repoKey !== "Sunanda-technophiles";
      if (projMeta && repo.liveMeta) {
        projMeta.textContent = repo.liveMeta;
      } else if (projMeta) {
        projMeta.textContent = "PUBLIC GITHUB REPOSITORY";
      }
    }

    towers.forEach((tower) => {
      tower.addEventListener("click", () => showProject(tower.dataset.repo));
    });
    showProject("assignment-2-nutrient-analyzer");

    // Live GitHub API sync (non-blocking; updates real pushed dates & stars if reachable)
    if (global.fetch) {
      global
        .fetch("https://api.github.com/users/Sunanda-technophiles/repos?sort=updated&per_page=10", {
          headers: { Accept: "application/vnd.github+json" },
        })
        .then((r) => (r.ok ? r.json() : null))
        .then((repos) => {
          if (!Array.isArray(repos)) return;
          repos.forEach((rp) => {
            if (VERIFIED_REPOS[rp.name]) {
              const pushed = (rp.pushed_at || "").slice(0, 10);
              VERIFIED_REPOS[rp.name].liveMeta = `PUBLIC REPO · ★ ${rp.stargazers_count || 0} · UPDATED ${pushed}`;
            }
          });
          const activeTower = document.querySelector(".city-tower.is-active");
          if (activeTower) showProject(activeTower.dataset.repo);
        })
        .catch(() => {});
    }

    // 4. THE MUSIC DIMENSION — Synced with shared audio dock
    const resList = document.getElementById("music-resonance-list");
    const resTitle = document.getElementById("res-title");
    const resArtist = document.getElementById("res-artist");
    const resArt = document.getElementById("res-art");
    const resStatus = document.getElementById("res-status");
    const resPrev = document.getElementById("res-prev");
    const resPlay = document.getElementById("res-play");
    const resNext = document.getElementById("res-next");
    const resOpenDock = document.getElementById("res-open-dock");
    const resViz = document.getElementById("res-visualizer");

    if (resViz) {
      resViz.innerHTML = "";
      for (let i = 0; i < 24; i += 1) {
        const b = document.createElement("span");
        b.className = "rvbar";
        b.style.setProperty("--max-h", `${10 + ((i * 9) % 24)}px`);
        b.style.setProperty("--dur", `${(0.48 + (i % 5) * 0.12).toFixed(2)}s`);
        b.style.setProperty("--delay", `${((i % 6) * 0.07).toFixed(2)}s`);
        resViz.appendChild(b);
      }
    }

    if (global.SUNANDA_WORLD_AUDIO) {
      global.SUNANDA_WORLD_AUDIO.subscribe((snap) => {
        if (!snap || !snap.track) return;
        if (resTitle) resTitle.textContent = snap.track.title;
        if (resArtist) resArtist.textContent = snap.track.artist;
        if (resArt) resArt.src = snap.track.artwork;
        if (resStatus) resStatus.textContent = `${snap.statusLabel} — ${snap.statusDetail}`;

        const ctrl = global.SUNANDA_WORLD_AUDIO.getController();
        const canCtrl = Boolean(snap.activeProvider && snap.activeProvider.supportsProgrammaticControls);
        if (resPlay) {
          resPlay.disabled = !canCtrl;
          resPlay.textContent = snap.playbackState === "playing" ? "PAUSE" : canCtrl ? "PLAY" : "USE WIDGET";
        }
        if (resViz) {
          const vizOn = snap.playbackState === "playing" && snap.activeProvider && snap.activeProvider.supportsVisualizer;
          resViz.classList.toggle("is-active", Boolean(vizOn));
        }

        if (resList) {
          resList.innerHTML = "";
          snap.tracks.forEach((tr, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "res-node" + (idx === snap.currentIdx ? " is-active" : "");
            btn.innerHTML = `<span class="res-num">${String(tr.index).padStart(2, "0")}</span><span class="res-name"></span><span class="res-by"></span>`;
            btn.querySelector(".res-name").textContent = tr.title;
            btn.querySelector(".res-by").textContent = tr.artist;
            btn.addEventListener("click", () => ctrl && ctrl.selectTrack(idx));
            resList.appendChild(btn);
          });
        }
      });

      if (resPrev) resPrev.addEventListener("click", () => {
        const c = global.SUNANDA_WORLD_AUDIO.getController();
        if (c) c.prev();
      });
      if (resNext) resNext.addEventListener("click", () => {
        const c = global.SUNANDA_WORLD_AUDIO.getController();
        if (c) c.next();
      });
      if (resPlay) resPlay.addEventListener("click", () => {
        const c = global.SUNANDA_WORLD_AUDIO.getController();
        if (c) c.togglePlay();
      });
      if (resOpenDock) resOpenDock.addEventListener("click", () => {
        const c = global.SUNANDA_WORLD_AUDIO.getController();
        if (c) c.openDrawer();
      });
    }

    // 5. THE DREAM GARDEN — Visual Constellation Storytelling
    const blooms = Array.from(document.querySelectorAll(".garden-node"));
    const bloomChapter = document.getElementById("bloom-chapter");
    const bloomTitle = document.getElementById("bloom-title");
    const bloomBody = document.getElementById("bloom-body");
    blooms.forEach((bloom) => {
      bloom.addEventListener("click", () => {
        blooms.forEach((b) => b.classList.remove("is-active"));
        bloom.classList.add("is-active");
        if (bloomChapter) bloomChapter.textContent = bloom.dataset.chapter || "";
        if (bloomTitle) bloomTitle.textContent = bloom.dataset.title || "";
        if (bloomBody) bloomBody.textContent = bloom.dataset.reflection || "";
        if (bloom.dataset.note === "true") {
          onNoteOpened("garden-spark");
        }
      });
    });

    // 6. THE CONNECTION GATE — Copy Email Uplink
    const copyBtn = document.getElementById("copy-email-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const email = "vsunandadey07@gmail.com";
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(email);
          }
          copyBtn.textContent = "COPIED: vsunandadey07@gmail.com";
          global.setTimeout(() => {
            copyBtn.textContent = "Copy Email Address";
          }, 2200);
        } catch (_err) {
          copyBtn.textContent = email;
        }
      });
    }
  }

  global.SUNANDA_REALMS = { init: initRealms };
})(window);
