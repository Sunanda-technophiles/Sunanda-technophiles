/**
 * Authentic spatial metadata for SUNANDA WORLD's 6 personal realms.
 */
(function (global) {
  "use strict";

  const DESTINATIONS = [
    {
      id: "house",
      index: 1,
      shortName: "HOUSE",
      title: "THE CREATOR'S HOUSE",
      subtitle: "Sunanda Dey — Identity, CS&E & Builder Journey",
      coord: "01 // PERSONAL IDENTITY",
      accent: "#e2b76e",
      colorHex: 0xe2b76e,
      pos3d: [-4.6, 1.35, -1.2],
      pos2d: [0.22, 0.34],
      geometry: "house",
    },
    {
      id: "lab",
      index: 2,
      shortName: "CODE LAB",
      subtitle: "Interactive Technical Circuit & Workbench",
      coord: "02 // TECHNICAL CRAFT",
      accent: "#5ce1e6",
      colorHex: 0x5ce1e6,
      pos3d: [4.5, 1.5, -1.6],
      pos2d: [0.78, 0.32],
      geometry: "lab",
    },
    {
      id: "city",
      index: 3,
      shortName: "PROJECT CITY",
      subtitle: "Real GitHub Repositories & Living Blueprints",
      coord: "03 // SHIPPED WORKS",
      accent: "#38bdf8",
      colorHex: 0x38bdf8,
      pos3d: [5.0, -1.35, 1.6],
      pos2d: [0.8, 0.66],
      geometry: "city",
    },
    {
      id: "music",
      index: 4,
      shortName: "MUSIC",
      subtitle: "7-Track Soundscape via SoundCloud & Apple Music",
      coord: "04 // AUDIO SANCTUARY",
      accent: "#e14b65",
      colorHex: 0xe14b65,
      pos3d: [0.0, -2.05, 2.8],
      pos2d: [0.5, 0.75],
      geometry: "music",
    },
    {
      id: "garden",
      index: 5,
      shortName: "GARDEN",
      subtitle: "Visual Storytelling, Curiosity & Horizons",
      coord: "05 // CREATIVE MIND",
      accent: "#34d399",
      colorHex: 0x34d399,
      pos3d: [-4.9, -1.25, 1.5],
      pos2d: [0.2, 0.66],
      geometry: "garden",
    },
    {
      id: "gate",
      index: 6,
      shortName: "GATE",
      subtitle: "GitHub & Direct Collaboration Channels",
      coord: "06 // OPEN SIGNALS",
      accent: "#9d7bff",
      colorHex: 0x9d7bff,
      pos3d: [0.0, 2.75, -2.8],
      pos2d: [0.5, 0.22],
      geometry: "gate",
    },
  ];

  global.SUNANDA_DESTINATIONS = DESTINATIONS;
})(window);
