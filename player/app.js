/**
 * REDLINE MUSIC — Controller logic for authorized multi-provider playback.
 * Never fakes playback or autoplays on initial load.
 */
(function () {
  "use strict";

  const tracks = window.REDLINE_TRACKS || [];
  const providers = window.REDLINE_PROVIDERS;

  const state = {
    currentIdx: 0,
    preferredMode: "auto", // "auto" | "soundcloud" | "appleMusic"
    activeProvider: null,
    playbackState: "idle",
    durationMs: 0,
    volume: 80,
    isSeeking: false,
  };

  // DOM References
  const el = {
    artwork: document.getElementById("track-artwork"),
    numPill: document.getElementById("track-num-pill"),
    title: document.getElementById("track-title"),
    artist: document.getElementById("track-artist"),
    statusBadge: document.getElementById("status-badge"),
    statusLed: document.getElementById("status-led"),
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
    vizState: document.getElementById("visualizer-state"),
    playlist: document.getElementById("playlist-list"),
    externalLink: document.getElementById("external-track-link"),
    modeButtons: Array.from(document.querySelectorAll(".mode-btn")),
  };

  function formatMs(ms) {
    if (!ms || ms < 0) return "00:00";
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  function buildVisualizer() {
    el.vizBars.innerHTML = "";
    for (let i = 0; i < 28; i += 1) {
      const bar = document.createElement("span");
      bar.className = "vbar";
      const maxH = 14 + ((i * 11) % 20);
      const dur = (0.55 + ((i % 5) * 0.14)).toFixed(2);
      const delay = ((i % 7) * 0.08).toFixed(2);
      bar.style.setProperty("--max-h", `${maxH}px`);
      bar.style.setProperty("--dur", `${dur}s`);
      bar.style.setProperty("--delay", `${delay}s`);
      el.vizBars.appendChild(bar);
    }
  }

  function resolveProviderForTrack(track) {
    if (state.preferredMode !== "auto") {
      return providers.get(state.preferredMode);
    }
    const sc = providers.get("soundcloud");
    if (sc && sc.hasTrack(track)) {
      return sc;
    }
    return providers.get("appleMusic");
  }

  function renderPlaylist() {
    el.playlist.innerHTML = "";
    tracks.forEach((track, idx) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "track-item" + (idx === state.currentIdx ? " is-selected" : "");
      btn.dataset.idx = String(idx);

      const scOk = providers.get("soundcloud").hasTrack(track);
      const amOk = providers.get("appleMusic").hasTrack(track);

      btn.innerHTML = `
        <span class="track-idx">${String(track.index).padStart(2, "0")}</span>
        <span class="track-info">
          <span class="track-info-title"></span>
          <span class="track-info-artist"></span>
        </span>
        <span class="track-badges">
          <span class="pbadge ${scOk ? "" : "is-off"}" title="${scOk ? "SoundCloud verified" : "Unavailable on SoundCloud"}">${scOk ? "SC" : "SC:N/A"}</span>
          <span class="pbadge ${amOk ? "" : "is-off"}" title="${amOk ? "Apple Music official embed" : "Unavailable on Apple Music"}">AM</span>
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
      el.controlsNote.textContent = "Playback controls disabled — track unavailable on selected provider.";
    } else if (!canControl) {
      el.controlsNote.textContent =
        "Native embed mode: use Play/Pause/Volume directly inside the Apple Music player above. Next/Prev switch tracks.";
    } else {
      el.controlsNote.textContent =
        "SoundCloud Widget API active: Play, Pause, Seek, Volume, and Next/Prev enabled.";
    }
  }

  function applyStatus(status) {
    state.playbackState = status.state;
    el.statusLabel.textContent = status.label;
    el.statusDetail.textContent = status.detail || "";
    el.statusActions.innerHTML = "";

    el.statusBadge.className = "status-badge";
    el.statusLed.classList.remove("led-pulse");

    const isPlaying = status.state === "playing";
    const isEmbed = status.state === "embed_ready";
    const isUnavailable = status.state === "unavailable";

    if (isPlaying) {
      el.statusBadge.textContent = "PLAYING";
      el.statusBadge.classList.add("status-playing");
      el.statusLed.classList.add("led-pulse");
      el.btnPlay.innerHTML = "&#10074;&#10074; PAUSE";
    } else if (isEmbed) {
      el.statusBadge.textContent = "EMBED ACTIVE";
      el.statusBadge.classList.add("status-embed");
      el.btnPlay.innerHTML = "&#9654; IN WIDGET";
    } else if (isUnavailable) {
      el.statusBadge.textContent = "UNAVAILABLE";
      el.statusBadge.classList.add("status-unavailable");
      el.btnPlay.innerHTML = "&#9654; PLAY";
    } else {
      el.statusBadge.textContent = status.state.toUpperCase();
      el.statusBadge.classList.add("status-idle");
      el.btnPlay.innerHTML = "&#9654; PLAY";
    }

    // Visualizer animates ONLY when SoundCloud confirms actual audio playback
    const vizActive = isPlaying && state.activeProvider && state.activeProvider.supportsVisualizer;
    el.vizBars.classList.toggle("is-active", Boolean(vizActive));
    if (vizActive) {
      el.vizState.textContent = "LIVE // SOUNDCLOUD_STREAM";
    } else if (isEmbed) {
      el.vizState.textContent = "STANDBY // EXTERNAL WIDGET CONTROLS";
    } else if (isUnavailable) {
      el.vizState.textContent = "OFFLINE // UNAVAILABLE";
    } else {
      el.vizState.textContent = "STANDBY";
    }

    // Offer 1-click fallback to Apple Music if SoundCloud is unavailable
    const track = tracks[state.currentIdx];
    const apple = providers.get("appleMusic");
    if (isUnavailable && state.activeProvider && state.activeProvider.id !== "appleMusic" && apple.hasTrack(track)) {
      const switchBtn = document.createElement("button");
      switchBtn.type = "button";
      switchBtn.className = "status-action-btn";
      switchBtn.textContent = "> SWITCH TO APPLE MUSIC EMBED";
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

    el.numPill.textContent = `#${String(track.index).padStart(2, "0")}`;
    el.title.textContent = track.title;
    el.artist.textContent = track.artist;
    el.artwork.src = track.artwork;
    el.artwork.alt = `${track.title} by ${track.artist} artwork`;
    el.seekSlider.value = "0";
    el.timeCurrent.textContent = "00:00";
    el.timeTotal.textContent = "00:00";

    const extUrl =
      (provider && provider.getExternalUrl(track)) ||
      (track.providers.appleMusic && track.providers.appleMusic.externalUrl) ||
      "https://music.apple.com/";
    el.externalLink.href = extUrl;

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
          if (meta && meta.artwork) {
            el.artwork.src = meta.artwork;
          }
        },
        onEnded: () => {
          // Advance cleanly after natural track completion
          selectTrack(state.currentIdx + 1);
        },
      }
    );
  }

  function bindEvents() {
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
      const ratio = Number(el.seekSlider.value) / 1000;
      state.activeProvider.seekTo(ratio);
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
    buildVisualizer();
    bindEvents();
    selectTrack(0);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
