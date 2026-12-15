/**
 * Bridges REDLINE_TRACKS + REDLINE_PROVIDERS into SUNANDA WORLD's bottom-right audio bar
 * and keeps THE MUSIC DIMENSION turntable, scrubber, visualiser, and playlist synchronized.
 */
(function (global) {
  "use strict";

  const listeners = new Set();
  let controller = null;

  function formatMs(ms) {
    if (!ms || ms < 0) return "0:00";
    const totalSec = Math.floor(ms / 1000);
    return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}`;
  }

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
        currentFormatted: formatMs(state.currentMs),
        totalFormatted: formatMs(state.durationMs),
      };
    }

    function emitChange() {
      const snapshot = getSnapshot();
      listeners.forEach((fn) => fn(snapshot));
    }

    function setDrawerOpen(open) {
      state.drawerOpen = open;
      if (el.drawer) {
        el.drawer.classList.toggle("is-open", open);
        el.drawer.setAttribute("aria-hidden", String(!open));
      }
      if (el.toggleBtn) {
        el.toggleBtn.setAttribute("aria-expanded", String(open));
        el.toggleBtn.textContent = open ? "-" : "+";
      }
    }

    function buildMiniEq() {
      if (!el.vizBars) return;
      el.vizBars.innerHTML = "";
      for (let i = 0; i < 6; i += 1) {
        const bar = document.createElement("span");
        bar.className = "vbar";
        bar.style.setProperty("--max-h", `${6 + ((i * 3) % 7)}px`);
        bar.style.setProperty("--dur", `${(0.48 + (i % 3) * 0.14).toFixed(2)}s`);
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
      if (!el.playlist) return;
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

      if (el.btnPlay) el.btnPlay.disabled = !enabled;
      if (el.seekSlider) el.seekSlider.disabled = !enabled;
      if (el.volumeSlider) el.volumeSlider.disabled = !enabled;

      if (el.controlsNote) {
        if (!hasTrack) {
          el.controlsNote.textContent = "Track unavailable on selected provider.";
        } else if (!canControl) {
          el.controlsNote.textContent =
            "Apple Music embed active: press Play inside the official widget (30s preview without subscription).";
        } else {
          el.controlsNote.textContent = "SoundCloud Widget API active: Play, Pause, Seek, Volume enabled.";
        }
      }
    }

    function applyStatus(status) {
      state.playbackState = status.state;
      state.statusLabel = status.label;
      state.statusDetail = status.detail || "";
      if (el.statusLabel) el.statusLabel.textContent = status.label;
      if (el.statusDetail) el.statusDetail.textContent = status.detail || "";
      if (el.statusActions) el.statusActions.innerHTML = "";
      if (el.statusBadge) el.statusBadge.className = "status-badge";

      const isPlaying = status.state === "playing";
      const isEmbed = status.state === "embed_ready";
      const isUnavailable = status.state === "unavailable";

      if (el.statusBadge && el.btnPlay) {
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
      }

      const vizActive = isPlaying && state.activeProvider && state.activeProvider.supportsVisualizer;
      if (el.vizBars) el.vizBars.classList.toggle("is-active", Boolean(vizActive));

      const track = tracks[state.currentIdx];
      const apple = providers.get("appleMusic");
      if (isUnavailable && state.activeProvider && state.activeProvider.id !== "appleMusic" && apple.hasTrack(track) && el.statusActions) {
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

    function selectTrack(idx) {
      if (idx < 0) idx = tracks.length - 1;
      if (idx >= tracks.length) idx = 0;

      if (state.activeProvider && state.activeProvider.destroy) {
        state.activeProvider.destroy();
      }

      state.currentIdx = idx;
      state.durationMs = 0;
      state.currentMs = 0;
      if (el.seekSlider) el.seekSlider.value = "0";
      if (el.timeCurrent) el.timeCurrent.textContent = "0:00";
      if (el.timeTotal) el.timeTotal.textContent = "0:00";

      const track = tracks[idx];
      if (el.artwork) {
        el.artwork.src = track.artwork;
        el.artwork.alt = `${track.title} by ${track.artist}`;
      }
      if (el.title) el.title.textContent = track.title;
      if (el.artist) el.artist.textContent = track.artist;

      const provider = resolveProvider(track);
      state.activeProvider = provider;

      renderPlaylist();
      updateModeButtons(track);
      updateControls(provider);

      if (provider && el.mount) {
        provider.mount(el.mount, track, {
          volume: state.volume,
          onStatus: applyStatus,
          onProgress: (curMs, durMs) => {
            state.currentMs = curMs;
            if (durMs) state.durationMs = durMs;
            if (!state.isSeeking && state.durationMs > 0) {
              if (el.seekSlider) el.seekSlider.value = String(Math.round((curMs / state.durationMs) * 1000));
            }
            if (el.timeCurrent) el.timeCurrent.textContent = formatMs(curMs);
            if (el.timeTotal && state.durationMs) el.timeTotal.textContent = formatMs(state.durationMs);
            emitChange();
          },
          onMetadata: (meta) => {
            if (meta && meta.durationMs) {
              state.durationMs = meta.durationMs;
              if (el.timeTotal) el.timeTotal.textContent = formatMs(meta.durationMs);
            }
            if (meta && meta.artworkUrl && el.artwork) el.artwork.src = meta.artworkUrl;
            emitChange();
          },
          onEnded: () => selectTrack(state.currentIdx + 1),
        });
      }

      emitChange();
    }

    function togglePlay() {
      const p = state.activeProvider;
      if (!p || !p.supportsProgrammaticControls) {
        setDrawerOpen(true);
        return;
      }
      if (state.playbackState === "playing") {
        p.pause();
      } else {
        p.play();
      }
    }

    function seekToFraction(fraction) {
      if (state.activeProvider && state.activeProvider.supportsProgrammaticControls && state.durationMs > 0) {
        const targetMs = Math.max(0, Math.min(1, fraction)) * state.durationMs;
        state.activeProvider.seekTo(targetMs);
      }
    }

    if (el.toggleBtn) el.toggleBtn.addEventListener("click", () => setDrawerOpen(!state.drawerOpen));
    const drawerCloseBtn = document.getElementById("drawer-close-btn");
    if (drawerCloseBtn) drawerCloseBtn.addEventListener("click", () => setDrawerOpen(false));
    if (el.metaBtn) el.metaBtn.addEventListener("click", () => setDrawerOpen(!state.drawerOpen));
    if (el.btnPrev) el.btnPrev.addEventListener("click", () => selectTrack(state.currentIdx - 1));
    if (el.btnNext) el.btnNext.addEventListener("click", () => selectTrack(state.currentIdx + 1));
    if (el.btnPlay) el.btnPlay.addEventListener("click", togglePlay);

    if (el.seekSlider) {
      el.seekSlider.addEventListener("input", () => {
        state.isSeeking = true;
        if (state.durationMs > 0 && el.timeCurrent) {
          el.timeCurrent.textContent = formatMs((Number(el.seekSlider.value) / 1000) * state.durationMs);
        }
      });
      el.seekSlider.addEventListener("change", () => {
        seekToFraction(Number(el.seekSlider.value) / 1000);
        state.isSeeking = false;
      });
    }

    if (el.volumeSlider) {
      el.volumeSlider.addEventListener("input", () => {
        state.volume = Number(el.volumeSlider.value);
        if (el.volumeReadout) el.volumeReadout.textContent = `${state.volume}%`;
        if (state.activeProvider && state.activeProvider.supportsProgrammaticControls) {
          state.activeProvider.setVolume(state.volume);
        }
      });
    }

    el.modeButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.preferredMode = btn.dataset.mode || "auto";
        selectTrack(state.currentIdx);
      });
    });

    controller = {
      prev: () => selectTrack(state.currentIdx - 1),
      next: () => selectTrack(state.currentIdx + 1),
      togglePlay,
      selectTrack,
      seekToFraction,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
    };

    buildMiniEq();
    selectTrack(0);
  }

  global.SUNANDA_WORLD_AUDIO = {
    init: initAudioDock,
    getController: () => controller,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
})(window);
