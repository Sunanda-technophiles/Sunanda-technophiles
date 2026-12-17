/**
 * AAA First-Person Spacecraft Deep-Space Engine for SUNANDA WORLD (Three.js r147).
 * Renders:
 *  - Sculpted 3D first-person spacecraft cockpit interior attached with flight inertia
 *  - Procedural GLSL deep-space sky dome, spiral galaxy core, volumetric nebulae & soft-disk starfield
 *  - Custom-textured PBR planets & megastructures with atmospheric Rayleigh/Fresnel scattering,
 *    cloud shells, night-side emissions, ring asteroid fields, and pulsar lensing
 *  - Cylindrical GLSL hyperspace tunnel, chromatic warp streaks, and banking orbital docking
 */
(function (global) {
  "use strict";

  /* ------------------------------------------------------------------------ */
  /* SEEDED DETERMINISTIC NOISE & PROCEDURAL TEXTURE SYNTHESIS                */
  /* ------------------------------------------------------------------------ */
  function hash2D(x, y, seed) {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function valueNoise2D(x, y, seed) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash2D(xi, yi, seed);
    const b = hash2D(xi + 1, yi, seed);
    const c = hash2D(xi, yi + 1, seed);
    const d = hash2D(xi + 1, yi + 1, seed);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }

  function fbm2D(x, y, seed, octaves) {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    const count = octaves || 4;
    for (let i = 0; i < count; i += 1) {
      val += amp * valueNoise2D(x * freq, y * freq, seed + i * 19.3);
      freq *= 2.04;
      amp *= 0.5;
    }
    return val;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function createVolcanicTextures(THREE, seed) {
    const w = 512;
    const h = 256;
    const albedoC = makeCanvas(w, h);
    const bumpC = makeCanvas(w, h);
    const emissiveC = makeCanvas(w, h);
    const aCtx = albedoC.getContext("2d");
    const bCtx = bumpC.getContext("2d");
    const eCtx = emissiveC.getContext("2d");

    const aImg = aCtx.createImageData(w, h);
    const bImg = bCtx.createImageData(w, h);
    const eImg = eCtx.createImageData(w, h);

    for (let y = 0; y < h; y += 1) {
      const ny = y / h;
      for (let x = 0; x < w; x += 1) {
        const nx = x / w;
        const n1 = fbm2D(nx * 9, ny * 4.5, seed, 5);
        const ridge = Math.abs(fbm2D(nx * 14, ny * 7, seed + 41, 4) - 0.5) * 2.0;
        const fissure = clamp01((0.18 - ridge) / 0.18);
        const idx = (y * w + x) * 4;

        const r = Math.round(lerp(18, 66, n1) + fissure * 185);
        const g = Math.round(lerp(12, 26, n1) + fissure * 42);
        const b = Math.round(lerp(16, 30, n1) + fissure * 16);
        aImg.data[idx] = Math.min(255, r);
        aImg.data[idx + 1] = Math.min(255, g);
        aImg.data[idx + 2] = Math.min(255, b);
        aImg.data[idx + 3] = 255;

        const bh = Math.round(clamp01(n1 * 0.8 + ridge * 0.2) * 255);
        bImg.data[idx] = bh;
        bImg.data[idx + 1] = bh;
        bImg.data[idx + 2] = bh;
        bImg.data[idx + 3] = 255;

        eImg.data[idx] = Math.round(fissure * 255);
        eImg.data[idx + 1] = Math.round(fissure * fissure * 75);
        eImg.data[idx + 2] = Math.round(fissure * 24);
        eImg.data[idx + 3] = 255;
      }
    }

    aCtx.putImageData(aImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    eCtx.putImageData(eImg, 0, 0);

    const map = new THREE.CanvasTexture(albedoC);
    map.encoding = THREE.sRGBEncoding;
    const bumpMap = new THREE.CanvasTexture(bumpC);
    const emissiveMap = new THREE.CanvasTexture(emissiveC);
    emissiveMap.encoding = THREE.sRGBEncoding;
    return { map, bumpMap, emissiveMap };
  }

  function createTerraCyberTextures(THREE, seed) {
    const w = 512;
    const h = 256;
    const albedoC = makeCanvas(w, h);
    const roughC = makeCanvas(w, h);
    const emissiveC = makeCanvas(w, h);
    const aCtx = albedoC.getContext("2d");
    const rCtx = roughC.getContext("2d");
    const eCtx = emissiveC.getContext("2d");

    const aImg = aCtx.createImageData(w, h);
    const rImg = rCtx.createImageData(w, h);
    const eImg = eCtx.createImageData(w, h);

    for (let y = 0; y < h; y += 1) {
      const ny = y / h;
      const polar = Math.pow(Math.abs(ny - 0.5) * 2.0, 3.2);
      for (let x = 0; x < w; x += 1) {
        const nx = x / w;
        const elev = fbm2D(nx * 7.5, ny * 3.8, seed, 5);
        const detail = fbm2D(nx * 24, ny * 12, seed + 13, 3);
        const cityNoise = fbm2D(nx * 34, ny * 18, seed + 77, 3);
        const isLand = elev > 0.48;
        const coast = isLand && elev < 0.56;
        const idx = (y * w + x) * 4;

        let r, g, b, rough;
        if (polar > 0.72) {
          r = 212; g = 230; b = 242; rough = 165;
        } else if (isLand) {
          const t = clamp01((elev - 0.48) / 0.32);
          r = Math.round(lerp(24, 96, t) + detail * 24);
          g = Math.round(lerp(56, 84, t) + detail * 20);
          b = Math.round(lerp(48, 72, t) + detail * 14);
          rough = 218;
        } else {
          const d = clamp01(elev / 0.48);
          r = Math.round(lerp(7, 16, d));
          g = Math.round(lerp(26, 68, d));
          b = Math.round(lerp(44, 96, d));
          rough = 62;
        }

        const lights = coast && cityNoise > 0.62 ? (cityNoise - 0.62) * 2.6 : 0;
        aImg.data[idx] = r;
        aImg.data[idx + 1] = g;
        aImg.data[idx + 2] = b;
        aImg.data[idx + 3] = 255;

        rImg.data[idx] = rough;
        rImg.data[idx + 1] = rough;
        rImg.data[idx + 2] = rough;
        rImg.data[idx + 3] = 255;

        eImg.data[idx] = Math.min(255, Math.round(lights * 255));
        eImg.data[idx + 1] = Math.min(255, Math.round(lights * 215));
        eImg.data[idx + 2] = Math.min(255, Math.round(lights * 130));
        eImg.data[idx + 3] = 255;
      }
    }

    aCtx.putImageData(aImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    eCtx.putImageData(eImg, 0, 0);

    const map = new THREE.CanvasTexture(albedoC);
    map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(roughC);
    const emissiveMap = new THREE.CanvasTexture(emissiveC);
    emissiveMap.encoding = THREE.sRGBEncoding;
    return { map, roughnessMap, emissiveMap };
  }

  function createGasGiantTextures(THREE, seed) {
    const w = 512;
    const h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(w, h);

    for (let y = 0; y < h; y += 1) {
      const ny = y / h;
      for (let x = 0; x < w; x += 1) {
        const nx = x / w;
        const turb = fbm2D(nx * 8, ny * 6, seed, 4) * 0.08;
        const band = Math.sin((ny + turb) * Math.PI * 11) * 0.5 + 0.5;
        const swirl = fbm2D(nx * 16 + band, ny * 9, seed + 33, 4);
        const mix = clamp01(band * 0.68 + swirl * 0.32);
        const idx = (y * w + x) * 4;

        img.data[idx] = Math.round(lerp(36, 212, mix));
        img.data[idx + 1] = Math.round(lerp(24, 124, Math.pow(mix, 1.3)));
        img.data[idx + 2] = Math.round(lerp(76, 174, mix));
        img.data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    const map = new THREE.CanvasTexture(c);
    map.encoding = THREE.sRGBEncoding;
    return { map };
  }

  function createMoonCraterTextures(THREE, seed, tint) {
    const w = 256;
    const h = 128;
    const c = makeCanvas(w, h);
    const b = makeCanvas(w, h);
    const ctx = c.getContext("2d");
    const bCtx = b.getContext("2d");
    const img = ctx.createImageData(w, h);
    const bImg = bCtx.createImageData(w, h);
    const base = new THREE.Color(tint || 0x94a3b8);

    for (let y = 0; y < h; y += 1) {
      const ny = y / h;
      for (let x = 0; x < w; x += 1) {
        const nx = x / w;
        const n = fbm2D(nx * 12, ny * 6, seed, 4);
        const pit = fbm2D(nx * 28, ny * 14, seed + 91, 2);
        const shade = clamp01(0.45 + n * 0.55 - (pit < 0.28 ? 0.24 : 0));
        const idx = (y * w + x) * 4;

        img.data[idx] = Math.round(base.r * 255 * shade);
        img.data[idx + 1] = Math.round(base.g * 255 * shade);
        img.data[idx + 2] = Math.round(base.b * 255 * shade);
        img.data[idx + 3] = 255;

        const bv = Math.round(shade * 255);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    const map = new THREE.CanvasTexture(c);
    map.encoding = THREE.sRGBEncoding;
    const bumpMap = new THREE.CanvasTexture(b);
    return { map, bumpMap };
  }

  function createCloudLayerTexture(THREE, seed) {
    const w = 512;
    const h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y += 1) {
      const ny = y / h;
      for (let x = 0; x < w; x += 1) {
        const nx = x / w;
        const swirl = fbm2D(nx * 10 + Math.sin(ny * 6) * 0.35, ny * 5, seed, 5);
        const alpha = clamp01((swirl - 0.48) * 3.1);
        const idx = (y * w + x) * 4;
        img.data[idx] = 235;
        img.data[idx + 1] = 246;
        img.data[idx + 2] = 255;
        img.data[idx + 3] = Math.round(alpha * 225);
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createPlanetaryRingTexture(THREE, innerHex, outerHex) {
    const w = 512;
    const h = 32;
    const c = makeCanvas(w, h);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(w, h);
    const c1 = new THREE.Color(innerHex);
    const c2 = new THREE.Color(outerHex);

    for (let x = 0; x < w; x += 1) {
      const t = x / w;
      const band1 = Math.sin(t * 48) * 0.5 + 0.5;
      const band2 = Math.sin(t * 140 + 1.2) * 0.5 + 0.5;
      const cassiniGap = t > 0.56 && t < 0.63 ? 0.14 : 1.0;
      const edgeFade = Math.sin(t * Math.PI);
      const alpha = clamp01(edgeFade * (0.28 + band1 * 0.45 + band2 * 0.25) * cassiniGap);
      const r = Math.round(lerp(c1.r, c2.r, t) * 255);
      const g = Math.round(lerp(c1.g, c2.g, t) * 255);
      const b = Math.round(lerp(c1.b, c2.b, t) * 255);
      for (let y = 0; y < h; y += 1) {
        const idx = (y * w + x) * 4;
        img.data[idx] = r;
        img.data[idx + 1] = g;
        img.data[idx + 2] = b;
        img.data[idx + 3] = Math.round(alpha * 235);
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createSolarArrayTexture(THREE) {
    const w = 256;
    const h = 128;
    const c = makeCanvas(w, h);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#081426";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(86, 204, 242, 0.42)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(245, 166, 91, 0.45)";
    ctx.fillRect(0, h / 2 - 2, w, 4);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createCockpitDisplayTexture(THREE, modeName) {
    const c = makeCanvas(256, 128);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#040a10";
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "rgba(140, 246, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(4, 4, 248, 120);

    if (modeName === "radar") {
      ctx.beginPath();
      ctx.arc(128, 68, 42, 0, Math.PI * 2);
      ctx.arc(128, 68, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#f5a65b";
      ctx.fillRect(10, 12, 54, 6);
      ctx.fillStyle = "rgba(140, 246, 255, 0.85)";
      ctx.fillRect(10, 24, 96, 3);
    } else {
      ctx.strokeStyle = "rgba(245, 166, 91, 0.72)";
      ctx.beginPath();
      for (let x = 14; x < 242; x += 6) {
        const y = 70 + Math.sin(x * 0.08) * 22 + Math.cos(x * 0.19) * 10;
        if (x === 14) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = "rgba(140, 246, 255, 0.85)";
      ctx.fillRect(14, 14, 72, 5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  /* ------------------------------------------------------------------------ */
  /* CUSTOM GLSL SHADER MATERIALS (Atmosphere, Skybox, Hyperspace, Portal)    */
  /* ------------------------------------------------------------------------ */
  function createAtmosphereMaterial(THREE, colorHex, power, intensity) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uPower: { value: power || 3.4 },
        uIntensity: { value: intensity || 1.15 },
      },
      vertexShader: [
        "varying vec3 vNormalW;",
        "varying vec3 vViewDir;",
        "void main() {",
        "  vec4 worldPos = modelMatrix * vec4(position, 1.0);",
        "  vNormalW = normalize(mat3(modelMatrix) * normal);",
        "  vViewDir = normalize(cameraPosition - worldPos.xyz);",
        "  gl_Position = projectionMatrix * viewMatrix * worldPos;",
        "}",
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 uColor;",
        "uniform float uPower;",
        "uniform float uIntensity;",
        "varying vec3 vNormalW;",
        "varying vec3 vViewDir;",
        "void main() {",
        "  float rim = clamp(1.0 - max(0.0, dot(normalize(vNormalW), normalize(vViewDir))), 0.0, 1.0);",
        "  float glow = pow(rim, uPower) * uIntensity;",
        "  gl_FragColor = vec4(uColor * glow, clamp(glow, 0.0, 0.92));",
        "}",
      ].join("\n"),
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  function createDeepSpaceSkyDome(THREE) {
    const geo = new THREE.SphereGeometry(165, 48, 32);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: [
        "varying vec3 vDir;",
        "void main() {",
        "  vDir = normalize(position);",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
        "}",
      ].join("\n"),
      fragmentShader: [
        "uniform float uTime;",
        "varying vec3 vDir;",
        "float hash(vec3 p) {",
        "  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));",
        "  p *= 17.0;",
        "  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));",
        "}",
        "float noise(vec3 x) {",
        "  vec3 i = floor(x);",
        "  vec3 f = fract(x);",
        "  f = f * f * (3.0 - 2.0 * f);",
        "  return mix(",
        "    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),",
        "        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),",
        "    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),",
        "        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);",
        "}",
        "float fbm(vec3 p) {",
        "  float v = 0.0; float a = 0.5;",
        "  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }",
        "  return v;",
        "}",
        "void main() {",
        "  vec3 d = normalize(vDir);",
        "  float band = exp(-abs(d.y * 2.1 + d.x * 0.55) * 3.4);",
        "  float n1 = fbm(d * 3.2 + vec3(0.0, uTime * 0.003, 0.0));",
        "  float n2 = fbm(d * 7.4 - vec3(uTime * 0.002, 0.0, 0.0));",
        "  vec3 base = vec3(0.012, 0.018, 0.032);",
        "  vec3 sapphire = vec3(0.05, 0.14, 0.24) * n1;",
        "  vec3 roseDust = vec3(0.24, 0.05, 0.11) * pow(n2, 2.2);",
        "  vec3 iceCore = vec3(0.14, 0.32, 0.40) * band * n1;",
        "  vec3 col = base + sapphire * (0.45 + band) + roseDust * (0.3 + band * 0.9) + iceCore;",
        "  gl_FragColor = vec4(col, 1.0);",
        "}",
      ].join("\n"),
      side: THREE.BackSide,
      depthWrite: false,
    });
    return { mesh: new THREE.Mesh(geo, mat), mat };
  }

  function createHyperspaceTunnel(THREE) {
    const geo = new THREE.CylinderGeometry(8.5, 2.4, 90, 40, 1, true);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWarp: { value: 0 },
        uColorA: { value: new THREE.Color(0x5eead4) },
        uColorB: { value: new THREE.Color(0xf59e0b) },
      },
      vertexShader: [
        "varying vec2 vUv;",
        "void main() {",
        "  vUv = uv;",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
        "}",
      ].join("\n"),
      fragmentShader: [
        "uniform float uTime;",
        "uniform float uWarp;",
        "uniform vec3 uColorA;",
        "uniform vec3 uColorB;",
        "varying vec2 vUv;",
        "void main() {",
        "  float a = vUv.x * 6.28318 * 18.0;",
        "  float streak = pow(max(0.0, sin(a + sin(vUv.y * 8.0) * 1.4)), 14.0);",
        "  float flow = sin(vUv.y * 28.0 - uTime * 24.0) * 0.5 + 0.5;",
        "  float edge = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.15, vUv.y);",
        "  vec3 col = mix(uColorA, uColorB, sin(a * 0.25 + uTime * 2.0) * 0.5 + 0.5);",
        "  float alpha = streak * (0.25 + flow * 0.75) * edge * uWarp * 0.65;",
        "  gl_FragColor = vec4(col * (1.2 + flow), clamp(alpha, 0.0, 0.85));",
        "}",
      ].join("\n"),
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.z = -38;
    return { mesh, mat };
  }

  function createPortalShaderMaterial(THREE, colorHex) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(colorHex) },
      },
      vertexShader: [
        "varying vec2 vUv;",
        "void main() {",
        "  vUv = uv;",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
        "}",
      ].join("\n"),
      fragmentShader: [
        "uniform float uTime;",
        "uniform vec3 uColor;",
        "varying vec2 vUv;",
        "void main() {",
        "  vec2 p = vUv - 0.5;",
        "  float r = length(p) * 2.0;",
        "  float ang = atan(p.y, p.x);",
        "  float ripple = sin(r * 16.0 - uTime * 3.8 + sin(ang * 4.0) * 0.8) * 0.5 + 0.5;",
        "  float mask = smoothstep(1.0, 0.15, r);",
        "  vec3 col = mix(uColor, vec3(0.95, 0.98, 1.0), ripple * (1.0 - r));",
        "  gl_FragColor = vec4(col, mask * (0.38 + ripple * 0.45));",
        "}",
      ].join("\n"),
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  /* ------------------------------------------------------------------------ */
  /* FIRST-PERSON 3D SPACECRAFT COCKPIT ARCHITECTURE (Attached to Camera Rig) */
  /* ------------------------------------------------------------------------ */
  function buildCockpitRig(THREE) {
    const rig = new THREE.Group();

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x0e131c,
      metalness: 0.78,
      roughness: 0.38,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1b2333,
      metalness: 0.85,
      roughness: 0.28,
    });
    const cyanLedMat = new THREE.MeshBasicMaterial({ color: 0x7ef5ff });
    const amberLedMat = new THREE.MeshBasicMaterial({ color: 0xf5a65b });

    // Angled left & right canopy titanium A-pillar mullions (peripheral, never blocking view)
    [-1, 1].forEach((side) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.35, 0.22), hullMat);
      pillar.position.set(side * 1.48, 0.06, -1.42);
      pillar.rotation.z = side * 0.28;
      pillar.rotation.y = side * -0.22;
      rig.add(pillar);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 2.05, 0.03), trimMat);
      trim.position.set(side * 1.4, 0.06, -1.33);
      trim.rotation.z = side * 0.28;
      trim.rotation.y = side * -0.22;
      rig.add(trim);

      const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.52, 0.012), side < 0 ? cyanLedMat : amberLedMat);
      sideStrip.position.set(side * 1.38, -0.28, -1.3);
      sideStrip.rotation.z = side * 0.28;
      rig.add(sideStrip);
    });

    // Overhead angled visor brow
    const eyebrow = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.14, 0.32), hullMat);
    eyebrow.position.set(0, 0.96, -1.32);
    eyebrow.rotation.x = 0.24;
    rig.add(eyebrow);

    // Lower sculptural glare shield cowling & dual recessed tactical MFDs
    const dashCenter = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.42, 0.65), hullMat);
    dashCenter.position.set(0, -0.82, -1.32);
    dashCenter.rotation.x = -0.22;
    rig.add(dashCenter);

    const dashRim = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.03, 0.08), trimMat);
    dashRim.position.set(0, -0.62, -1.24);
    rig.add(dashRim);

    // Recessed glowing MFD glass panels embedded on lower glare shield
    const mfdLeft = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.18),
      new THREE.MeshBasicMaterial({ map: createCockpitDisplayTexture(THREE, "radar"), transparent: true, opacity: 0.85 })
    );
    mfdLeft.position.set(-0.56, -0.66, -1.16);
    mfdLeft.rotation.x = -0.45;
    mfdLeft.rotation.y = 0.18;
    rig.add(mfdLeft);

    const mfdRight = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.18),
      new THREE.MeshBasicMaterial({ map: createCockpitDisplayTexture(THREE, "wave"), transparent: true, opacity: 0.85 })
    );
    mfdRight.position.set(0.56, -0.66, -1.16);
    mfdRight.rotation.x = -0.45;
    mfdRight.rotation.y = -0.18;
    rig.add(mfdRight);

    // Subtle amber/cyan dash indicator pips
    [-0.22, -0.16, -0.1, 0.1, 0.16, 0.22].forEach((xPos, i) => {
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.01, 0.01),
        i % 2 === 0 ? cyanLedMat : amberLedMat
      );
      led.position.set(xPos, -0.61, -1.19);
      rig.add(led);
    });

    // Forward tempered glass specular canopy reflection shell
    const canopyGlass = new THREE.Mesh(
      new THREE.SphereGeometry(2.3, 24, 16, -0.9, 1.8, 0.9, 1.2),
      new THREE.MeshPhysicalMaterial({
        color: 0x8cf6ff,
        transparent: true,
        opacity: 0.045,
        roughness: 0.08,
        metalness: 0.1,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    canopyGlass.position.set(0, 0, -0.1);
    rig.add(canopyGlass);

    // Subtle interior instrument bounce lights lighting cockpit edges
    const dashBounce = new THREE.PointLight(0x52e5ff, 0.55, 2.8);
    dashBounce.position.set(0, -0.35, -0.95);
    rig.add(dashBounce);

    const amberBounce = new THREE.PointLight(0xf5a65b, 0.3, 2.2);
    amberBounce.position.set(0.65, -0.42, -1.0);
    rig.add(amberBounce);

    return { rig, dashBounce };
  }

  /* ------------------------------------------------------------------------ */
  /* DISTINCT AAA CELESTIAL DESTINATIONS (No Primitive Spheres)               */
  /* ------------------------------------------------------------------------ */
  function buildCelestialWorld(THREE, dest) {
    const group = new THREE.Group();
    const r = dest.radius || 1.3;
    const spinParts = [];
    const customUniforms = [];

    if (dest.kind === "planet") {
      // 01. CREATOR PLANET — Fractured Obsidian & Magma World + Cloud Ash Shell + Tilted Ring + Cratered Moon
      const tex = createVolcanicTextures(THREE, 11.4);
      const planet = new THREE.Mesh(
        new THREE.SphereGeometry(r, 64, 48),
        new THREE.MeshStandardMaterial({
          map: tex.map,
          bumpMap: tex.bumpMap,
          bumpScale: 0.045,
          emissive: new THREE.Color(0xff381e),
          emissiveMap: tex.emissiveMap,
          emissiveIntensity: 1.25,
          roughness: 0.72,
          metalness: 0.18,
        })
      );
      planet.userData = { dest };
      group.add(planet);
      spinParts.push({ mesh: planet, speed: 0.09 });

      const ashClouds = new THREE.Mesh(
        new THREE.SphereGeometry(r * 1.03, 48, 32),
        new THREE.MeshStandardMaterial({
          map: createCloudLayerTexture(THREE, 29.1),
          color: 0xffd1c7,
          transparent: true,
          opacity: 0.32,
          roughness: 0.9,
          depthWrite: false,
        })
      );
      group.add(ashClouds);
      spinParts.push({ mesh: ashClouds, speed: 0.14 });

      const atmo = new THREE.Mesh(
        new THREE.SphereGeometry(r * 1.15, 48, 32),
        createAtmosphereMaterial(THREE, 0xff4d4d, 3.3, 1.35)
      );
      group.add(atmo);

      const debrisRing = new THREE.Mesh(
        new THREE.RingGeometry(r * 1.38, r * 1.92, 96),
        new THREE.MeshBasicMaterial({
          map: createPlanetaryRingTexture(THREE, 0x99333f, 0xff9b71),
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      debrisRing.rotation.set(1.22, 0.28, -0.1);
      group.add(debrisRing);

      const moonTex = createMoonCraterTextures(THREE, 51, 0xb8c0cc);
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.24, 32, 24),
        new THREE.MeshStandardMaterial({
          map: moonTex.map,
          bumpMap: moonTex.bumpMap,
          bumpScale: 0.03,
          roughness: 0.85,
        })
      );
      moon.position.set(r * 2.1, r * 0.45, 0.3);
      group.add(moon);
      group.userData.orbitPart = moon;
    } else if (dest.kind === "station") {
      // 02. CODE STATION — Articulated Titanium Centrifuge & Solar Foundry RIG-02
      const hullMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.86, roughness: 0.28 });
      const goldFoil = new THREE.MeshStandardMaterial({ color: 0xd99b38, metalness: 0.9, roughness: 0.24 });
      const glowingCore = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x2ce8f5,
        emissiveIntensity: 1.15,
        metalness: 0.75,
        roughness: 0.2,
      });

      const spine = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.18, r * 2.2, 20), hullMat);
      spine.userData = { dest };
      group.add(spine);

      const corePod = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.36, r * 0.36, r * 0.65, 24), goldFoil);
      corePod.userData = { dest };
      group.add(corePod);

      const ringGroup = new THREE.Group();
      const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, r * 0.085, 16, 72), hullMat);
      const innerStrip = new THREE.Mesh(new THREE.TorusGeometry(r * 0.97, r * 0.02, 8, 72), glowingCore);
      ringGroup.add(outerTorus, innerStrip);
      for (let i = 0; i < 6; i += 1) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(r * 0.05, r * 1.05, r * 0.05), hullMat);
        const angle = (i / 6) * Math.PI * 2;
        spoke.position.set(Math.cos(angle) * r * 0.52, Math.sin(angle) * r * 0.52, 0);
        spoke.rotation.z = angle - Math.PI / 2;
        ringGroup.add(spoke);
      }
      ringGroup.rotation.set(1.18, 0.22, 0);
      group.add(ringGroup);
      spinParts.push({ mesh: ringGroup, speed: 0.26, axis: "z" });

      const solarTex = createSolarArrayTexture(THREE);
      const solarMat = new THREE.MeshStandardMaterial({
        map: solarTex,
        metalness: 0.55,
        roughness: 0.22,
        side: THREE.DoubleSide,
      });
      [-1, 1].forEach((side) => {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, r * 1.8, 8), hullMat);
        mast.rotation.z = Math.PI / 2;
        mast.position.x = side * r * 1.25;
        group.add(mast);

        [-0.3, 0.3].forEach((zOff) => {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(r * 1.35, 0.018, r * 0.44), solarMat);
          wing.position.set(side * r * 1.48, 0, zOff * r);
          wing.rotation.x = 0.32;
          wing.userData = { dest };
          group.add(wing);
        });
      });

      const strobe = new THREE.PointLight(0x2ce8f5, 2.2, 12);
      strobe.position.set(0, r * 1.1, 0);
      group.add(strobe);
    } else if (dest.kind === "cluster") {
      // 03. PROJECT PLANETS — Binary Oceanic-Cyber World (Night City Lights) + Craggy Moon
      const terra = createTerraCyberTextures(THREE, 23.7);
      const worldA = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.86, 64, 48),
        new THREE.MeshStandardMaterial({
          map: terra.map,
          roughnessMap: terra.roughnessMap,
          emissive: new THREE.Color(0xffdfa8),
          emissiveMap: terra.emissiveMap,
          emissiveIntensity: 1.4,
          roughness: 0.88,
          metalness: 0.12,
        })
      );
      worldA.position.set(-r * 0.62, 0.1, 0);
      worldA.userData = { dest };
      group.add(worldA);
      spinParts.push({ mesh: worldA, speed: 0.12 });

      const cloudsA = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.885, 48, 32),
        new THREE.MeshStandardMaterial({
          map: createCloudLayerTexture(THREE, 61.2),
          transparent: true,
          opacity: 0.48,
          roughness: 0.9,
          depthWrite: false,
        })
      );
      cloudsA.position.copy(worldA.position);
      group.add(cloudsA);
      spinParts.push({ mesh: cloudsA, speed: 0.17 });

      const atmoA = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.99, 48, 32),
        createAtmosphereMaterial(THREE, 0x38bdf8, 3.2, 1.35)
      );
      atmoA.position.copy(worldA.position);
      group.add(atmoA);

      const moonB = createMoonCraterTextures(THREE, 88, 0xb68a7a);
      const worldB = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.44, 42, 32),
        new THREE.MeshStandardMaterial({
          map: moonB.map,
          bumpMap: moonB.bumpMap,
          bumpScale: 0.035,
          roughness: 0.82,
        })
      );
      worldB.position.set(r * 0.95, -0.28, 0.35);
      worldB.userData = { dest };
      group.add(worldB);
      spinParts.push({ mesh: worldB, speed: 0.22 });

      const orbitArc = new THREE.Mesh(
        new THREE.TorusGeometry(r * 1.15, 0.014, 8, 96),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.38 })
      );
      orbitArc.rotation.set(1.18, -0.3, 0);
      group.add(orbitArc);
      spinParts.push({ mesh: orbitArc, speed: 0.15, axis: "z" });
    } else if (dest.kind === "satellite") {
      // 04. MUSIC SATELLITE — Acoustic Gimbal Observatory SAT-04
      const carbon = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.32 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.88, roughness: 0.24 });

      const coreCrystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(r * 0.34, 1),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x2ce8f5,
          emissiveIntensity: 1.5,
          metalness: 0.3,
          roughness: 0.15,
        })
      );
      coreCrystal.userData = { dest };
      group.add(coreCrystal);
      spinParts.push({ mesh: coreCrystal, speed: 0.45 });

      const g1 = new THREE.Mesh(new THREE.TorusGeometry(r * 0.72, 0.036, 12, 72), gold);
      const g2 = new THREE.Mesh(new THREE.TorusGeometry(r * 0.94, 0.03, 12, 72), carbon);
      const g3 = new THREE.Mesh(new THREE.TorusGeometry(r * 1.16, 0.022, 10, 72), gold);
      g1.rotation.x = 0.7;
      g2.rotation.y = 0.9;
      g3.rotation.set(1.25, 0.4, 0);
      group.add(g1, g2, g3);
      spinParts.push({ mesh: g1, speed: 0.42, axis: "x" });
      spinParts.push({ mesh: g2, speed: -0.31, axis: "y" });
      spinParts.push({ mesh: g3, speed: 0.22, axis: "z" });

      const dish = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.62, r * 0.12, r * 0.32, 32, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.22, side: THREE.DoubleSide })
      );
      dish.position.y = r * 0.68;
      group.add(dish);

      const harmonicWave = new THREE.Mesh(
        new THREE.PlaneGeometry(r * 2.5, r * 2.5),
        createPortalShaderMaterial(THREE, 0x2ce8f5)
      );
      harmonicWave.rotation.x = 1.25;
      group.add(harmonicWave);
      customUniforms.push(harmonicWave.material.uniforms.uTime);
    } else if (dest.kind === "dream") {
      // 05. DREAM PLANET — Banded Amethyst-Rose Gas Giant + Cassini Ring + Instanced Ice Asteroids
      const giantTex = createGasGiantTextures(THREE, 44.2);
      const giant = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.96, 64, 48),
        new THREE.MeshStandardMaterial({
          map: giantTex.map,
          roughness: 0.65,
          metalness: 0.06,
        })
      );
      giant.userData = { dest };
      group.add(giant);
      spinParts.push({ mesh: giant, speed: 0.11 });

      const haze = new THREE.Mesh(
        new THREE.SphereGeometry(r * 1.11, 48, 32),
        createAtmosphereMaterial(THREE, 0xfb7185, 3.0, 1.3)
      );
      group.add(haze);

      const ringGeo = new THREE.RingGeometry(r * 1.26, r * 2.15, 128, 1);
      // Radial UV remapping for Cassini gap band texture
      const pos = ringGeo.attributes.position;
      const uv = ringGeo.attributes.uv;
      const v3 = new THREE.Vector3();
      for (let i = 0; i < pos.count; i += 1) {
        v3.fromBufferAttribute(pos, i);
        const len = v3.length();
        const u = (len - r * 1.26) / (r * (2.15 - 1.26));
        uv.setXY(i, u, 0.5);
      }
      const ringMat = new THREE.MeshStandardMaterial({
        map: createPlanetaryRingTexture(THREE, 0x94a3b8, 0xfda4af),
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        roughness: 0.6,
        depthWrite: false,
      });
      const rings = new THREE.Mesh(ringGeo, ringMat);
      rings.rotation.set(1.26, 0.34, -0.18);
      group.add(rings);

      // Instanced ice rocks orbiting ring perimeter
      const rockCount = 120;
      const rockInst = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.032, 0),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.2 }),
        rockCount
      );
      const dummy = new THREE.Object3D();
      for (let i = 0; i < rockCount; i += 1) {
        const ang = (i / rockCount) * Math.PI * 2 + Math.random() * 0.2;
        const rad = r * (1.35 + Math.random() * 0.72);
        dummy.position.set(Math.cos(ang) * rad, (Math.random() - 0.5) * 0.06, Math.sin(ang) * rad);
        dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        const s = 0.6 + Math.random() * 1.4;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        rockInst.setMatrixAt(i, dummy.matrix);
      }
      rockInst.rotation.copy(rings.rotation);
      group.add(rockInst);
      spinParts.push({ mesh: rockInst, speed: 0.06, axis: "y" });
    } else {
      // 06. COMMUNICATION STATION — Alcubierre Subspace Ring Portal TX-06
      const monolithMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.26 });
      const energyMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0xff2846,
        emissiveIntensity: 1.45,
        metalness: 0.75,
        roughness: 0.2,
      });

      const gateFrame = new THREE.Mesh(new THREE.TorusGeometry(r * 1.04, r * 0.12, 18, 84), monolithMat);
      gateFrame.userData = { dest };
      group.add(gateFrame);

      const conduitRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.92, 0.032, 10, 84), energyMat);
      group.add(conduitRing);

      // 8 radial thruster/anchor pylons around gate perimeter
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(r * 0.14, r * 0.24, r * 0.24), monolithMat);
        pylon.position.set(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12, 0);
        pylon.rotation.z = a;
        group.add(pylon);
      }

      const portalDisc = new THREE.Mesh(
        new THREE.CircleGeometry(r * 0.88, 64),
        createPortalShaderMaterial(THREE, 0x38bdf8)
      );
      group.add(portalDisc);
      customUniforms.push(portalDisc.material.uniforms.uTime);

      const pulsar = new THREE.Mesh(
        new THREE.OctahedronGeometry(r * 0.2, 2),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      pulsar.position.set(0, 0, -0.35);
      group.add(pulsar);
      spinParts.push({ mesh: pulsar, speed: 0.95 });
    }

    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.85, 12, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitSphere.userData = { dest };
    group.add(hitSphere);
    group.userData.spinParts = spinParts;
    group.userData.customUniforms = customUniforms;

    return { group, hitSphere };
  }

  /* ------------------------------------------------------------------------ */
  /* MAIN SCENE ENGINE                                                        */
  /* ------------------------------------------------------------------------ */
  function create3DScene(canvas, opts) {
    const THREE = global.THREE;
    if (!THREE) return null;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch (_err) {
      return null;
    }

    const reducedMotion = Boolean(opts && opts.reducedMotion);
    const destinations = (opts && opts.destinations) || [];
    const onSelect = (opts && opts.onSelect) || (() => {});
    const onHover = (opts && opts.onHover) || (() => {});
    const onTelemetry = (opts && opts.onTelemetry) || (() => {});

    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setSize(global.innerWidth, global.innerHeight, false);
    renderer.setClearColor(0x030509, 1);
    if ("ACESFilmicToneMapping" in THREE) renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    if ("sRGBEncoding" in THREE) renderer.outputEncoding = THREE.sRGBEncoding;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x04060c, 0.0055);

    const camera = new THREE.PerspectiveCamera(48, global.innerWidth / global.innerHeight, 0.08, 320);
    const cruiseCamPos = new THREE.Vector3(0, 0.14, 3.0);
    const cruiseTarget = new THREE.Vector3(0, 0.0, -22.0);
    camera.position.copy(cruiseCamPos);
    scene.add(camera);

    // Mount sculpted 3D spacecraft cockpit geometry onto camera with slight inertia lag
    const { rig: cockpitRig, dashBounce } = buildCockpitRig(THREE);
    camera.add(cockpitRig);

    const desiredCamPos = cruiseCamPos.clone();
    const desiredTarget = cruiseTarget.clone();
    const liveTarget = cruiseTarget.clone();

    // Cinematic Three-Point + Planetary Bounce Lighting
    scene.add(new THREE.AmbientLight(0x1f2b3d, 0.8));
    const sunKey = new THREE.DirectionalLight(0xfff1e0, 1.85);
    sunKey.position.set(18, 12, 16);
    scene.add(sunKey);

    const cosmicFill = new THREE.DirectionalLight(0x46d8ff, 0.78);
    cosmicFill.position.set(-20, -6, 10);
    scene.add(cosmicFill);

    const planetBounce = new THREE.PointLight(0x8cf6ff, 1.6, 48);
    planetBounce.position.set(0, 0, -14);
    scene.add(planetBounce);

    // Deep-Space Procedural Nebula Sky Dome
    const skyDome = createDeepSpaceSkyDome(THREE);
    scene.add(skyDome.mesh);

    // Distant Multi-Spiral Galaxy Core (3,600 stars + dusty rose/ice-cyan arms)
    const galaxyGroup = new THREE.Group();
    galaxyGroup.position.set(1.8, 4.5, -108);
    galaxyGroup.rotation.set(0.98, 0.22, -0.35);
    const gxCount = 2600;
    const gxPos = new Float32Array(gxCount * 3);
    const gxCol = new Float32Array(gxCount * 3);
    for (let i = 0; i < gxCount; i += 1) {
      const arm = (i % 3) * ((Math.PI * 2) / 3);
      const t = Math.pow(i / gxCount, 0.82);
      const dist = t * 28;
      const spread = (1 - t * 0.4) * 2.4;
      const angle = arm + dist * 0.36;
      gxPos[i * 3] = Math.cos(angle) * dist + (Math.random() - 0.5) * spread;
      gxPos[i * 3 + 1] = (Math.random() - 0.5) * (0.9 + (1 - t) * 1.4);
      gxPos[i * 3 + 2] = Math.sin(angle) * dist + (Math.random() - 0.5) * spread;
      const col = new THREE.Color(
        t < 0.18 ? 0xfff3db : i % 5 === 0 ? 0xfb7185 : i % 3 === 0 ? 0x7dd3fc : 0xe2e8f0
      );
      gxCol[i * 3] = col.r;
      gxCol[i * 3 + 1] = col.g;
      gxCol[i * 3 + 2] = col.b;
    }
    const gxGeo = new THREE.BufferGeometry();
    gxGeo.setAttribute("position", new THREE.BufferAttribute(gxPos, 3));
    gxGeo.setAttribute("color", new THREE.BufferAttribute(gxCol, 3));
    galaxyGroup.add(
      new THREE.Points(
        gxGeo,
        new THREE.PointsMaterial({
          size: 0.24,
          vertexColors: true,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      )
    );
    scene.add(galaxyGroup);

    // Multi-Spectral Airy-Disk Starfield (Soft Circular Points via Shader)
    const starCount = 1600;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    for (let i = 0; i < starCount; i += 1) {
      starPos[i * 3] = (Math.random() - 0.5) * 90;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 58;
      starPos[i * 3 + 2] = -Math.random() * 115;
      starSize[i] = 1.6 + Math.random() * 4.2;
      const c = new THREE.Color(
        i % 11 === 0 ? 0xffb88c : i % 7 === 0 ? 0x8cf6ff : i % 13 === 0 ? 0xfca5a5 : 0xf1f5f9
      );
      starCol[i * 3] = c.r;
      starCol[i * 3 + 1] = c.g;
      starCol[i * 3 + 2] = c.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
    starGeo.setAttribute("aSize", new THREE.BufferAttribute(starSize, 1));
    const starMat = new THREE.ShaderMaterial({
      vertexShader: [
        "attribute float aSize;",
        "attribute vec3 color;",
        "varying vec3 vColor;",
        "void main() {",
        "  vColor = color;",
        "  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);",
        "  gl_PointSize = aSize * (28.0 / max(1.0, -mvPos.z));",
        "  gl_Position = projectionMatrix * mvPos;",
        "}",
      ].join("\n"),
      fragmentShader: [
        "varying vec3 vColor;",
        "void main() {",
        "  float d = length(gl_PointCoord - vec2(0.5));",
        "  if (d > 0.5) discard;",
        "  float alpha = pow(1.0 - d * 2.0, 2.2);",
        "  gl_FragColor = vec4(vColor, alpha);",
        "}",
      ].join("\n"),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // GLSL Hyperspace Plasma Tunnel & Chromatic Warp Streaks
    const hyperspace = createHyperspaceTunnel(THREE);
    camera.add(hyperspace.mesh);

    const streakCount = 180;
    const streakPos = new Float32Array(streakCount * 6);
    const streakSeed = [];
    for (let i = 0; i < streakCount; i += 1) {
      let sx = (Math.random() - 0.5) * 34;
      let sy = (Math.random() - 0.5) * 22;
      if (Math.abs(sx) < 2.2 && Math.abs(sy) < 1.6) sx += 4.2;
      const sz = -Math.random() * 85;
      streakSeed.push({ x: sx, y: sy, z: sz });
      streakPos[i * 6] = sx;
      streakPos[i * 6 + 1] = sy;
      streakPos[i * 6 + 2] = sz;
      streakPos[i * 6 + 3] = sx;
      streakPos[i * 6 + 4] = sy;
      streakPos[i * 6 + 5] = sz;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPos, 3));
    const streakMat = new THREE.LineBasicMaterial({ color: 0x9bf6ff, transparent: true, opacity: 0.0 });
    scene.add(new THREE.LineSegments(streakGeo, streakMat));

    // Ambient Deep-Space Drifting Asteroids for Foreground Parallax
    const asteroidCluster = new THREE.Group();
    const astTex = createMoonCraterTextures(THREE, 71, 0x64748b);
    const astMat = new THREE.MeshStandardMaterial({ map: astTex.map, bumpMap: astTex.bumpMap, bumpScale: 0.04, roughness: 0.85 });
    for (let i = 0; i < 18; i += 1) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12 + Math.random() * 0.25, 1), astMat);
      rock.position.set((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 14, -8 - Math.random() * 34);
      rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      asteroidCluster.add(rock);
    }
    scene.add(asteroidCluster);

    // Build all 6 AAA Destination Worlds
    const celestials = [];
    const hitTargets = [];

    destinations.forEach((dest) => {
      const { group, hitSphere } = buildCelestialWorld(THREE, dest);
      group.position.set(dest.pos[0], dest.pos[1], dest.pos[2]);
      scene.add(group);
      hitTargets.push(hitSphere);
      celestials.push({
        dest,
        group,
        basePos: new THREE.Vector3(dest.pos[0], dest.pos[1], dest.pos[2]),
      });
    });

    // Flight & Docking State Machine
    let flightState = "cruise";
    let activeDestId = null;
    let hoveredDestId = null;
    let warpFactor = 0;
    let targetWarpFactor = 0;
    let speedMult = 1.0;
    let pointerNorm = { x: 0, y: 0 };
    let bankRoll = 0;
    let bankTarget = 0;
    const pointer = new THREE.Vector2(999, 999);
    const raycaster = new THREE.Raycaster();
    let travelTimerA = 0;
    let travelTimerB = 0;

    function onPointerMove(e) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointerNorm = { x: pointer.x, y: pointer.y };
    }

    function onClick() {
      if (flightState !== "cruise") return;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0 && hits[0].object.userData.dest) {
        onSelect(hits[0].object.userData.dest);
      }
    }

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("click", onClick);

    function onResize() {
      camera.aspect = global.innerWidth / global.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(global.innerWidth, global.innerHeight, false);
    }
    global.addEventListener("resize", onResize);

    function travelTo(destId, onPhase, onDocked) {
      const targetObj = celestials.find((c) => c.dest.id === destId);
      if (!targetObj) return;
      global.clearTimeout(travelTimerA);
      global.clearTimeout(travelTimerB);

      activeDestId = destId;
      onHover(null, null);

      const p = targetObj.basePos;
      const r = targetObj.dest.radius || 1.3;
      planetBounce.color.set(targetObj.dest.accent || "#8cf6ff");
      planetBounce.position.set(p.x, p.y, p.z + 2.5);
      dashBounce.color.set(targetObj.dest.secondary || "#8cf6ff");

      if (reducedMotion) {
        flightState = "docked";
        warpFactor = 0;
        targetWarpFactor = 0;
        desiredCamPos.set(p.x - 0.65, p.y + 0.12, p.z + r * 3.15);
        desiredTarget.set(p.x + 1.08, p.y - 0.06, p.z);
        if (onPhase) onPhase("docked", targetObj.dest);
        if (onDocked) onDocked(targetObj.dest);
        return;
      }

      // Stage 1: Hyperspace Tunnel Ignition & Thrust Acceleration
      flightState = "accelerating";
      targetWarpFactor = 1.0;
      bankTarget = p.x > 0 ? -0.14 : 0.14;
      desiredCamPos.set(p.x * 0.42, p.y * 0.42, p.z + 11.2);
      desiredTarget.set(p.x, p.y, p.z);
      if (onPhase) onPhase("accelerating", targetObj.dest);

      // Stage 2: Deceleration & Orbital Banking Entry framing world cleanly on left windshield
      travelTimerA = global.setTimeout(() => {
        flightState = "docking";
        targetWarpFactor = 0.12;
        bankTarget = 0.025;
        desiredCamPos.set(p.x - 0.72, p.y + 0.16, p.z + r * 3.15);
        desiredTarget.set(p.x + 1.12, p.y - 0.06, p.z);
        if (onPhase) onPhase("docking", targetObj.dest);
      }, 920);

      // Stage 3: Docked Orbital Lock
      travelTimerB = global.setTimeout(() => {
        flightState = "docked";
        targetWarpFactor = 0;
        bankTarget = 0;
        if (onPhase) onPhase("docked", targetObj.dest);
        if (onDocked) onDocked(targetObj.dest);
      }, 1580);
    }

    function returnToCruise() {
      global.clearTimeout(travelTimerA);
      global.clearTimeout(travelTimerB);
      flightState = "cruise";
      activeDestId = null;
      targetWarpFactor = 0;
      bankTarget = 0;
      dashBounce.color.setHex(0x52e5ff);
      desiredCamPos.copy(cruiseCamPos);
      desiredTarget.copy(cruiseTarget);
      onHover(null, null);
    }

    // Pre-allocated temp vectors to keep renderLoop allocation-free
    const clock = new THREE.Clock();
    const tmpCamGoal = new THREE.Vector3();
    const tmpTargGoal = new THREE.Vector3();
    const tmpScale = new THREE.Vector3();
    const tmpProj = new THREE.Vector3();
    let rafId = 0;
    let lastTel = 0;

    function renderLoop() {
      rafId = global.requestAnimationFrame(renderLoop);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const motion = reducedMotion ? 0.05 : speedMult;

      warpFactor += (targetWarpFactor - warpFactor) * Math.min(1, dt * 4.2);
      hyperspace.mat.uniforms.uTime.value = elapsed;
      hyperspace.mat.uniforms.uWarp.value = warpFactor;
      skyDome.mat.uniforms.uTime.value = elapsed;

      const targetFov = 48 + warpFactor * 19;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 5.6);
        camera.updateProjectionMatrix();
      }

      // Advance Z-depth stars smoothly (accelerating dramatically in warp)
      const zVel = (1.9 + warpFactor * 60) * motion;
      const sArr = starGeo.attributes.position.array;
      for (let i = 0; i < starCount; i += 1) {
        sArr[i * 3 + 2] += zVel * dt;
        if (sArr[i * 3 + 2] > 6) {
          sArr[i * 3 + 2] = -114 - Math.random() * 6;
          sArr[i * 3] = (Math.random() - 0.5) * 90;
          sArr[i * 3 + 1] = (Math.random() - 0.5) * 58;
        }
      }
      starGeo.attributes.position.needsUpdate = true;

      // Update chromatic warp streaks
      streakMat.opacity = Math.max(0, warpFactor * 0.78);
      if (warpFactor > 0.025) {
        const lArr = streakGeo.attributes.position.array;
        const streakLen = 0.9 + warpFactor * 11.5;
        for (let i = 0; i < streakCount; i += 1) {
          const seed = streakSeed[i];
          seed.z += zVel * 1.55 * dt;
          if (seed.z > 8) seed.z = -85;
          lArr[i * 6] = seed.x;
          lArr[i * 6 + 1] = seed.y;
          lArr[i * 6 + 2] = seed.z;
          lArr[i * 6 + 3] = seed.x;
          lArr[i * 6 + 4] = seed.y;
          lArr[i * 6 + 5] = seed.z - streakLen;
        }
        streakGeo.attributes.position.needsUpdate = true;
      }

      galaxyGroup.rotation.y += dt * 0.014 * motion;
      asteroidCluster.children.forEach((rock, idx) => {
        rock.rotation.x += dt * 0.14 * (idx % 2 === 0 ? 1 : -1) * motion;
        rock.rotation.y += dt * 0.18 * motion;
      });

      // Animate all 6 detailed worlds, cloud layers, rings, shaders & orbits
      celestials.forEach((c, idx) => {
        const g = c.group;
        const isTarget = activeDestId === c.dest.id || hoveredDestId === c.dest.id;
        if (!reducedMotion) {
          g.position.y = c.basePos.y + Math.sin(elapsed * 0.55 + idx * 1.3) * 0.12;
        }
        if (g.userData.spinParts) {
          g.userData.spinParts.forEach((sp) => {
            const ax = sp.axis || "y";
            sp.mesh.rotation[ax] += dt * sp.speed * motion;
          });
        }
        if (g.userData.customUniforms) {
          g.userData.customUniforms.forEach((u) => {
            u.value = elapsed;
          });
        }
        if (g.userData.orbitPart) {
          g.userData.orbitPart.position.x = Math.cos(elapsed * 0.48) * c.dest.radius * 2.15;
          g.userData.orbitPart.position.z = Math.sin(elapsed * 0.48) * c.dest.radius * 2.15;
        }
        const goalScale = isTarget && (flightState === "docking" || flightState === "docked")
          ? 1.24
          : isTarget
            ? 1.1
            : 1.0;
        tmpScale.set(goalScale, goalScale, goalScale);
        g.scale.lerp(tmpScale, 0.08);
      });

      // First-person cockpit banking, breathing & engine shake
      const lookX = flightState === "cruise" && !reducedMotion ? pointerNorm.x * 1.35 : 0;
      const lookY = flightState === "cruise" && !reducedMotion ? pointerNorm.y * 0.65 : 0;
      const shakeX = !reducedMotion ? (Math.random() - 0.5) * warpFactor * 0.075 : 0;
      const shakeY = !reducedMotion ? (Math.random() - 0.5) * warpFactor * 0.06 : 0;
      const orbitFloatX = !reducedMotion && flightState === "docked" ? Math.sin(elapsed * 0.42) * 0.07 : 0;
      const orbitFloatY = !reducedMotion && flightState === "docked" ? Math.cos(elapsed * 0.36) * 0.05 : 0;

      tmpCamGoal.set(
        desiredCamPos.x + lookX * 0.25 + shakeX + orbitFloatX,
        desiredCamPos.y + lookY * 0.18 + shakeY + orbitFloatY,
        desiredCamPos.z
      );
      tmpTargGoal.set(desiredTarget.x + lookX * 1.15, desiredTarget.y + lookY * 0.78, desiredTarget.z);

      camera.position.lerp(tmpCamGoal, reducedMotion ? 0.35 : 0.075);
      liveTarget.lerp(tmpTargGoal, reducedMotion ? 0.35 : 0.085);
      camera.lookAt(liveTarget);

      // Smooth cockpit inertia banking relative to camera
      const targetBank = flightState === "cruise" ? -pointerNorm.x * 0.045 : bankTarget;
      bankRoll += (targetBank - bankRoll) * Math.min(1, dt * 3.5);
      cockpitRig.rotation.z = bankRoll;
      cockpitRig.position.x = shakeX * 0.35;
      cockpitRig.position.y = shakeY * 0.35 - warpFactor * 0.025;

      // Raycast planets in cruise mode
      if (flightState === "cruise") {
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(hitTargets, false);
        const hitDest = hits.length > 0 ? hits[0].object.userData.dest : null;
        if (hitDest) {
          hoveredDestId = hitDest.id;
          hits[0].object.getWorldPosition(tmpProj);
          tmpProj.project(camera);
          onHover(hitDest, {
            x: ((tmpProj.x + 1) / 2) * global.innerWidth,
            y: ((-tmpProj.y + 1) / 2) * global.innerHeight,
          });
        } else if (hoveredDestId) {
          hoveredDestId = null;
          onHover(null, null);
        }
      }

      if (elapsed - lastTel > 0.1) {
        lastTel = elapsed;
        const speedC = (0.08 + warpFactor * 4.72).toFixed(2);
        const hdg = Math.round(((180 + pointerNorm.x * 24) % 360 + 360) % 360);
        const pitch = (pointerNorm.y * 12).toFixed(1);
        onTelemetry({ speedC, hdg, pitch, warpFactor, flightState });
      }

      renderer.render(scene, camera);
    }

    renderLoop();

    return {
      modeLabel: "WEBGL COCKPIT CORE",
      travelTo,
      returnToCruise,
      setTargetHover(destId) {
        hoveredDestId = destId || null;
      },
      setSpeedMultiplier(v) {
        speedMult = Math.max(0.4, Math.min(2.4, Number(v) || 1));
      },
      destroy() {
        global.cancelAnimationFrame(rafId);
        global.clearTimeout(travelTimerA);
        global.clearTimeout(travelTimerB);
        canvas.removeEventListener("pointermove", onPointerMove);
        canvas.removeEventListener("click", onClick);
        global.removeEventListener("resize", onResize);
        renderer.dispose();
      },
    };
  }

  global.SUNANDA_WORLD_3D = { create: create3DScene };
})(window);
