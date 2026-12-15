/**
 * Extensible authorized music provider registry for REDLINE MUSIC.
 * Each adapter implements:
 *   { id, label, shortTag, supportsProgrammaticControls, supportsVisualizer,
 *     hasTrack(track), getExternalUrl(track), mount(container, track, opts, cb),
 *     play(), pause(), seekTo(ratio), setVolume(pct), unmount() }
 */
(function (global) {
  "use strict";

  const registry = new Map();
  let scApiPromise = null;

  function loadSoundCloudApi() {
    if (global.SC && global.SC.Widget) {
      return Promise.resolve(global.SC);
    }
    if (scApiPromise) {
      return scApiPromise;
    }
    scApiPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://w.soundcloud.com/player/api.js";
      script.async = true;
      script.onload = () => {
        if (global.SC && global.SC.Widget) {
          resolve(global.SC);
        } else {
          reject(new Error("SoundCloud Widget API unavailable after load."));
        }
      };
      script.onerror = () => {
        scApiPromise = null;
        reject(new Error("Failed to load SoundCloud Widget API script."));
      };
      document.head.appendChild(script);
    });
    return scApiPromise;
  }

  /**
   * SoundCloud official Widget API provider.
   */
  const SoundCloudProvider = {
    id: "soundcloud",
    label: "SoundCloud",
    shortTag: "SC",
    supportsProgrammaticControls: true,
    supportsVisualizer: true,
    _widget: null,
    _durationMs: 0,
    _policyNote: "",
    _mountedToken: 0,

    hasTrack(track) {
      return Boolean(track && track.providers && track.providers.soundcloud && track.providers.soundcloud.url);
    },

    getExternalUrl(track) {
      return this.hasTrack(track) ? track.providers.soundcloud.externalUrl : null;
    },

    async mount(container, track, opts, cb) {
      this.unmount(container);
      const token = ++this._mountedToken;

      if (!this.hasTrack(track)) {
        cb.onStatus({
          state: "unavailable",
          label: "UNAVAILABLE ON SOUNDCLOUD",
          detail: "No verified official SoundCloud stream is configured for this track.",
        });
        return;
      }

      cb.onStatus({
        state: "loading",
        label: "INITIALIZING SOUNDCLOUD WIDGET",
        detail: "Connecting to w.soundcloud.com...",
      });

      const params = new URLSearchParams({
        url: track.providers.soundcloud.url,
        color: "#dc143c",
        auto_play: "false",
        hide_related: "true",
        show_comments: "false",
        show_user: "true",
        show_reposts: "false",
        show_teaser: "false",
        visual: "false",
      });

      const iframe = document.createElement("iframe");
      iframe.title = `${track.title} — ${track.artist} (SoundCloud Official Player)`;
      iframe.width = "100%";
      iframe.height = "166";
      iframe.allow = "autoplay; encrypted-media";
      iframe.setAttribute("frameborder", "no");
      iframe.setAttribute("scrolling", "no");
      iframe.src = `https://w.soundcloud.com/player/?${params.toString()}`;
      container.appendChild(iframe);

      try {
        const SC = await loadSoundCloudApi();
        if (token !== this._mountedToken) {
          return;
        }
        const widget = SC.Widget(iframe);
        this._widget = widget;
        this._durationMs = 0;
        this._policyNote = "";

        widget.bind(SC.Widget.Events.READY, () => {
          if (token !== this._mountedToken) return;
          widget.setVolume(typeof opts.volume === "number" ? opts.volume : 80);

          widget.getDuration((dur) => {
            if (token !== this._mountedToken) return;
            this._durationMs = Number(dur) || 0;
            cb.onDuration(this._durationMs);
          });

          widget.getCurrentSound((sound) => {
            if (token !== this._mountedToken) return;
            if (!sound) {
              cb.onStatus({
                state: "unavailable",
                label: "SOUNDCLOUD STREAM UNAVAILABLE",
                detail: "Track could not be loaded or is restricted in your region.",
              });
              return;
            }
            if (sound.artwork_url) {
              cb.onMetadata({ artwork: sound.artwork_url.replace("-large", "-t300x300") });
            }
            if (sound.policy === "BLOCK" || sound.playable === false) {
              cb.onStatus({
                state: "unavailable",
                label: "BLOCKED / REGION RESTRICTED",
                detail: "SoundCloud marked this track as non-playable in your current region or tier.",
              });
              return;
            }
            if (sound.policy === "SNIP") {
              this._policyNote = "30s preview only (SoundCloud Go+ restriction)";
              cb.onStatus({
                state: "ready",
                label: "SOUNDCLOUD READY — PREVIEW ONLY (30S)",
                detail: "Full stream requires SoundCloud Go+; 30s official preview is available.",
              });
              return;
            }
            cb.onStatus({
              state: "ready",
              label: "SOUNDCLOUD READY — PRESS PLAY",
              detail: "Official SoundCloud Widget API active (autoplay disabled).",
            });
          });
        });

        widget.bind(SC.Widget.Events.PLAY, () => {
          if (token !== this._mountedToken) return;
          cb.onStatus({
            state: "playing",
            label: this._policyNote ? "PLAYING (30S PREVIEW)" : "PLAYING VIA SOUNDCLOUD",
            detail: this._policyNote || "Streaming via official SoundCloud Widget.",
          });
        });

        widget.bind(SC.Widget.Events.PAUSE, () => {
          if (token !== this._mountedToken) return;
          cb.onStatus({
            state: "paused",
            label: "PAUSED",
            detail: "Playback paused by operator or widget.",
          });
        });

        widget.bind(SC.Widget.Events.FINISH, () => {
          if (token !== this._mountedToken) return;
          cb.onStatus({
            state: "ended",
            label: "TRACK COMPLETE",
            detail: "Stream finished cleanly.",
          });
          cb.onEnded();
        });

        widget.bind(SC.Widget.Events.PLAY_PROGRESS, (evt) => {
          if (token !== this._mountedToken || !evt) return;
          cb.onProgress({
            currentMs: Number(evt.currentPosition) || 0,
            relativePosition: Number(evt.relativePosition) || 0,
          });
        });

        widget.bind(SC.Widget.Events.ERROR, () => {
          if (token !== this._mountedToken) return;
          cb.onStatus({
            state: "unavailable",
            label: "SOUNDCLOUD PLAYBACK ERROR",
            detail: "Stream failed or is restricted in your region.",
          });
        });
      } catch (err) {
        if (token !== this._mountedToken) return;
        cb.onStatus({
          state: "unavailable",
          label: "SOUNDCLOUD API BLOCKED",
          detail: err.message || "Could not initialize SoundCloud Widget API.",
        });
      }
    },

    play() {
      if (this._widget) this._widget.play();
    },

    pause() {
      if (this._widget) this._widget.pause();
    },

    seekTo(ratio) {
      if (this._widget && this._durationMs > 0) {
        const clamped = Math.max(0, Math.min(1, ratio));
        this._widget.seekTo(Math.round(clamped * this._durationMs));
      }
    },

    setVolume(pct) {
      if (this._widget) {
        this._widget.setVolume(Math.max(0, Math.min(100, pct)));
      }
    },

    unmount(container) {
      this._mountedToken += 1;
      this._widget = null;
      this._durationMs = 0;
      this._policyNote = "";
      if (container) container.innerHTML = "";
    },
  };

  /**
   * Apple Music official embedded player provider.
   * Note: embed.music.apple.com does not expose cross-origin JS playback events
   * or remote play/pause/volume control; playback stays inside the official widget.
   */
  const AppleMusicProvider = {
    id: "appleMusic",
    label: "Apple Music",
    shortTag: "AM",
    supportsProgrammaticControls: false,
    supportsVisualizer: false,
    _mountedToken: 0,

    hasTrack(track) {
      return Boolean(track && track.providers && track.providers.appleMusic && track.providers.appleMusic.embedUrl);
    },

    getExternalUrl(track) {
      return this.hasTrack(track) ? track.providers.appleMusic.externalUrl : null;
    },

    mount(container, track, _opts, cb) {
      this.unmount(container);
      const token = ++this._mountedToken;

      if (!this.hasTrack(track)) {
        cb.onStatus({
          state: "unavailable",
          label: "UNAVAILABLE ON APPLE MUSIC",
          detail: "No official Apple Music embed is configured for this track.",
        });
        return;
      }

      cb.onStatus({
        state: "loading",
        label: "LOADING APPLE MUSIC EMBED",
        detail: "Mounting official embed.music.apple.com player...",
      });

      const iframe = document.createElement("iframe");
      iframe.title = `${track.title} — ${track.artist} (Apple Music Official Player)`;
      iframe.allow = "autoplay *; encrypted-media *; fullscreen *; clipboard-write";
      iframe.setAttribute("frameborder", "0");
      iframe.height = "175";
      iframe.style.width = "100%";
      iframe.style.maxWidth = "100%";
      iframe.style.overflow = "hidden";
      iframe.style.borderRadius = "4px";
      iframe.setAttribute(
        "sandbox",
        "allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
      );
      iframe.src = track.providers.appleMusic.embedUrl;

      iframe.addEventListener("load", () => {
        if (token !== this._mountedToken) return;
        cb.onStatus({
          state: "embed_ready",
          label: "APPLE MUSIC EMBED ACTIVE",
          detail:
            "Use controls inside the Apple Music player above. Plays 30s official preview unless signed into an active Apple Music subscription.",
        });
      });

      iframe.addEventListener("error", () => {
        if (token !== this._mountedToken) return;
        cb.onStatus({
          state: "unavailable",
          label: "APPLE MUSIC EMBED BLOCKED",
          detail: "Official Apple Music iframe failed to load in this browser.",
        });
      });

      container.appendChild(iframe);
    },

    play() {},
    pause() {},
    seekTo() {},
    setVolume() {},

    unmount(container) {
      this._mountedToken += 1;
      if (container) container.innerHTML = "";
    },
  };

  registry.set(SoundCloudProvider.id, SoundCloudProvider);
  registry.set(AppleMusicProvider.id, AppleMusicProvider);

  global.REDLINE_PROVIDERS = {
    register(provider) {
      if (!provider || !provider.id) {
        throw new Error("Provider adapter must define a unique id.");
      }
      registry.set(provider.id, provider);
    },
    get(id) {
      return registry.get(id) || null;
    },
    list() {
      return Array.from(registry.values());
    },
  };
})(window);
