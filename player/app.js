/**
 * REDLINE MUSIC — Portfolio Snowfall + Floating Bottom-Right Mini Player.
 * Uses official SoundCloud Widget API & Apple Music embeds; never fakes playback.
 */
(function () {
  "use strict";

  // 1. Drifting Snowfall Background (pure black + subtle white/crimson flakes)
  function initSnowfall() {
    const canvas = document.getElementById("snow-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const flakes = Array.from({ length: 95 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.8 + Math.random() * 1.9,
      vy: 0.35 + Math.random() * 0.85,
      vx: -0.25 + Math.random() * 0.5,
      alpha: 0.18 + Math.random() * 0.55,
      crimson: i % 7 === 0,
    }));

    window.addEventListener("resize", () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    function tick() {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.x += f.vx;
        f.y += f.vy;
        if (f.y > height) {
          f.y = -4;
          f.x = Math.random() * width;
        }
        if (f.x > width) f.x = 0;
        if (f.x < 0) f.x = width;

        ctx.fillStyle = f.crimson
          ? `rgba(220, 20, 60, ${f.alpha})`
          : `rgba(245, 245, 245, ${f.alpha})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      window.requestAnimationFrame(tick);
    }
    tick();
  }

  // 2. Top Nav Menu Toggle
  function initMenu() {
    const toggle = document.getElementById("menu-toggle");
    const links = document.getElementById("menu-links");
    if (!toggle || !links) return;
    toggle.addEventListener("click", () => {
      const open = links.hasAttribute("hidden");
      if (open) {
        links.removeAttribute("hidden");
      } else {
        links.setAttribute("hidden", "");
      }
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  // 3. Floating Mini Player + Expandable Queue Drawer
  const tracks = window.REDLINE_TRACKS || [];
  const providers = window.REDLINE_PROVIDERS;

  const state = {
    currentIdx: 0,
    preferredMode: "auto",
    activeProvider: null,
    playbackState: "idle",
    durationMs: 0,
    volume: 80,
    isSeeking: false,
    drawerOpen: false,
  };

  const el = {
    drawer: document.getElementById("player-drawer"),
    drawerToggle: document.getElementById("drawer-toggle"),
    dockMetaBtn: document.getElementById("dock-meta-btn"),
    artwork: document.getElementById("track-artwork"),
    title: document.getElementById("track-title"),
    artist: document.getElementById("track-artist"),
    statusBadge: document.getElementById("status-badge"),
    statusLabel: document.getElementById("status-label"),
    statusDetail: document.getElementById("status-detail"),
    statusActions: document.getElementById("status-actions"),
    mount: document.getElementById("provider-mount"),
    btnPrev: document.getElementById("btn-prev"),
    btnPlay: document.getElementById("btn-play"),
    btnNext: document.getElementById("btn-next"),
    seekSlider: document.getElementById("seek-slider"),
    timeCurrent: document.getElementById("time-current"),
    timeTotal: document.getElementById("time-total"),
    volumeSlider: document.getElementById("volume-slider"),
    volumeReadout: document.getElementById("volume-readout"),
    controlsNote: document.getElementById("controls-note"),
    vizBars: document.getElementById("visualizer-bars"),
    playlist: document.getElementById("playlist-list"),
    modeButtons: Array.from(document.querySelectorAll(".mode-btn")),
  };

  function setDrawerOpen(open) {
    state.drawerOpen = open;
    el.drawer.classList.toggle("is-open", open);
    el.drawer.setAttribute("aria-hidden", String(!open));
    el.drawerToggle.setAttribute("aria-expanded", String(open));
    el.drawerToggle.textContent = open ? "-" : "+";
  }

  function formatMs(ms) {
    if (!ms || ms < 0) return "00:00";
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  function buildMiniEqualizer() {
    el.vizBars.innerHTML = "";
    for (let i = 0; i < 6; i += 1) {
      const bar = document.createElement("span");
      bar.className = "vbar";
      bar.style.setProperty("--max-h", `${6 + ((i * 3) % 6)}px`);
      bar.style.setProperty("--dur", `${(0.5 + (i % 3) * 0.15).toFixed(2)}s`);
      bar.style.setProperty("--delay", `${(i * 0.08).toFixed(2)}s`);
      el.vizBars.appendChild(bar);
    }
  }

  function resolveProviderForTrack(track) {
    if (state.preferredMode !== "auto") {
      return providers.get(state.preferredMode);
    }
    const sc = providers.get("soundcloud");
    if (sc && sc.hasTrack(track)) return sc;
    return providers.get("appleMusic");
  }

  function renderPlaylist() {
    el.playlist.innerHTML = "";
    tracks.forEach((track, idx) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "track-item" + (idx === state.currentIdx ? " is-selected" : "");

      const scOk = providers.get("soundcloud").hasTrack(track);
      const amOk = providers.get("appleMusic").hasTrack(track);

      btn.innerHTML = `
        <span class="track-idx">${String(track.index).padStart(2, "0")}</span>
        <span class="track-info">
          <span class="track-info-title"></span>
          <span class="track-info-artist"></span>
        </span>
        <span class="track-badges">
          <span class="pbadge ${scOk ? "" : "is-off"}">${scOk ? "SC" : "SC:N/A"}</span>
          <span class="pbadge ${amOk ? "" : "is-off"}">AM</span>
        </span>
      `;
      btn.querySelector(".track-info-title").textContent = track.title;
      btn.querySelector(".track-info-artist").textContent = track.artist;
      btn.addEventListener("click", () => selectTrack(idx));
      li.appendChild(btn);
      el.playlist.appendChild(li);
    });
  }

  function updateModeButtons(track) {
    el.modeButtons.forEach((btn) => {
      const mode = btn.dataset.mode;
      btn.classList.toggle("is-active", mode === state.preferredMode);
      if (mode !== "auto") {
        const p = providers.get(mode);
        btn.classList.toggle("is-unavailable", !(p && p.hasTrack(track)));
      } else {
        btn.classList.remove("is-unavailable");
      }
    });
  }

  function updateControlsCapability(provider) {
    const canControl = Boolean(provider && provider.supportsProgrammaticControls);
    const track = tracks[state.currentIdx];
    const hasCurrent = Boolean(provider && provider.hasTrack(track));
    const enabled = canControl && hasCurrent;

    el.btnPlay.disabled = !enabled;
    el.seekSlider.disabled = !enabled;
    el.volumeSlider.disabled = !enabled;

    if (!hasCurrent) {
      el.controlsNote.textContent = "Track unavailable on selected provider.";
    } else if (!canControl) {
      el.controlsNote.textContent =
        "Apple Music embed active: open drawer (+) and use in-widget Play button (30s preview without subscription).";
    } else {
      el.controlsNote.textContent = "SoundCloud Widget API active: Play, Pause, Seek, Volume enabled.";
    }
  }

  function applyStatus(status) {
    state.playbackState = status.state;
    el.statusLabel.textContent = status.label;
    el.statusDetail.textContent = status.detail || "";
    el.statusActions.innerHTML = "";
    el.statusBadge.className = "status-badge";

    const isPlaying = status.state === "playing";
    const isEmbed = status.state === "embed_ready";
    const isUnavailable = status.state === "unavailable";

    if (isPlaying) {
      el.statusBadge.textContent = "PLAYING";
      el.statusBadge.classList.add("status-playing");
      el.btnPlay.innerHTML = "&#10074;&#10074;";
    } else if (isEmbed) {
      el.statusBadge.textContent = "EMBED";
      el.statusBadge.classList.add("status-embed");
      el.btnPlay.innerHTML = "&#9654;";
    } else if (isUnavailable) {
      el.statusBadge.textContent = "UNAVAILABLE";
      el.statusBadge.classList.add("status-unavailable");
      el.btnPlay.innerHTML = "&#9654;";
    } else {
      el.statusBadge.textContent = status.state.toUpperCase();
      el.statusBadge.classList.add("status-idle");
      el.btnPlay.innerHTML = "&#9654;";
    }

    const vizActive = isPlaying && state.activeProvider && state.activeProvider.supportsVisualizer;
    el.vizBars.classList.toggle("is-active", Boolean(vizActive));

    const track = tracks[state.currentIdx];
    const apple = providers.get("appleMusic");
    if (isUnavailable && state.activeProvider && state.activeProvider.id !== "appleMusic" && apple.hasTrack(track)) {
      const switchBtn = document.createElement("button");
      switchBtn.type = "button";
      switchBtn.className = "status-action-btn";
      switchBtn.textContent = "> SWITCH TO APPLE MUSIC";
      switchBtn.addEventListener("click", () => {
        state.preferredMode = "appleMusic";
        selectTrack(state.currentIdx);
      });
      el.statusActions.appendChild(switchBtn);
    }
  }

  function selectTrack(idx) {
    if (!tracks.length) return;
    state.currentIdx = (idx + tracks.length) % tracks.length;
    const track = tracks[state.currentIdx];

    if (state.activeProvider) {
      state.activeProvider.unmount(el.mount);
    }

    const provider = resolveProviderForTrack(track);
    state.activeProvider = provider;
    state.durationMs = 0;

    el.title.textContent = track.title;
    el.artist.textContent = track.artist;
    el.artwork.src = track.artwork;
    el.artwork.alt = `${track.title} by ${track.artist}`;
    el.seekSlider.value = "0";
    el.timeCurrent.textContent = "00:00";
    el.timeTotal.textContent = "00:00";

    // Auto-open drawer when Apple Music embed is active so the user can see the native widget
    if (provider && !provider.supportsProgrammaticControls) {
      setDrawerOpen(true);
    }

    renderPlaylist();
    updateModeButtons(track);
    updateControlsCapability(provider);

    provider.mount(
      el.mount,
      track,
      { volume: state.volume },
      {
        onStatus: applyStatus,
        onDuration: (durMs) => {
          state.durationMs = durMs;
          el.timeTotal.textContent = formatMs(durMs);
        },
        onProgress: ({ currentMs, relativePosition }) => {
          el.timeCurrent.textContent = formatMs(currentMs);
          if (!state.isSeeking) {
            el.seekSlider.value = String(Math.round((relativePosition || 0) * 1000));
          }
        },
        onMetadata: (meta) => {
          if (meta && meta.artwork) el.artwork.src = meta.artwork;
        },
        onEnded: () => selectTrack(state.currentIdx + 1),
      }
    );
  }

  function bindPlayerEvents() {
    el.drawerToggle.addEventListener("click", () => setDrawerOpen(!state.drawerOpen));
    el.dockMetaBtn.addEventListener("click", () => setDrawerOpen(!state.drawerOpen));
    el.btnPrev.addEventListener("click", () => selectTrack(state.currentIdx - 1));
    el.btnNext.addEventListener("click", () => selectTrack(state.currentIdx + 1));

    el.btnPlay.addEventListener("click", () => {
      if (!state.activeProvider || !state.activeProvider.supportsProgrammaticControls) return;
      if (state.playbackState === "playing") {
        state.activeProvider.pause();
      } else {
        state.activeProvider.play();
      }
    });

    el.seekSlider.addEventListener("input", () => {
      state.isSeeking = true;
    });

    el.seekSlider.addEventListener("change", () => {
      state.isSeeking = false;
      if (!state.activeProvider || !state.activeProvider.supportsProgrammaticControls) return;
      state.activeProvider.seekTo(Number(el.seekSlider.value) / 1000);
    });

    el.volumeSlider.addEventListener("input", () => {
      state.volume = Number(el.volumeSlider.value);
      el.volumeReadout.textContent = `${state.volume}%`;
      if (state.activeProvider && state.activeProvider.supportsProgrammaticControls) {
        state.activeProvider.setVolume(state.volume);
      }
    });

    el.modeButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.preferredMode = btn.dataset.mode;
        selectTrack(state.currentIdx);
      });
    });
  }

  function init() {
    initSnowfall();
    initMenu();
    buildMiniEqualizer();
    bindPlayerEvents();
    selectTrack(0);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
