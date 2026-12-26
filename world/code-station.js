/**
 * Dynamic Content Engine for CODE STATION (SEC-02).
 * Loads central content from data/code-station.json, merges live unauthenticated
 * public GitHub repository metadata with periodic refresh + caching, and renders
 * Project Archive, Core Stack database, Chronological Dev Log, Learning Tracks,
 * and interactive Station Shell without touching any other destination.
 */
(function (global) {
  "use strict";

  const DATA_URL = "data/code-station.json?v=20261226g";
  const GH_CACHE_KEY = "sunanda_lab_gh_cache_v1";
  const LEARN_PROGRESS_KEY = "sunanda_lab_learn_progress_v1";
  const REFRESH_FALLBACK_MS = 300000;

  const ICONS = {
    python: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3c-3.2 0-4 1.4-4 3.5V9h5v1H6.5C4.5 10 3 11.4 3 14s1.3 4 3.3 4H8v-2.2c0-1.9 1.6-3.3 3.5-3.3h4c1.4 0 2.5-1.1 2.5-2.5V6.5C18 4.4 16 3 12 3z"/><path d="M12 21c3.2 0 4-1.4 4-3.5V15h-5v-1h6.5c2 0 3.5-1.4 3.5-4s-1.3-4-3.3-4H16v2.2c0 1.9-1.6 3.3-3.5 3.3h-4C7.1 11.5 6 12.6 6 14v3.5C6 19.6 8 21 12 21z"/></svg>`,
    c: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 20.5 7 20.5 17 12 22 3.5 17 3.5 7"/><path d="M15 9.2a4 4 0 1 0 0 5.6"/></svg>`,
    javascript: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 7H6a2 2 0 0 0-2 2v2a2 2 0 0 1-2 2 2 2 0 0 1 2 2v2a2 2 0 0 0 2 2h2"/><path d="M16 7h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2 2 2 0 0 0-2 2v2a2 2 0 0 1-2 2h-2"/><path d="M13 8l-3 4h4l-3 4"/></svg>`,
    html5: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 3h16l-1.5 15L12 21l-6.5-3L4 3z"/><path d="M8.5 8h7l-.3 3H9l.3 3 2.7.9 2.7-.9.2-1.8"/></svg>`,
    css3: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h6M7 17h4"/><circle cx="16.5" cy="15" r="2"/></svg>`,
    rest: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 8h10l-3-3M17 16H7l3 3"/><circle cx="5" cy="8" r="1.5"/><circle cx="19" cy="16" r="1.5"/></svg>`,
    git: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="7" cy="6" r="2.2"/><circle cx="7" cy="18" r="2.2"/><circle cx="17" cy="10" r="2.2"/><path d="M7 8.2v7.6M9.2 6h4.6A3.2 3.2 0 0 1 17 9.2"/></svg>`,
    github: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M9 19v-2.2c0-.9.3-1.5.8-1.9-2.5-.3-4.8-1.2-4.8-4.9 0-1 .4-1.9 1-2.6-.1-.3-.4-1.3.1-2.6 0 0 .8-.3 2.7 1a9 9 0 0 1 4.4 0c1.9-1.3 2.7-1 2.7-1 .5 1.3.2 2.3.1 2.6.6.7 1 1.6 1 2.6 0 3.7-2.3 4.6-4.8 4.9.5.4.9 1.1.9 2.2V19"/></svg>`,
    vscode: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16.5 3.5L20 5.2v13.6l-3.5 1.7-9-8 9-9z"/><path d="M4 8.5L13 15.5M13 8.5L4 15.5"/></svg>`,
    linux: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7.5 10l3 2.5-3 2.5M12.5 15h4"/></svg>`,
    threejs: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><polygon points="12 3 21 19 3 19"/><polygon points="12 9 16.5 17 7.5 17"/></svg>`,
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function safeReadStorage(key) {
    try {
      const raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
    } catch (_err) {
      /* Storage blocked */
    }
  }

  function normalizeKey(str) {
    return String(str || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
  }

  function formatDate(iso) {
    if (!iso) return "—";
    return String(iso).slice(0, 10);
  }

  function formatSyncClock(ts) {
    try {
      const d = new Date(ts);
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch (_err) {
      return "LIVE";
    }
  }

  async function initCodeStation(opts) {
    const root = document.getElementById("dest-lab");
    if (!root) return;
    const onNoteOpened = (opts && opts.onNoteOpened) || (() => {});
    const onAuraChange = (opts && opts.onAuraChange) || (() => {});
    const setupRailTabs = opts && opts.setupRailTabs;

    // Elements
    const projectListEl = document.getElementById("lab-project-list");
    const projectDetailEl = document.getElementById("lab-project-detail");
    const ghSyncBtn = document.getElementById("lab-gh-refresh-btn");
    const ghStatusEl = document.getElementById("lab-gh-sync-status");
    const ghReposEl = document.getElementById("lab-gh-repo-grid");

    const techFiltersEl = document.getElementById("lab-tech-filters");
    const techGridEl = document.getElementById("lab-tech-grid");
    const techNameEl = document.getElementById("lab-tech-name");
    const techTierEl = document.getElementById("lab-tech-tier");
    const techDescEl = document.getElementById("lab-tech-desc");
    const techCtxEl = document.getElementById("lab-tech-context");
    const techUsedInEl = document.getElementById("lab-tech-usedin");

    const logFiltersEl = document.getElementById("lab-log-filters");
    const devLogListEl = document.getElementById("lab-devlog-list");
    const workflowListEl = document.getElementById("lab-workflow-list");

    const learnActiveGridEl = document.getElementById("lab-learn-active-grid");
    const learnExploreGridEl = document.getElementById("lab-learn-explore-grid");
    const learnNameEl = document.getElementById("lab-learn-name");
    const learnStageEl = document.getElementById("lab-learn-stage");
    const learnDescEl = document.getElementById("lab-learn-desc");
    const learnRangeEl = document.getElementById("lab-learn-range");
    const learnPctEl = document.getElementById("lab-learn-pct");
    const learnResetBtn = document.getElementById("lab-learn-reset-btn");

    const labForm = document.getElementById("lab-term-form");
    const labInput = document.getElementById("lab-term-input");
    const labOutput = document.getElementById("lab-term-output");
    const auraSlider = document.getElementById("aura-tuner");
    const auraVal = document.getElementById("aura-tuner-val");

    if (setupRailTabs) {
      setupRailTabs("[data-rail='lab']", "[data-realm-panel='lab']", (tabKey) => {
        if (tabKey === "experiments" && labInput) {
          global.setTimeout(() => labInput.focus(), 60);
        }
      });
    }

    if (auraSlider && auraVal) {
      auraSlider.addEventListener("input", () => {
        const val = Number(auraSlider.value);
        auraVal.textContent = `${val.toFixed(1)}x`;
        onAuraChange(val);
      });
    }

    // State
    let db = null;
    let ghRepos = [];
    let ghLastSyncTs = 0;
    let activeProjectId = null;
    let activeTechId = null;
    let activeTechFilter = "all";
    let activeLogFilter = "all";
    let activeTrackId = null;
    let learnProgressOverrides = safeReadStorage(LEARN_PROGRESS_KEY) || {};

    // Load central JSON content system
    try {
      const resp = await global.fetch(DATA_URL, { cache: "no-store" });
      if (resp.ok) {
        db = await resp.json();
      }
    } catch (_err) {
      /* Handled below */
    }

    if (!db) {
      if (ghStatusEl) {
        ghStatusEl.textContent = "LOCAL JSON DATA UNAVAILABLE — SERVE OVER HTTP OR GITHUB PAGES";
      }
      return;
    }

    const cachedGh = safeReadStorage(GH_CACHE_KEY);
    if (cachedGh && Array.isArray(cachedGh.repos)) {
      ghRepos = cachedGh.repos;
      ghLastSyncTs = cachedGh.syncedAt || 0;
    }

    function findRepoBySlug(slug) {
      if (!slug) return null;
      const target = slug.toLowerCase();
      return ghRepos.find((r) => String(r.name || "").toLowerCase() === target) || null;
    }

    // Helper: aggregate technologies used in projects without ever marking "mastered"
    function getProjectsForTech(techName) {
      const needle = normalizeKey(techName);
      const list = Array.isArray(db.projects) ? db.projects : [];
      return list.filter((p) =>
        (p.technologies || []).some((t) => {
          const tk = normalizeKey(t);
          return tk === needle || tk.includes(needle) || needle.includes(tk);
        })
      );
    }

    // ----------------------------------------------------------------------
    // 1. PROJECT ARCHIVE + GITHUB REPOSITORY LIVE STREAM
    // ----------------------------------------------------------------------
    function renderProjectDetail(project) {
      if (!projectDetailEl || !project) return;
      const liveRepo = findRepoBySlug(project.repo);
      const repoUrl = (liveRepo && liveRepo.html_url) || project.githubUrl;
      const description =
        project.description || (liveRepo && liveRepo.description) || "Public software repository.";

      projectDetailEl.innerHTML = "";

      const mediaWrap = el("div", "lpd-media");
      if (project.screenshot) {
        const img = document.createElement("img");
        img.src = project.screenshot;
        img.alt = `${project.name} preview`;
        img.loading = "lazy";
        mediaWrap.appendChild(img);
      } else {
        const wire = el("div", "lpd-wireframe");
        wire.appendChild(el("span", "lpd-wf-tag", "REPOSITORY BLUEPRINT"));
        wire.appendChild(el("strong", null, project.repo || project.name));
        wire.appendChild(
          el(
            "small",
            null,
            liveRepo && liveRepo.language ? `PRIMARY LANGUAGE // ${liveRepo.language.toUpperCase()}` : "ACTIVE BUILD"
          )
        );
        mediaWrap.appendChild(wire);
      }

      const info = el("div", "lpd-info");
      const head = el("div", "lpd-head");
      const titleWrap = el("div");
      titleWrap.appendChild(el("strong", "lpd-title", project.name));
      if (liveRepo) {
        titleWrap.appendChild(
          el(
            "span",
            "lpd-live-meta",
            `★ ${liveRepo.stargazers_count || 0} · ${liveRepo.language || "Multi"} · Updated ${formatDate(liveRepo.pushed_at)}`
          )
        );
      }
      head.appendChild(titleWrap);
      head.appendChild(el("span", `lsr-badge ${project.status === "Active" ? "crimson" : ""}`, (project.status || "ACTIVE").toUpperCase()));
      info.appendChild(head);

      info.appendChild(el("p", "lpd-desc", description));

      const techRow = el("div", "lpd-tech-row");
      (project.technologies || []).forEach((t) => {
        techRow.appendChild(el("span", "lpd-tech-tag", t));
      });
      if (liveRepo && liveRepo.language && !(project.technologies || []).some((t) => normalizeKey(t) === normalizeKey(liveRepo.language))) {
        techRow.appendChild(el("span", "lpd-tech-tag is-detected", `${liveRepo.language} (GitHub)`));
      }
      info.appendChild(techRow);

      if (Array.isArray(project.highlights) && project.highlights.length) {
        const ul = el("ul", "lpd-highlights");
        project.highlights.forEach((h) => {
          ul.appendChild(el("li", null, h));
        });
        info.appendChild(ul);
      }

      const actions = el("div", "lpd-actions");
      if (repoUrl) {
        const ghLink = el("a", "lpd-link-btn", "VIEW ON GITHUB");
        ghLink.href = repoUrl;
        ghLink.target = "_blank";
        ghLink.rel = "noopener noreferrer";
        actions.appendChild(ghLink);
      }
      if (project.liveUrl) {
        const liveLink = el("a", "lpd-link-btn is-secondary", "OPEN DEPLOYMENT");
        liveLink.href = project.liveUrl;
        liveLink.target = "_blank";
        liveLink.rel = "noopener noreferrer";
        actions.appendChild(liveLink);
      }
      info.appendChild(actions);

      projectDetailEl.appendChild(mediaWrap);
      projectDetailEl.appendChild(info);
    }

    function renderProjects() {
      if (!projectListEl) return;
      const curated = Array.isArray(db.projects) ? db.projects.slice() : [];
      // Automatically surface any newly created public GitHub repo not yet entered in data/code-station.json
      const knownSlugs = new Set(curated.map((p) => String(p.repo || "").toLowerCase()));
      ghRepos.forEach((rp) => {
        const slug = String(rp.name || "").toLowerCase();
        if (!slug || knownSlugs.has(slug) || rp.fork) return;
        curated.push({
          id: `gh-${slug}`,
          repo: rp.name,
          name: rp.name,
          status: "GitHub Repo",
          featured: false,
          technologies: rp.language ? [rp.language] : [],
          description: rp.description || "Public GitHub repository detected automatically via GitHub API.",
          screenshot: null,
          githubUrl: rp.html_url,
          liveUrl: rp.homepage || null,
          highlights: [
            `Auto-synced from public GitHub API (${formatDate(rp.pushed_at)})`,
            "Add structured screenshots and highlights anytime in data/code-station.json",
          ],
        });
      });

      if (!activeProjectId && curated.length) {
        activeProjectId = curated[0].id;
      }

      projectListEl.innerHTML = "";
      curated.forEach((proj) => {
        const liveRepo = findRepoBySlug(proj.repo);
        const btn = el("button", `lab-proj-card${proj.id === activeProjectId ? " is-active" : ""}`);
        btn.type = "button";
        btn.setAttribute("aria-pressed", String(proj.id === activeProjectId));

        const top = el("div", "lpc-top");
        top.appendChild(el("strong", null, proj.name));
        top.appendChild(el("span", "lpc-status", proj.status || "Active"));
        btn.appendChild(top);

        const sub = el(
          "div",
          "lpc-meta",
          liveRepo
            ? `${liveRepo.language || "Web"} · ★ ${liveRepo.stargazers_count || 0} · ${formatDate(liveRepo.pushed_at)}`
            : (proj.technologies || []).slice(0, 3).join(" · ")
        );
        btn.appendChild(sub);

        btn.addEventListener("click", () => {
          activeProjectId = proj.id;
          renderProjects();
        });
        projectListEl.appendChild(btn);
      });

      const selected = curated.find((p) => p.id === activeProjectId) || curated[0];
      if (selected) renderProjectDetail(selected);
    }

    function renderGitHubRepos() {
      if (!ghReposEl) return;
      if (ghStatusEl) {
        ghStatusEl.textContent = ghLastSyncTs
          ? `GITHUB PUBLIC API · SYNCED ${formatSyncClock(ghLastSyncTs)} (${ghRepos.length} REPOS)`
          : "CONNECTING TO PUBLIC GITHUB API...";
      }
      ghReposEl.innerHTML = "";
      if (!ghRepos.length) {
        ghReposEl.appendChild(el("div", "lab-gh-empty", "No cached repository data yet. Click SYNC GITHUB or check network."));
        return;
      }
      ghRepos.forEach((rp) => {
        const card = el("a", "lab-gh-card");
        card.href = rp.html_url;
        card.target = "_blank";
        card.rel = "noopener noreferrer";

        const head = el("div", "lgc-head");
        head.appendChild(el("strong", null, rp.name));
        head.appendChild(el("span", "lgc-stars", `★ ${rp.stargazers_count || 0}`));
        card.appendChild(head);

        card.appendChild(el("p", "lgc-desc", rp.description || "Public GitHub repository"));

        const foot = el("div", "lgc-foot");
        foot.appendChild(el("span", "lgc-lang", rp.language || "Code"));
        foot.appendChild(el("span", "lgc-date", `Updated ${formatDate(rp.pushed_at)}`));
        card.appendChild(foot);

        ghReposEl.appendChild(card);
      });
    }

    // ----------------------------------------------------------------------
    // 2. CORE STACK — STRUCTURED TECHNOLOGY DATABASE (NO FAKE MASTERY)
    // ----------------------------------------------------------------------
    function getAllTechnologies() {
      const base = Array.isArray(db.technologies) ? db.technologies.slice() : [];
      const knownKeys = new Set(base.map((t) => normalizeKey(t.name)));
      // Detect new repo languages accurately as "detected" / "exploring", never falsely marking mastered
      ghRepos.forEach((rp) => {
        if (!rp.language) return;
        const langKey = normalizeKey(rp.language);
        if (knownKeys.has(langKey)) return;
        knownKeys.add(langKey);
        base.push({
          id: `repo-lang-${langKey}`,
          name: rp.language,
          icon: ICONS[langKey] ? langKey : "rest",
          tone: "cyan",
          status: "exploring",
          context: `Detected via Public GitHub Repo (${rp.name})`,
          description: "Detected from public GitHub repository metadata. Categorized neutrally without assuming mastery.",
        });
      });
      return base;
    }

    function renderTechDetail(tech) {
      if (!tech) return;
      const tierMap = {
        applied: "APPLIED IN PROJECTS",
        learning: "ACTIVE LEARNING TRACK",
        exploring: "EXPLORING / REPO DETECTED",
      };
      if (techNameEl) techNameEl.textContent = tech.name;
      if (techTierEl) {
        techTierEl.textContent = tierMap[tech.status] || "TRACKED TECH";
        techTierEl.classList.toggle("crimson", tech.status === "learning");
      }
      if (techDescEl) techDescEl.textContent = tech.description;
      if (techCtxEl) techCtxEl.textContent = tech.context;
      if (techUsedInEl) {
        const linked = getProjectsForTech(tech.name);
        techUsedInEl.textContent = linked.length
          ? linked.map((p) => p.name).join(" · ")
          : "Conceptual / Foundation Track";
      }
    }

    function renderTechStack() {
      if (!techGridEl) return;
      const allTech = getAllTechnologies();
      const filtered =
        activeTechFilter === "all"
          ? allTech
          : allTech.filter((t) => t.status === activeTechFilter);

      if (techFiltersEl) {
        techFiltersEl.querySelectorAll("[data-tech-filter]").forEach((btn) => {
          btn.classList.toggle("is-active", btn.dataset.techFilter === activeTechFilter);
        });
      }

      if (!filtered.some((t) => t.id === activeTechId) && filtered.length) {
        activeTechId = filtered[0].id;
      }

      techGridEl.innerHTML = "";
      filtered.forEach((tech) => {
        const btn = el("button", `lab-tech-node${tech.id === activeTechId ? " is-selected" : ""}`);
        btn.type = "button";
        btn.dataset.tech = tech.id;
        btn.setAttribute("aria-pressed", String(tech.id === activeTechId));

        const ico = el("span", `ltn-icon tone-${tech.tone || "cyan"}`);
        ico.setAttribute("aria-hidden", "true");
        ico.innerHTML = ICONS[tech.icon] || ICONS.rest;

        const meta = el("span", "ltn-meta");
        meta.appendChild(el("strong", null, tech.name));
        meta.appendChild(el("small", `status-${tech.status}`, (tech.status || "applied").toUpperCase()));

        btn.appendChild(ico);
        btn.appendChild(meta);
        btn.addEventListener("click", () => {
          activeTechId = tech.id;
          renderTechStack();
        });
        techGridEl.appendChild(btn);
      });

      const current = filtered.find((t) => t.id === activeTechId) || filtered[0];
      if (current) renderTechDetail(current);
    }

    if (techFiltersEl) {
      techFiltersEl.querySelectorAll("[data-tech-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeTechFilter = btn.dataset.techFilter || "all";
          renderTechStack();
        });
      });
    }

    // ----------------------------------------------------------------------
    // 3. DEVELOPMENT LOG & WORKFLOW PIPELINE
    // ----------------------------------------------------------------------
    function renderDevLog() {
      if (!devLogListEl) return;
      const entries = (Array.isArray(db.devLog) ? db.devLog.slice() : []).sort((a, b) =>
        String(b.date || "").localeCompare(String(a.date || ""))
      );
      const visible =
        activeLogFilter === "all"
          ? entries
          : entries.filter((e) => e.type === activeLogFilter);

      if (logFiltersEl) {
        logFiltersEl.querySelectorAll("[data-log-filter]").forEach((btn) => {
          btn.classList.toggle("is-active", btn.dataset.logFilter === activeLogFilter);
        });
      }

      devLogListEl.innerHTML = "";
      visible.forEach((item) => {
        const row = el("article", "lab-log-entry");
        const rail = el("div", "lle-rail");
        rail.appendChild(el("span", "lle-date", item.date));
        rail.appendChild(el("span", `lle-type type-${item.type || "update"}`, (item.type || "update").toUpperCase()));

        const body = el("div", "lle-body");
        const top = el("div", "lle-head");
        top.appendChild(el("strong", null, item.title));
        if (item.project) top.appendChild(el("code", "lle-proj", item.project));
        body.appendChild(top);
        body.appendChild(el("p", null, item.summary));

        row.appendChild(rail);
        row.appendChild(body);
        devLogListEl.appendChild(row);
      });
    }

    function renderWorkflow() {
      if (!workflowListEl) return;
      const stages = Array.isArray(db.workflow) ? db.workflow : [];
      workflowListEl.innerHTML = "";
      stages.forEach((st, idx) => {
        const card = el("article", `lab-stage-card${idx === 0 ? " is-selected" : ""}`);
        card.appendChild(el("div", "lsc-index", st.index || `0${idx + 1}`));
        const body = el("div", "lsc-body");
        const head = el("div", "lsc-head");
        head.appendChild(el("strong", null, st.title));
        head.appendChild(el("span", "lsc-tag", st.tag));
        body.appendChild(head);
        body.appendChild(el("p", null, st.summary));
        card.appendChild(body);
        card.addEventListener("click", () => {
          workflowListEl.querySelectorAll(".lab-stage-card").forEach((c) => c.classList.toggle("is-selected", c === card));
        });
        workflowListEl.appendChild(card);
      });
    }

    if (logFiltersEl) {
      logFiltersEl.querySelectorAll("[data-log-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeLogFilter = btn.dataset.logFilter || "all";
          renderDevLog();
        });
      });
    }

    // ----------------------------------------------------------------------
    // 4. LEARNING TRACKS — DYNAMIC & INTERACTIVE PROGRESS TRACKING
    // ----------------------------------------------------------------------
    function getTrackProgress(track) {
      const ov = learnProgressOverrides[track.id];
      return Number.isFinite(ov) ? Math.max(0, Math.min(100, ov)) : Number(track.progress) || 0;
    }

    function renderLearningDetail(track) {
      if (!track) return;
      const pct = getTrackProgress(track);
      if (learnNameEl) learnNameEl.textContent = track.name;
      if (learnStageEl) {
        learnStageEl.textContent = `${track.stage.toUpperCase()} · ${pct}%`;
        learnStageEl.classList.toggle("crimson", track.category === "learning");
      }
      if (learnDescEl) learnDescEl.textContent = track.description;
      if (learnRangeEl) learnRangeEl.value = String(pct);
      if (learnPctEl) learnPctEl.textContent = `${pct}%`;
    }

    function renderLearningTracks() {
      const tracks = Array.isArray(db.learningTracks) ? db.learningTracks : [];
      if (!activeTrackId && tracks.length) activeTrackId = tracks[0].id;

      const buildGroup = (container, category) => {
        if (!container) return;
        container.innerHTML = "";
        tracks
          .filter((t) => t.category === category)
          .forEach((tr) => {
            const pct = getTrackProgress(tr);
            const btn = el(
              "button",
              `lab-chip ${category === "learning" ? "learn" : "explore"}${tr.id === activeTrackId ? " is-selected" : ""}`
            );
            btn.type = "button";
            btn.appendChild(document.createTextNode(`${tr.name} `));
            btn.appendChild(el("em", null, `${pct}%`));
            btn.addEventListener("click", () => {
              activeTrackId = tr.id;
              renderLearningTracks();
            });
            container.appendChild(btn);
          });
      };

      buildGroup(learnActiveGridEl, "learning");
      buildGroup(learnExploreGridEl, "exploring");

      const current = tracks.find((t) => t.id === activeTrackId) || tracks[0];
      if (current) renderLearningDetail(current);
    }

    if (learnRangeEl) {
      learnRangeEl.addEventListener("input", () => {
        const tracks = Array.isArray(db.learningTracks) ? db.learningTracks : [];
        const current = tracks.find((t) => t.id === activeTrackId);
        if (!current) return;
        const nextPct = Math.max(0, Math.min(100, Number(learnRangeEl.value) || 0));
        learnProgressOverrides[current.id] = nextPct;
        safeWriteStorage(LEARN_PROGRESS_KEY, learnProgressOverrides);
        renderLearningTracks();
      });
    }

    if (learnResetBtn) {
      learnResetBtn.addEventListener("click", () => {
        learnProgressOverrides = {};
        safeWriteStorage(LEARN_PROGRESS_KEY, {});
        renderLearningTracks();
      });
    }

    // ----------------------------------------------------------------------
    // 5. GITHUB API PERIODIC SYNC (PUBLIC UNAUTHENTICATED ENDPOINTS ONLY)
    // ----------------------------------------------------------------------
    async function syncGitHubPublicRepos(forceStatusLabel) {
      const ghCfg = db.github || {};
      const user = ghCfg.username || "Sunanda-technophiles";
      const perPage = ghCfg.perPage || 20;
      if (ghStatusEl && forceStatusLabel) ghStatusEl.textContent = forceStatusLabel;
      if (ghSyncBtn) ghSyncBtn.disabled = true;

      try {
        const resp = await global.fetch(
          `https://api.github.com/users/${encodeURIComponent(user)}/repos?sort=updated&per_page=${perPage}`,
          { headers: { Accept: "application/vnd.github+json" } }
        );
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data)) {
            ghRepos = data.map((rp) => ({
              name: rp.name,
              description: rp.description,
              language: rp.language,
              stargazers_count: rp.stargazers_count || 0,
              pushed_at: rp.pushed_at,
              html_url: rp.html_url,
              homepage: rp.homepage,
              fork: Boolean(rp.fork),
            }));
            ghLastSyncTs = Date.now();
            safeWriteStorage(GH_CACHE_KEY, { repos: ghRepos, syncedAt: ghLastSyncTs });
            renderProjects();
            renderGitHubRepos();
            renderTechStack();
          }
        } else if (ghStatusEl) {
          ghStatusEl.textContent = `GITHUB API HTTP ${resp.status} · USING CACHED SNAPSHOT`;
        }
      } catch (_err) {
        if (ghStatusEl) {
          ghStatusEl.textContent = ghLastSyncTs
            ? `OFFLINE MODE · LAST SYNC ${formatSyncClock(ghLastSyncTs)}`
            : "GITHUB API UNREACHABLE";
        }
      } finally {
        if (ghSyncBtn) ghSyncBtn.disabled = false;
      }
    }

    if (ghSyncBtn) {
      ghSyncBtn.addEventListener("click", () => syncGitHubPublicRepos("SYNCING PUBLIC GITHUB API..."));
    }

    // ----------------------------------------------------------------------
    // 6. INTERACTIVE STATION SHELL (WIRED DIRECTLY TO LIVE DB + GITHUB)
    // ----------------------------------------------------------------------
    if (labForm && labInput && labOutput) {
      const history = [];
      let historyIdx = -1;

      function resolveCommand(cmd) {
        const allTech = getAllTechnologies();
        const tracks = Array.isArray(db.learningTracks) ? db.learningTracks : [];
        const projects = Array.isArray(db.projects) ? db.projects : [];
        const logs = Array.isArray(db.devLog) ? db.devLog : [];
        const owner = db.owner || {};

        switch (cmd) {
          case "help":
            return "Commands: whoami | projects | applied | learning | emerging | devlog | github | sync | philosophy | clear";
          case "whoami":
            return `${owner.name || "Sunanda Dey"} · ${owner.role || "Software Developer"}`;
          case "projects":
            return `Archive (${projects.length}): ${projects.map((p) => `${p.name} [${p.status}]`).join(" | ")}`;
          case "applied":
            return `Applied (${allTech.filter((t) => t.status === "applied").length}): ${allTech
              .filter((t) => t.status === "applied")
              .map((t) => t.name)
              .join(", ")}`;
          case "learning":
            return `Learning: ${tracks
              .filter((t) => t.category === "learning")
              .map((t) => `${t.name} (${getTrackProgress(t)}%)`)
              .join(", ")}`;
          case "emerging":
            return `Exploring: ${tracks
              .filter((t) => t.category === "exploring")
              .map((t) => t.name)
              .join(", ")}`;
          case "devlog":
            return logs.length
              ? `Latest [${logs[0].date}]: ${logs[0].title} (${logs[0].project})`
              : "No development log entries.";
          case "github":
            return ghRepos.length
              ? `Public Repos (${ghRepos.length}): ${ghRepos.map((r) => `${r.name} [${r.language || "Code"}, ★${r.stargazers_count}]`).join(" | ")}`
              : "GitHub cache empty — run 'sync' to fetch live repositories.";
          case "tools":
            return (db.workflow || []).map((w) => `${w.title}: ${w.tag}`).join(" | ");
          case "philosophy":
            onNoteOpened("lab-philosophy");
            return owner.philosophy || "Learn by shipping real code, keep craft intentional.";
          default:
            return null;
        }
      }

      function runLabCommand(raw) {
        const clean = (raw || "").trim();
        if (!clean) return;
        const cmd = clean.toLowerCase();
        history.push(clean);
        historyIdx = history.length;

        if (cmd === "clear") {
          labOutput.innerHTML = "";
          return;
        }

        const row = el("div", "lab-line");
        const promptSpan = el("span", "lab-prompt", "station:~$");
        const cmdSpan = el("span", null, clean);
        row.appendChild(promptSpan);
        row.appendChild(cmdSpan);
        labOutput.appendChild(row);

        if (cmd === "sync") {
          const out = el("div", "lab-out", "Refreshing public GitHub repositories...");
          labOutput.appendChild(out);
          labOutput.scrollTop = labOutput.scrollHeight;
          syncGitHubPublicRepos("SYNCING PUBLIC GITHUB API...").then(() => {
            out.textContent = `Synced ${ghRepos.length} public repositories from GitHub.`;
          });
          return;
        }

        const responseText = resolveCommand(cmd);
        const out = el("div", "lab-out", responseText || `Unknown command '${clean}'. Type 'help'.`);
        labOutput.appendChild(out);
        labOutput.scrollTop = labOutput.scrollHeight;
      }

      labForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const raw = labInput.value;
        labInput.value = "";
        runLabCommand(raw);
      });

      labInput.addEventListener("keydown", (e) => {
        if (!history.length) return;
        if (e.key === "ArrowUp") {
          e.preventDefault();
          historyIdx = Math.max(0, historyIdx - 1);
          labInput.value = history[historyIdx] || "";
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          historyIdx = Math.min(history.length, historyIdx + 1);
          labInput.value = history[historyIdx] || "";
        }
      });

      document.querySelectorAll("[data-lab-cmd]").forEach((pill) => {
        pill.addEventListener("click", () => {
          runLabCommand(pill.dataset.labCmd);
          labInput.focus();
        });
      });
    }

    // Initial render + live GitHub sync + periodic background refresh
    renderProjects();
    renderGitHubRepos();
    renderTechStack();
    renderDevLog();
    renderWorkflow();
    renderLearningTracks();
    syncGitHubPublicRepos();

    const intervalMs = Math.max(60000, Number((db.github && db.github.refreshIntervalMs) || REFRESH_FALLBACK_MS));
    global.setInterval(() => {
      syncGitHubPublicRepos();
    }, intervalMs);
  }

  global.SUNANDA_CODE_STATION = { init: initCodeStation };
})(window);
