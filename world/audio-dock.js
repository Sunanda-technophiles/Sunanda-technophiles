/**
 * Bridges reused REDLINE_TRACKS + REDLINE_PROVIDERS into SUNANDA WORLD's floating audio pill
 * and exposes clean state hooks so THE MUSIC DIMENSION stays synchronized.
 */
(function (global) {
  "use strict";

  const listeners = new Set();
  let controller = null;

  function initAudioDock() {
    const tracks = global.REDLINE_TRACKS || [];
    const providers = global.REDLINE_PROVIDERS;
    if (!tracks.length || !providers) return;

    const state = {
      currentIdx: 0,
      preferredMode: "auto",
      activeProvider: null,
      playbackState: "idle",
      statusLabel: "READY",
      statusDetail: "Press Play or choose a track. Autoplay is off.",
      volume: 80,
      durationMs: 0,
      currentMs: 0,
      isSeeking: false,
      drawerOpen: false,
    };

    const el = {
      drawer: document.getElementById("audio-drawer"),
      toggleBtn: document.getElementById("audio-toggle-btn"),
      metaBtn: document.getElementById("audio-meta-btn"),
      artwork: document.getElementById("audio-artwork"),
      title: document.getElementById("audio-title"),
      artist: document.getElementById("audio-artist"),
      statusBadge: document.getElementById("status-badge"),
      statusLabel: document.getElementById("status-label"),
      statusDetail: document.getElementById("status-detail"),
      statusActions: document.getElementById("status-actions"),
      mount: document.getElementById("provider-mount"),
      btnPrev: document.getElementById("audio-prev"),
      btnPlay: document.getElementById("audio-play"),
      btnNext: document.getElementById("audio-next"),
      seekSlider: document.getElementById("seek-slider"),
      timeCurrent: document.getElementById("time-current"),
      timeTotal: document.getElementById("time-total"),
      volumeSlider: document.getElementById("volume-slider"),
      volumeReadout: document.getElementById("volume-readout"),
      controlsNote: document.getElementById("controls-note"),
      vizBars: document.getElementById("mini-eq"),
      playlist: document.getElementById("playlist-list"),
      modeButtons: Array.from(document.querySelectorAll(".mode-btn")),
    };

    function emitChange() {
      const snapshot = getSnapshot();
      listeners.forEach((fn) => fn(snapshot));
    }

    function getSnapshot() {
      const track = tracks[state.currentIdx];
      return {
        tracks,
        currentIdx: state.currentIdx,
        track,
        preferredMode: state.preferredMode,
        activeProvider: state.activeProvider,
        playbackState: state.playbackState,
        statusLabel: state.statusLabel,
        statusDetail: state.statusDetail,
        durationMs: state.durationMs,
        currentMs: state.currentMs,
      };
    }

    function setDrawerOpen(open) {
      state.drawerOpen = open;
      el.drawer.classList.toggle("is-open", open);
      el.drawer.setAttribute("aria-hidden", String(!open));
      el.toggleBtn.setAttribute("aria-expanded", String(open));
      el.toggleBtn.textContent = open ? "-" : "+";
    }

    function formatMs(ms) {
      if (!ms || ms < 0) return "00:00";
      const totalSec = Math.floor(ms / 1000);
      return `${String(Math.floor(totalSec / 60)).padStart(2, "0")}:${String(totalSec % 60).padStart(2, "0")}`;
    }

    function buildMiniEq() {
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

    function resolveProvider(track) {
      if (state.preferredMode !== "auto") return providers.get(state.preferredMode);
      const sc = providers.get("soundcloud");
      return sc && sc.hasTrack(track) ? sc : providers.get("appleMusic");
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

    function updateControls(provider) {
      const canControl = Boolean(provider && provider.supportsProgrammaticControls);
      const hasTrack = Boolean(provider && provider.hasTrack(tracks[state.currentIdx]));
      const enabled = canControl && hasTrack;

      el.btnPlay.disabled = !enabled;
      el.seekSlider.disabled = !enabled;
      el.volumeSlider.disabled = !enabled;

      if (!hasTrack) {
        el.controlsNote.textContent = "Track unavailable on selected provider.";
      } else if (!canControl) {
        el.controlsNote.textContent =
          "Apple Music embed active: use Play inside widget above (30s preview without subscription).";
      } else {
        el.controlsNote.textContent = "SoundCloud Widget API active: Play, Pause, Seek, Volume enabled.";
      }
    }

    function applyStatus(status) {
      state.playbackState = status.state;
      state.statusLabel = status.label;
      state.statusDetail = status.detail || "";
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

      emitChange();
    }

    function selectTrack(idx, openDrawerIfEmbed) {
      state.currentIdx = (idx + tracks.length) % tracks.length;
      const track = tracks[state.currentIdx];
      if (state.activeProvider) state.activeProvider.unmount(el.mount);

      const provider = resolveProvider(track);
      state.activeProvider = provider;
      state.durationMs = 0;
      state.currentMs = 0;

      el.title.textContent = track.title;
      el.artist.textContent = track.artist;
      el.artwork.src = track.artwork;
      el.artwork.alt = `${track.title} by ${track.artist}`;
      el.seekSlider.value = "0";
      el.timeCurrent.textContent = "00:00";
      el.timeTotal.textContent = "00:00";

      if (openDrawerIfEmbed && provider && !provider.supportsProgrammaticControls) {
        setDrawerOpen(true);
      }

      renderPlaylist();
      updateModeButtons(track);
      updateControls(provider);
      emitChange();

      provider.mount(
        el.mount,
        track,
        { volume: state.volume },
        {
          onStatus: applyStatus,
          onDuration: (durMs) => {
            state.durationMs = durMs;
            el.timeTotal.textContent = formatMs(durMs);
            emitChange();
          },
          onProgress: ({ currentMs, relativePosition }) => {
            state.currentMs = currentMs;
            el.timeCurrent.textContent = formatMs(currentMs);
            if (!state.isSeeking) {
              el.seekSlider.value = String(Math.round((relativePosition || 0) * 1000));
            }
            emitChange();
          },
          onMetadata: (meta) => {
            if (meta && meta.artwork) el.artwork.src = meta.artwork;
            emitChange();
          },
          onEnded: () => selectTrack(state.currentIdx + 1),
        }
      );
    }

    function togglePlay() {
      if (!state.activeProvider || !state.activeProvider.supportsProgrammaticControls) return;
      if (state.playbackState === "playing") {
        state.activeProvider.pause();
      } else {
        state.activeProvider.play();
      }
    }

    el.toggleBtn.addEventListener("click", () => setDrawerOpen(!state.drawerOpen));
    el.metaBtn.addEventListener("click", () => setDrawerOpen(!state.drawerOpen));
    el.btnPrev.addEventListener("click", () => selectTrack(state.currentIdx - 1, true));
    el.btnNext.addEventListener("click", () => selectTrack(state.currentIdx + 1, true));
    el.btnPlay.addEventListener("click", togglePlay);

    el.seekSlider.addEventListener("input", () => {
      state.isSeeking = true;
    });
    el.seekSlider.addEventListener("change", () => {
      state.isSeeking = false;
      if (state.activeProvider && state.activeProvider.supportsProgrammaticControls) {
        state.activeProvider.seekTo(Number(el.seekSlider.value) / 1000);
      }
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
        selectTrack(state.currentIdx, true);
      });
    });

    buildMiniEq();
    setDrawerOpen(false);
    selectTrack(0, false);

    controller = {
      selectTrack: (idx) => selectTrack(idx, true),
      next: () => selectTrack(state.currentIdx + 1, true),
      prev: () => selectTrack(state.currentIdx - 1, true),
      togglePlay,
      setMode: (mode) => {
        state.preferredMode = mode;
        selectTrack(state.currentIdx, true);
      },
      openDrawer: () => setDrawerOpen(true),
      getSnapshot,
    };
    emitChange();
  }

  global.SUNANDA_WORLD_AUDIO = {
    init: initAudioDock,
    subscribe(fn) {
      listeners.add(fn);
      if (controller) fn(controller.getSnapshot());
    },
    getController() {
      return controller;
    },
  };
})(window);
