/**
 * Interactive realm behaviors grounded strictly in Sunanda Dey's real identity,
 * repositories, skills, creative storytelling, and music engine.
 */
(function (global) {
  "use strict";

  const VERIFIED_REPOS = {
    "assignment-2-nutrient-analyzer": {
      name: "Nutrient Analyzer",
      repoSlug: "assignment-2-nutrient-analyzer",
      envLabel: "HTML5 · CSS3 · JavaScript · Edamam API",
      description:
        "A web application that accepts food ingredients and quantities, then queries the Edamam Nutrition Analysis API to render structured calorie and macronutrient insights.",
      techs: ["HTML5", "CSS3", "JavaScript", "Edamam API"],
      url: "https://github.com/Sunanda-technophiles/assignment-2-nutrient-analyzer",
      highlights: [
        "DOM form parsing (#nutrition-form) for ingredient & quantity input",
        "Parses ENERC_KCAL, PROCNT, CHOCDF, FAT, and FIBTG nutrition fields",
        "Responsive UI cards engineered with CSS custom properties & Flexbox",
      ],
    },
    "Sunanda-technophiles": {
      name: "Sunanda-technophiles",
      repoSlug: "Sunanda-technophiles",
      envLabel: "Three.js · JavaScript · SVG · GitHub Actions",
      description:
        "My interactive GitHub Pages digital universe and developer profile featuring bespoke dark art panels, 12-hour snake automation, and authorized SoundCloud + Apple Music integration.",
      techs: ["Three.js", "JavaScript", "HTML5 & CSS3", "GitHub Actions"],
      url: "https://github.com/Sunanda-technophiles/Sunanda-technophiles",
      highlights: [
        "Automated dark & light Platane/snk contribution animations every 12h",
        "3D WebGL solaris core hub with automatic 2D Canvas fallback",
        "Synced Vinyl Music Dimension via SoundCloud Widget API & Apple Music",
      ],
    },
  };

  function setupRailTabs(railSelector, panelSelector, onTabChange) {
    const buttons = Array.from(document.querySelectorAll(railSelector));
    const panels = Array.from(document.querySelectorAll(panelSelector));
    if (!buttons.length) return;

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.tab;
        buttons.forEach((b) => b.classList.toggle("is-active", b.dataset.tab === key));
        panels.forEach((p) => {
          p.hidden = p.dataset.panel !== key;
        });
        if (onTabChange) onTabChange(key);
      });
    });
  }

  function initRealms(opts) {
    const onNoteOpened = (opts && opts.onNoteOpened) || (() => {});
    const onAuraChange = (opts && opts.onAuraChange) || (() => {});

    // 1. CREATOR'S HOUSE — Left Vertical Rail Tabs + Builder's Note
    setupRailTabs("[data-rail='house']", "[data-realm-panel='house']");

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

    // 2. CODE LAB — Left Vertical Rail Tabs + Interactive Lab Terminal + Speed Tuner
    setupRailTabs("[data-rail='lab']", "[data-realm-panel='lab']");

    const labForm = document.getElementById("lab-term-form");
    const labInput = document.getElementById("lab-term-input");
    const labOutput = document.getElementById("lab-term-output");
    if (labForm && labInput && labOutput) {
      const cmds = {
        help: "Commands: applied | learning | tools | emerging | philosophy | clear",
        applied: "Applied in repos: C, Python, JavaScript, HTML5, CSS3, REST APIs, Git, GitHub, Linux",
        learning: "Currently building with: Flask, Tailwind CSS, Database Management, Authentication",
        tools: "Workflow: Git, GitHub, VS Code, Linux, GitHub Actions, Antigravity",
        emerging: "Exploring: AI/ML, Generative AI, Cybersecurity, Cloud Computing",
        philosophy: "Learn by shipping real code, stay honest about skill depth, keep craft intentional.",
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

    // 3. PROJECT CITY — Exhibition Cards + Architecture Inspector + Live GitHub Sync
    const projectCards = Array.from(document.querySelectorAll(".city-card"));
    const inspTitle = document.getElementById("insp-title");
    const inspDesc = document.getElementById("insp-desc");
    const inspHighlights = document.getElementById("insp-highlights");
    const inspMeta = document.getElementById("insp-meta");
    const inspLink = document.getElementById("insp-link");

    function selectProject(repoKey) {
      const repo = VERIFIED_REPOS[repoKey];
      if (!repo) return;
      projectCards.forEach((c) => c.classList.toggle("is-active", c.dataset.repo === repoKey));
      if (inspTitle) inspTitle.textContent = `${repo.name} (${repo.repoSlug})`;
      if (inspDesc) inspDesc.textContent = repo.description;
      if (inspLink) inspLink.href = repo.url;
      if (inspMeta) inspMeta.textContent = repo.liveMeta || "PUBLIC GITHUB REPOSITORY";
      if (inspHighlights) {
        inspHighlights.innerHTML = "";
        repo.highlights.forEach((h) => {
          const li = document.createElement("li");
          li.textContent = h;
          inspHighlights.appendChild(li);
        });
      }
    }

    projectCards.forEach((card) => {
      card.addEventListener("click", (e) => {
        if (e.target.closest("a")) return;
        selectProject(card.dataset.repo);
      });
    });
    selectProject("assignment-2-nutrient-analyzer");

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
              const badge = document.querySelector(`[data-repo-meta="${rp.name}"]`);
              if (badge) badge.textContent = `★ ${rp.stargazers_count || 0} · ${pushed}`;
            }
          });
          const activeCard = document.querySelector(".city-card.is-active");
          if (activeCard) selectProject(activeCard.dataset.repo);
        })
        .catch(() => {});
    }

    // 4. MUSIC DIMENSION — Left Rail Tabs + Vinyl Turntable + Radial/Bar Visualiser + Queue
    setupRailTabs("[data-rail='music']", "[data-realm-panel='music']");

    const vinylDisc = document.getElementById("vinyl-disc");
    const resList = document.getElementById("music-resonance-list");
    const resTitle = document.getElementById("res-title");
    const resArtist = document.getElementById("res-artist");
    const resArt = document.getElementById("res-art");
    const resStatus = document.getElementById("res-status");
    const resPrev = document.getElementById("res-prev");
    const resPlay = document.getElementById("res-play");
    const resNext = document.getElementById("res-next");
    const resSeek = document.getElementById("res-seek-slider");
    const resTimeCur = document.getElementById("res-time-cur");
    const resTimeTot = document.getElementById("res-time-tot");
    const resOpenDock = document.getElementById("res-open-dock");
    const resViz = document.getElementById("res-visualizer");
    const resShuffle = document.getElementById("res-shuffle");
    let isSeekingMusic = false;

    if (resViz) {
      resViz.innerHTML = "";
      for (let i = 0; i < 32; i += 1) {
        const b = document.createElement("span");
        b.className = "rvbar";
        b.style.setProperty("--max-h", `${10 + ((i * 7) % 28)}px`);
        b.style.setProperty("--dur", `${(0.42 + (i % 6) * 0.1).toFixed(2)}s`);
        b.style.setProperty("--delay", `${((i % 7) * 0.06).toFixed(2)}s`);
        resViz.appendChild(b);
      }
    }

    if (global.SUNANDA_WORLD_AUDIO) {
      global.SUNANDA_WORLD_AUDIO.subscribe((snap) => {
        if (!snap || !snap.track) return;
        if (resTitle) resTitle.textContent = snap.track.title;
        if (resArtist) resArtist.textContent = snap.track.artist;
        if (resArt) {
          resArt.src = snap.track.artwork;
          resArt.alt = `${snap.track.title} album art`;
        }
        if (resStatus) resStatus.textContent = `${snap.statusLabel} — ${snap.statusDetail}`;
        if (resTimeCur) resTimeCur.textContent = snap.currentFormatted || "0:00";
        if (resTimeTot) resTimeTot.textContent = snap.totalFormatted || "0:00";

        const isPlaying = snap.playbackState === "playing";
        if (vinylDisc) vinylDisc.classList.toggle("is-spinning", isPlaying);

        const ctrl = global.SUNANDA_WORLD_AUDIO.getController();
        const canCtrl = Boolean(snap.activeProvider && snap.activeProvider.supportsProgrammaticControls);
        if (resPlay) {
          resPlay.disabled = !canCtrl;
          resPlay.innerHTML = isPlaying ? "&#10074;&#10074;" : "&#9654;";
          resPlay.title = isPlaying ? "Pause" : canCtrl ? "Play via SoundCloud" : "Open Embed Widget";
        }
        if (resSeek) {
          resSeek.disabled = !canCtrl;
          if (!isSeekingMusic && snap.durationMs > 0) {
            resSeek.value = String(Math.round((snap.currentMs / snap.durationMs) * 1000));
          } else if (!snap.durationMs) {
            resSeek.value = "0";
          }
        }
        if (resViz) {
          const vizOn = isPlaying && snap.activeProvider && snap.activeProvider.supportsVisualizer;
          resViz.classList.toggle("is-active", Boolean(vizOn));
        }

        if (resList) {
          resList.innerHTML = "";
          snap.tracks.forEach((tr, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "res-node" + (idx === snap.currentIdx ? " is-active" : "");
            btn.innerHTML = `
              <img class="res-thumb" src="${tr.artwork}" alt="" loading="lazy" />
              <span class="res-meta">
                <span class="res-name"></span>
                <span class="res-by"></span>
              </span>
              <span class="res-action">${idx === snap.currentIdx && isPlaying ? "&#10074;&#10074;" : "&#9654;"}</span>
            `;
            btn.querySelector(".res-name").textContent = `${idx + 1}. ${tr.title}`;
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
      if (resShuffle) resShuffle.addEventListener("click", () => {
        const c = global.SUNANDA_WORLD_AUDIO.getController();
        if (c) c.selectTrack(Math.floor(Math.random() * 7));
      });
      if (resSeek) {
        resSeek.addEventListener("input", () => { isSeekingMusic = true; });
        resSeek.addEventListener("change", () => {
          const c = global.SUNANDA_WORLD_AUDIO.getController();
          if (c) c.seekToFraction(Number(resSeek.value) / 1000);
          isSeekingMusic = false;
        });
      }
      if (resOpenDock) resOpenDock.addEventListener("click", () => {
        const c = global.SUNANDA_WORLD_AUDIO.getController();
        if (c) c.openDrawer();
      });
    }

    // 5. DREAM GARDEN — Left Rail Tabs + Story Note Trigger
    setupRailTabs("[data-rail='garden']", "[data-realm-panel='garden']", (tabKey) => {
      if (tabKey === "inspiration" || tabKey === "funfacts") {
        onNoteOpened("garden-spark");
      }
    });

    // 6. CONNECTION GATE — Left Rail Tabs + Copy Email
    setupRailTabs("[data-rail='gate']", "[data-realm-panel='gate']");

    const copyBtn = document.getElementById("copy-email-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const email = "vsunandadey07@gmail.com";
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(email);
          }
          copyBtn.textContent = "Copied: vsunandadey07@gmail.com";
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
