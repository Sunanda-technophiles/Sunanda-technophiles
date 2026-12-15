/**
 * Three.js First-Person Spacecraft Deep-Space Engine for SUNANDA WORLD.
 * Renders moving Z-depth starfield, warp speed streaks, distant spiral galaxy & nebulae,
 * and 6 sculpted 3D celestial destinations with acceleration, planet growth, and docking.
 */
(function (global) {
  "use strict";

  function makeGlowTexture(innerRgba, midRgba) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
    g.addColorStop(0, innerRgba);
    g.addColorStop(0.38, midRgba);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return c;
  }

  function buildCelestialMesh(THREE, dest) {
    const group = new THREE.Group();
    const accent = new THREE.Color(dest.accent);
    const secondary = new THREE.Color(dest.secondary);
    const r = dest.radius || 1.25;

    if (dest.kind === "planet") {
      // CREATOR PLANET — Fractured obsidian & magma-crimson world + moon + atmosphere halo
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(r, 36, 28),
        new THREE.MeshStandardMaterial({
          color: 0x220c14,
          emissive: 0x5c0c1c,
          emissiveIntensity: 0.72,
          roughness: 0.62,
          metalness: 0.25,
        })
      );
      core.userData = { dest };
      group.add(core);

      const grid = new THREE.Mesh(
        new THREE.SphereGeometry(r * 1.02, 16, 12),
        new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.28 })
      );
      group.add(grid);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(r * 1.28, r * 1.33, 64),
        new THREE.MeshBasicMaterial({ color: secondary, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      halo.rotation.set(1.22, 0.25, 0);
      group.add(halo);

      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.24, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55 })
      );
      moon.position.set(r * 1.9, r * 0.45, 0.4);
      group.add(moon);
      group.userData.spinPart = core;
      group.userData.orbitPart = moon;
    } else if (dest.kind === "station") {
      // CODE STATION — Orbital ring foundry + structural core + cyan solar arrays
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.32, r * 0.32, r * 1.25, 16),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 })
      );
      hub.userData = { dest };
      group.add(hub);

      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.92, r * 0.08, 12, 48),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: accent,
          emissiveIntensity: 0.55,
          metalness: 0.8,
          roughness: 0.25,
        })
      );
      torus.rotation.x = Math.PI / 2.2;
      torus.userData = { dest };
      group.add(torus);

      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(
          new THREE.BoxGeometry(r * 1.2, 0.05, r * 0.48),
          new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.65 })
        );
        wing.position.x = side * r * 1.45;
        wing.userData = { dest };
        group.add(wing);
      });
      group.userData.spinPart = torus;
    } else if (dest.kind === "cluster") {
      // PROJECT PLANETS — Binary orbiting worlds
      const p1 = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.72, 28, 22),
        new THREE.MeshStandardMaterial({ color: 0x0d2b2e, emissive: 0x134e4a, emissiveIntensity: 0.65, roughness: 0.45 })
      );
      p1.position.set(-r * 0.68, 0.15, 0);
      p1.userData = { dest };
      group.add(p1);

      const p2 = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.52, 24, 18),
        new THREE.MeshStandardMaterial({ color: 0x2c0a14, emissive: 0x881337, emissiveIntensity: 0.75, roughness: 0.48 })
      );
      p2.position.set(r * 0.82, -0.25, 0.35);
      p2.userData = { dest };
      group.add(p2);

      const link = new THREE.Mesh(
        new THREE.TorusGeometry(r * 1.18, 0.02, 8, 64),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.35 })
      );
      link.rotation.set(1.15, -0.35, 0);
      group.add(link);
      group.userData.spinPart = link;
    } else if (dest.kind === "satellite") {
      // MUSIC SATELLITE — Acoustic dish array & broadcast beacon
      const body = new THREE.Mesh(
        new THREE.OctahedronGeometry(r * 0.56, 1),
        new THREE.MeshStandardMaterial({ color: 0x1e2430, emissive: 0x3b0d18, emissiveIntensity: 0.6, metalness: 0.75 })
      );
      body.userData = { dest };
      group.add(body);

      const dish = new THREE.Mesh(
        new THREE.ConeGeometry(r * 0.78, r * 0.45, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
      );
      dish.position.y = r * 0.55;
      dish.rotation.x = Math.PI;
      dish.userData = { dest };
      group.add(dish);

      const pulseRing = new THREE.Mesh(
        new THREE.TorusGeometry(r * 1.08, 0.025, 8, 56),
        new THREE.MeshBasicMaterial({ color: secondary, transparent: true, opacity: 0.55 })
      );
      pulseRing.rotation.x = 1.3;
      group.add(pulseRing);
      group.userData.spinPart = pulseRing;
    } else if (dest.kind === "dream") {
      // DREAM PLANET — Rose-indigo atmospheric ringed sphere
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.88, 32, 24),
        new THREE.MeshStandardMaterial({ color: 0x1f1235, emissive: 0x701a45, emissiveIntensity: 0.65, roughness: 0.5 })
      );
      sphere.userData = { dest };
      group.add(sphere);

      const ringOuter = new THREE.Mesh(
        new THREE.RingGeometry(r * 1.18, r * 1.72, 64),
        new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.36, side: THREE.DoubleSide })
      );
      ringOuter.rotation.set(1.28, 0.38, -0.2);
      ringOuter.userData = { dest };
      group.add(ringOuter);
      group.userData.spinPart = ringOuter;
    } else {
      // COMMUNICATION STATION — Subspace ring portal & glowing beacon core
      const gate = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.95, r * 0.11, 14, 60),
        new THREE.MeshStandardMaterial({
          color: 0x181c28,
          emissive: accent,
          emissiveIntensity: 0.85,
          metalness: 0.7,
          roughness: 0.25,
        })
      );
      gate.userData = { dest };
      group.add(gate);

      const beacon = new THREE.Mesh(
        new THREE.IcosahedronGeometry(r * 0.32, 0),
        new THREE.MeshBasicMaterial({ color: secondary, wireframe: true, transparent: true, opacity: 0.85 })
      );
      beacon.userData = { dest };
      group.add(beacon);
      group.userData.spinPart = beacon;
    }

    // Invisible generous hit sphere so targeting from pilot seat feels effortless
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.65, 12, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitSphere.userData = { dest };
    group.add(hitSphere);

    return { group, hitSphere };
  }

  function create3DScene(canvas, opts) {
    const THREE = global.THREE;
    if (!THREE) return null;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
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
    renderer.setClearColor(0x040509, 1);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x040509, 0.011);

    const camera = new THREE.PerspectiveCamera(48, global.innerWidth / global.innerHeight, 0.1, 220);
    const cruiseCamPos = new THREE.Vector3(0, 0.15, 3.0);
    const cruiseTarget = new THREE.Vector3(0, 0.0, -22.0);
    camera.position.copy(cruiseCamPos);

    const desiredCamPos = cruiseCamPos.clone();
    const desiredTarget = cruiseTarget.clone();
    const liveTarget = cruiseTarget.clone();

    // Deep-Space Illumination
    scene.add(new THREE.AmbientLight(0x28344a, 0.95));
    const sunKey = new THREE.DirectionalLight(0xffdee8, 1.45);
    sunKey.position.set(16, 12, 14);
    scene.add(sunKey);

    const cyanFill = new THREE.DirectionalLight(0x2ce8f5, 0.95);
    cyanFill.position.set(-18, -6, 8);
    scene.add(cyanFill);

    const crimsonRim = new THREE.PointLight(0xff2846, 2.8, 55);
    crimsonRim.position.set(-6, 4, -8);
    scene.add(crimsonRim);

    // Distant Deep-Space Nebulae & Spiral Galaxy Sprites
    const nebRed = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(makeGlowTexture("rgba(255,40,70,0.42)", "rgba(120,14,42,0.14)")),
        transparent: true,
        depthWrite: false,
      })
    );
    nebRed.position.set(-18, 9, -62);
    nebRed.scale.set(42, 32, 1);
    scene.add(nebRed);

    const nebCyan = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(makeGlowTexture("rgba(44,232,245,0.28)", "rgba(14,72,96,0.1)")),
        transparent: true,
        depthWrite: false,
      })
    );
    nebCyan.position.set(20, -6, -68);
    nebCyan.scale.set(48, 34, 1);
    scene.add(nebCyan);

    // Distant Tilted Spiral Galaxy Core
    const galaxyGroup = new THREE.Group();
    galaxyGroup.position.set(2.5, 4.8, -72);
    galaxyGroup.rotation.set(0.95, 0.25, -0.4);
    const gxCount = 320;
    const gxPos = new Float32Array(gxCount * 3);
    const gxCol = new Float32Array(gxCount * 3);
    for (let i = 0; i < gxCount; i += 1) {
      const arm = (i % 3) * ((Math.PI * 2) / 3);
      const dist = (i / gxCount) * 14;
      const angle = arm + dist * 0.55;
      gxPos[i * 3] = Math.cos(angle) * dist + (Math.random() - 0.5) * 1.4;
      gxPos[i * 3 + 1] = (Math.random() - 0.5) * 0.7;
      gxPos[i * 3 + 2] = Math.sin(angle) * dist + (Math.random() - 0.5) * 1.4;
      const c = new THREE.Color(i % 4 === 0 ? 0xff4d6d : i % 3 === 0 ? 0x2ce8f5 : 0xf1f5f9);
      gxCol[i * 3] = c.r;
      gxCol[i * 3 + 1] = c.g;
      gxCol[i * 3 + 2] = c.b;
    }
    const gxGeo = new THREE.BufferGeometry();
    gxGeo.setAttribute("position", new THREE.BufferAttribute(gxPos, 3));
    gxGeo.setAttribute("color", new THREE.BufferAttribute(gxCol, 3));
    galaxyGroup.add(new THREE.Points(gxGeo, new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 0.75 })));
    scene.add(galaxyGroup);

    // Moving Starfield + Warp Streaks rushing past cockpit
    const starCount = 620;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      starPos[i * 3] = (Math.random() - 0.5) * 70;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 44;
      starPos[i * 3 + 2] = -Math.random() * 95;
      const col = new THREE.Color(i % 9 === 0 ? 0xff4d6d : i % 5 === 0 ? 0x2ce8f5 : 0xe2e8f0);
      starCol[i * 3] = col.r;
      starCol[i * 3 + 1] = col.g;
      starCol[i * 3 + 2] = col.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.14, vertexColors: true, transparent: true, opacity: 0.88 })));

    // Warp Streak LineSegments (stretched dynamically during acceleration)
    const streakCount = 120;
    const streakPos = new Float32Array(streakCount * 6);
    const streakSeed = [];
    for (let i = 0; i < streakCount; i += 1) {
      let sx = (Math.random() - 0.5) * 32;
      let sy = (Math.random() - 0.5) * 20;
      if (Math.abs(sx) < 2.2 && Math.abs(sy) < 1.5) sx += 4;
      const sz = -Math.random() * 75;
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
    const streakMat = new THREE.LineBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.0 });
    scene.add(new THREE.LineSegments(streakGeo, streakMat));

    // Build 6 Celestial Worlds inside Deep Space
    const celestials = [];
    const hitTargets = [];

    destinations.forEach((dest) => {
      const { group, hitSphere } = buildCelestialMesh(THREE, dest);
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
    let flightState = "cruise"; // cruise | accelerating | docked
    let activeDestId = null;
    let hoveredDestId = null;
    let warpFactor = 0;
    let targetWarpFactor = 0;
    let speedMult = 1.0;
    let pointerNorm = { x: 0, y: 0 };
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

      if (reducedMotion) {
        flightState = "docked";
        warpFactor = 0;
        targetWarpFactor = 0;
        desiredCamPos.set(p.x - 0.65, p.y + 0.15, p.z + targetObj.dest.radius * 3.15);
        desiredTarget.set(p.x + 1.05, p.y - 0.08, p.z);
        if (onPhase) onPhase("docked", targetObj.dest);
        if (onDocked) onDocked(targetObj.dest);
        return;
      }

      // Phase 1: Accelerate through warp corridor toward selected planet
      flightState = "accelerating";
      targetWarpFactor = 1.0;
      desiredCamPos.set(p.x * 0.45, p.y * 0.45, p.z + 10.5);
      desiredTarget.set(p.x, p.y, p.z);
      if (onPhase) onPhase("accelerating", targetObj.dest);

      // Phase 2: Decelerate & approach orbit alongside planet so visor frames planet through windshield
      travelTimerA = global.setTimeout(() => {
        flightState = "docking";
        targetWarpFactor = 0.14;
        desiredCamPos.set(p.x - 0.72, p.y + 0.18, p.z + targetObj.dest.radius * 3.1);
        desiredTarget.set(p.x + 1.1, p.y - 0.06, p.z);
        if (onPhase) onPhase("docking", targetObj.dest);
      }, 780);

      // Phase 3: Clamps locked -> open holographic destination visor
      travelTimerB = global.setTimeout(() => {
        flightState = "docked";
        targetWarpFactor = 0;
        if (onPhase) onPhase("docked", targetObj.dest);
        if (onDocked) onDocked(targetObj.dest);
      }, 1340);
    }

    function returnToCruise() {
      global.clearTimeout(travelTimerA);
      global.clearTimeout(travelTimerB);
      flightState = "cruise";
      activeDestId = null;
      targetWarpFactor = 0;
      desiredCamPos.copy(cruiseCamPos);
      desiredTarget.copy(cruiseTarget);
      onHover(null, null);
    }

    const clock = new THREE.Clock();
    let rafId = 0;
    let lastTel = 0;

    function renderLoop() {
      rafId = global.requestAnimationFrame(renderLoop);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const motion = reducedMotion ? 0.05 : speedMult;

      // Smooth warp throttle & dynamic FOV expansion
      warpFactor += (targetWarpFactor - warpFactor) * Math.min(1, dt * 4.5);
      const targetFov = 48 + warpFactor * 17;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
        camera.updateProjectionMatrix();
      }

      // Move Z-depth stars steadily past cockpit (accelerated massively during warp)
      const zVel = (1.6 + warpFactor * 52) * motion;
      const sArr = starGeo.attributes.position.array;
      for (let i = 0; i < starCount; i += 1) {
        sArr[i * 3 + 2] += zVel * dt;
        if (sArr[i * 3 + 2] > 6) {
          sArr[i * 3 + 2] = -94 - Math.random() * 6;
          sArr[i * 3] = (Math.random() - 0.5) * 70;
          sArr[i * 3 + 1] = (Math.random() - 0.5) * 44;
        }
      }
      starGeo.attributes.position.needsUpdate = true;

      // Update warp streak lines
      streakMat.opacity = Math.max(0, warpFactor * 0.72);
      if (warpFactor > 0.03) {
        const lArr = streakGeo.attributes.position.array;
        const streakLen = 0.8 + warpFactor * 8.5;
        for (let i = 0; i < streakCount; i += 1) {
          const seed = streakSeed[i];
          seed.z += zVel * 1.45 * dt;
          if (seed.z > 8) seed.z = -75;
          lArr[i * 6] = seed.x;
          lArr[i * 6 + 1] = seed.y;
          lArr[i * 6 + 2] = seed.z;
          lArr[i * 6 + 3] = seed.x;
          lArr[i * 6 + 4] = seed.y;
          lArr[i * 6 + 5] = seed.z - streakLen;
        }
        streakGeo.attributes.position.needsUpdate = true;
      }

      galaxyGroup.rotation.y += dt * 0.025 * motion;

      // Animate planets & approach scaling
      celestials.forEach((c, idx) => {
        const g = c.group;
        const isTarget = activeDestId === c.dest.id || hoveredDestId === c.dest.id;
        if (!reducedMotion) {
          g.position.y = c.basePos.y + Math.sin(elapsed * 0.7 + idx * 1.2) * 0.14;
        }
        if (g.userData.spinPart) g.userData.spinPart.rotation.y += dt * 0.28 * motion;
        if (g.userData.orbitPart) {
          g.userData.orbitPart.position.x = Math.cos(elapsed * 0.55) * c.dest.radius * 1.85;
          g.userData.orbitPart.position.z = Math.sin(elapsed * 0.55) * c.dest.radius * 1.85;
        }
        const goalScale = isTarget && (flightState === "docking" || flightState === "docked")
          ? 1.24
          : isTarget
            ? 1.12
            : 1.0;
        g.scale.lerp(new THREE.Vector3(goalScale, goalScale, goalScale), 0.08);
      });

      // Head-look cockpit parallax + micro warp shake
      const lookX = flightState === "cruise" && !reducedMotion ? pointerNorm.x * 1.45 : 0;
      const lookY = flightState === "cruise" && !reducedMotion ? pointerNorm.y * 0.72 : 0;
      const shakeX = !reducedMotion ? (Math.random() - 0.5) * warpFactor * 0.09 : 0;
      const shakeY = !reducedMotion ? (Math.random() - 0.5) * warpFactor * 0.07 : 0;

      const camGoal = desiredCamPos.clone().add(new THREE.Vector3(lookX * 0.25 + shakeX, lookY * 0.18 + shakeY, 0));
      const targGoal = desiredTarget.clone().add(new THREE.Vector3(lookX * 1.2, lookY * 0.8, 0));

      camera.position.lerp(camGoal, reducedMotion ? 0.35 : 0.085);
      liveTarget.lerp(targGoal, reducedMotion ? 0.35 : 0.09);
      camera.lookAt(liveTarget);

      // Raycast planets when cruising
      if (flightState === "cruise") {
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(hitTargets, false);
        const hitDest = hits.length > 0 ? hits[0].object.userData.dest : null;
        if (hitDest) {
          hoveredDestId = hitDest.id;
          const proj = new THREE.Vector3();
          hits[0].object.getWorldPosition(proj);
          proj.project(camera);
          onHover(hitDest, {
            x: ((proj.x + 1) / 2) * global.innerWidth,
            y: ((-proj.y + 1) / 2) * global.innerHeight,
          });
        } else if (hoveredDestId) {
          hoveredDestId = null;
          onHover(null, null);
        }
      }

      // Live Telemetry callback (~10Hz)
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
