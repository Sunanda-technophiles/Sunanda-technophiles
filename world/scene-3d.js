/**
 * Three.js / WebGL Interactive Explorable World for SUNANDA WORLD.
 * Renders the central Astrolabe + 6 distinct interactive 3D destination landmarks
 * with raycast hover/click discovery, smooth camera fly-to, and graceful fallback.
 */
(function (global) {
  "use strict";

  function buildLandmarkMesh(THREE, dest) {
    const group = new THREE.Group();
    group.position.set(dest.pos3d[0], dest.pos3d[1], dest.pos3d[2]);

    const wireMat = new THREE.MeshBasicMaterial({
      color: dest.colorHex,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    });
    const solidMat = new THREE.MeshStandardMaterial({
      color: 0x0b1022,
      emissive: dest.colorHex,
      emissiveIntensity: 0.28,
      metalness: 0.72,
      roughness: 0.25,
      flatShading: true,
    });

    if (dest.geometry === "house") {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 0.86), solidMat);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.62, 4), wireMat);
      roof.position.y = 0.62;
      roof.rotation.y = Math.PI * 0.25;
      group.add(base, roof);
    } else if (dest.geometry === "lab") {
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), solidMat);
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.02, 10, 48), wireMat);
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.02, 10, 48), wireMat);
      r2.rotation.x = Math.PI * 0.5;
      group.add(core, r1, r2);
    } else if (dest.geometry === "city") {
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.15, 0.34), solidMat);
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.82, 0.28), wireMat);
      const t3 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.65, 0.26), solidMat);
      t2.position.set(-0.38, -0.16, 0.14);
      t3.position.set(0.38, -0.25, -0.1);
      group.add(t1, t2, t3);
    } else if (dest.geometry === "music") {
      const prism = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), solidMat);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.025, 12, 48), wireMat);
      halo.rotation.x = Math.PI * 0.38;
      group.add(prism, halo);
    } else if (dest.geometry === "garden") {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), solidMat);
      group.add(core);
      for (let i = 0; i < 5; i += 1) {
        const petal = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 5), wireMat);
        const angle = (i / 5) * Math.PI * 2;
        petal.position.set(Math.cos(angle) * 0.42, 0.05, Math.sin(angle) * 0.42);
        petal.rotation.z = -Math.cos(angle) * 0.65;
        petal.rotation.x = Math.sin(angle) * 0.65;
        group.add(petal);
      }
    } else {
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 0.2), solidMat);
      const pR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 0.2), solidMat);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 12, 36, Math.PI), wireMat);
      pL.position.set(-0.56, -0.1, 0);
      pR.position.set(0.56, -0.1, 0);
      arch.position.set(0, 0.42, 0);
      group.add(pL, pR, arch);
    }

    // Invisible generous collider for crisp hover & mobile touch
    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.18, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.userData.destId = dest.id;
    group.add(hitMesh);

    return {
      dest,
      group,
      hitMesh,
      solidMat,
      wireMat,
      baseY: dest.pos3d[1],
    };
  }

  function create3DScene(canvas, opts) {
    const THREE = global.THREE;
    if (!THREE) return null;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch (_err) {
      return null;
    }

    const reducedMotion = Boolean(opts && opts.reducedMotion);
    const destinations = opts.destinations || [];
    const onHover = opts.onHover || (() => {});
    const onSelect = opts.onSelect || (() => {});

    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setSize(global.innerWidth, global.innerHeight);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x04060d, 0.046);

    const camera = new THREE.PerspectiveCamera(48, global.innerWidth / global.innerHeight, 0.1, 140);
    camera.position.set(0, 0.65, 10.6);

    // Lighting
    scene.add(new THREE.AmbientLight(0x233056, 1.5));
    const goldLight = new THREE.PointLight(0xe2b76e, 3.2, 28);
    goldLight.position.set(4.5, 4.5, 6);
    scene.add(goldLight);

    const tealLight = new THREE.PointLight(0x5ce1e6, 2.8, 28);
    tealLight.position.set(-5.5, -2.5, 5);
    scene.add(tealLight);

    const roseLight = new THREE.PointLight(0xe14b65, 2.0, 24);
    roseLight.position.set(0, -4.5, -3);
    scene.add(roseLight);

    // Central Sanctuary Astrolabe
    const sanctuary = new THREE.Group();
    scene.add(sanctuary);

    const coreMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.08, 1),
      new THREE.MeshStandardMaterial({
        color: 0x0b1022,
        metalness: 0.78,
        roughness: 0.22,
        flatShading: true,
      })
    );
    const cageMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.42, 0),
      new THREE.MeshBasicMaterial({ color: 0xe2b76e, wireframe: true, transparent: true, opacity: 0.32 })
    );
    sanctuary.add(coreMesh, cageMesh);

    const rGold = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.015, 16, 96),
      new THREE.MeshBasicMaterial({ color: 0xe2b76e, transparent: true, opacity: 0.62 })
    );
    rGold.rotation.set(Math.PI * 0.36, 0.22, 0);
    const rTeal = new THREE.Mesh(
      new THREE.TorusGeometry(2.8, 0.013, 16, 96),
      new THREE.MeshBasicMaterial({ color: 0x5ce1e6, transparent: true, opacity: 0.48 })
    );
    rTeal.rotation.set(-Math.PI * 0.28, -0.4, 0);
    sanctuary.add(rGold, rTeal);

    // 6 Interactive Landmarks
    const landmarksGroup = new THREE.Group();
    landmarksGroup.visible = false;
    scene.add(landmarksGroup);

    const landmarks = destinations.map((d) => {
      const lm = buildLandmarkMesh(THREE, d);
      landmarksGroup.add(lm.group);

      // Subtle luminous tether toward center
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(d.pos3d[0], d.pos3d[1], d.pos3d[2]),
      ]);
      const line = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({ color: d.colorHex, transparent: true, opacity: 0.14 })
      );
      landmarksGroup.add(line);
      return lm;
    });

    const hitMeshes = landmarks.map((l) => l.hitMesh);

    // Surreal Horizon Grid
    const grid = new THREE.GridHelper(64, 48, 0x263554, 0x10182b);
    grid.position.y = -3.9;
    grid.material.transparent = true;
    grid.material.opacity = 0.42;
    scene.add(grid);

    // Bioluminescent Starlight Particles
    const starCount = 860;
    const posArr = new Float32Array(starCount * 3);
    const colArr = new Float32Array(starCount * 3);
    const pal = [
      new THREE.Color(0xf4efe6),
      new THREE.Color(0xe2b76e),
      new THREE.Color(0x5ce1e6),
      new THREE.Color(0x9d7bff),
    ];
    for (let i = 0; i < starCount; i += 1) {
      posArr[i * 3] = (Math.random() - 0.5) * 38;
      posArr[i * 3 + 1] = (Math.random() - 0.5) * 22;
      posArr[i * 3 + 2] = (Math.random() - 0.5) * 30 - 2;
      const c = pal[i % pal.length];
      colArr[i * 3] = c.r;
      colArr[i * 3 + 1] = c.g;
      colArr[i * 3 + 2] = c.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.068,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Interactive State & Raycaster
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(-99, -99);
    let viewState = "threshold"; // "threshold" | "overworld" | "location"
    let focusedLandmark = null;
    let hoveredId = null;
    let parallaxX = 0;
    let parallaxY = 0;
    let auraBoost = 1;
    let time = 0;
    let rafId = null;

    const camTargetPos = new THREE.Vector3(0, 0.65, 10.6);
    const lookTarget = new THREE.Vector3(0, 0.25, 0);
    const currentLook = new THREE.Vector3(0, 0.25, 0);

    function projectToScreen(vec3) {
      const v = vec3.clone().project(camera);
      return {
        x: ((v.x + 1) / 2) * global.innerWidth,
        y: ((-v.y + 1) / 2) * global.innerHeight,
      };
    }

    function updateHover() {
      if (viewState !== "overworld") {
        if (hoveredId !== null) {
          hoveredId = null;
          onHover(null, null);
        }
        return;
      }
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      const hitDestId = hits.length ? hits[0].object.userData.destId : null;

      if (hitDestId !== hoveredId) {
        hoveredId = hitDestId;
      }
      if (hoveredId) {
        const lm = landmarks.find((l) => l.dest.id === hoveredId);
        if (lm) {
          const wp = new THREE.Vector3();
          lm.group.getWorldPosition(wp);
          onHover(lm.dest, projectToScreen(wp));
          return;
        }
      }
      onHover(null, null);
    }

    function onPointerMove(e) {
      const nx = (e.clientX / global.innerWidth) * 2 - 1;
      const ny = -(e.clientY / global.innerHeight) * 2 + 1;
      pointerNdc.set(nx, ny);
      parallaxX = nx * 0.65;
      parallaxY = ny * 0.38;
      updateHover();
    }

    function onCanvasClick(e) {
      if (viewState !== "overworld") return;
      // Ignore clicks on UI overlays above the canvas
      if (e.target && e.target.closest && e.target.closest("button, a, input, nav, aside, .location-stage")) {
        return;
      }
      const nx = (e.clientX / global.innerWidth) * 2 - 1;
      const ny = -(e.clientY / global.innerHeight) * 2 + 1;
      pointerNdc.set(nx, ny);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length) {
        const destId = hits[0].object.userData.destId;
        const lm = landmarks.find((l) => l.dest.id === destId);
        if (lm) onSelect(lm.dest);
      }
    }

    function onResize() {
      camera.aspect = global.innerWidth / global.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(global.innerWidth, global.innerHeight);
    }

    global.addEventListener("pointermove", onPointerMove, { passive: true });
    global.addEventListener("click", onCanvasClick);
    global.addEventListener("resize", onResize);

    function renderFrame() {
      if (!reducedMotion) {
        time += 0.008 * auraBoost;
        coreMesh.rotation.y += 0.004 * auraBoost;
        cageMesh.rotation.y -= 0.003 * auraBoost;
        rGold.rotation.z += 0.004 * auraBoost;
        rTeal.rotation.z -= 0.003 * auraBoost;
        stars.rotation.y += 0.00045 * auraBoost;

        landmarks.forEach((lm, idx) => {
          const isHovered = lm.dest.id === hoveredId;
          lm.group.position.y = lm.baseY + Math.sin(time * 1.4 + idx) * 0.14;
          lm.group.rotation.y += (isHovered ? 0.018 : 0.005) * auraBoost;
          const targetScale = isHovered ? 1.24 : 1.0;
          lm.group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);
          lm.solidMat.emissiveIntensity = isHovered ? 0.72 : 0.28;
          lm.wireMat.opacity = isHovered ? 0.95 : 0.55;
        });
      }

      if (viewState === "threshold") {
        camTargetPos.set(parallaxX * 0.6, 0.65 + parallaxY * 0.4, 9.6);
        lookTarget.set(0, 0.25, 0);
      } else if (viewState === "overworld") {
        camTargetPos.set(parallaxX * 0.9, 0.75 + parallaxY * 0.5, 13.8);
        lookTarget.set(0, 0.1, 0);
      } else if (viewState === "location" && focusedLandmark) {
        const p = focusedLandmark.group.position;
        camTargetPos.set(p.x * 0.72, p.y + 0.4, p.z + 3.8);
        lookTarget.set(p.x, p.y, p.z);
      }

      camera.position.lerp(camTargetPos, reducedMotion ? 1 : 0.06);
      currentLook.lerp(lookTarget, reducedMotion ? 1 : 0.06);
      camera.lookAt(currentLook);

      if (hoveredId && viewState === "overworld") {
        const lm = landmarks.find((l) => l.dest.id === hoveredId);
        if (lm) {
          const wp = new THREE.Vector3();
          lm.group.getWorldPosition(wp);
          onHover(lm.dest, projectToScreen(wp));
        }
      }

      renderer.render(scene, camera);

      if (!reducedMotion) {
        rafId = global.requestAnimationFrame(renderFrame);
      }
    }

    renderFrame();

    return {
      modeLabel: "3D WEBGL",
      setOverworld() {
        viewState = "overworld";
        focusedLandmark = null;
        landmarksGroup.visible = true;
        if (reducedMotion) renderFrame();
      },
      setThreshold() {
        viewState = "threshold";
        focusedLandmark = null;
        landmarksGroup.visible = false;
        hoveredId = null;
        onHover(null, null);
        if (reducedMotion) renderFrame();
      },
      focusDestination(destId) {
        viewState = "location";
        focusedLandmark = landmarks.find((l) => l.dest.id === destId) || null;
        landmarksGroup.visible = true;
        hoveredId = null;
        onHover(null, null);
        if (reducedMotion) renderFrame();
      },
      setAuraBoost(val) {
        auraBoost = Math.max(0.4, Math.min(2.5, Number(val) || 1));
        starMat.opacity = Math.min(1, 0.55 + auraBoost * 0.18);
      },
      destroy() {
        if (rafId) global.cancelAnimationFrame(rafId);
        global.removeEventListener("pointermove", onPointerMove);
        global.removeEventListener("click", onCanvasClick);
        global.removeEventListener("resize", onResize);
        renderer.dispose();
      },
    };
  }

  global.SUNANDA_WORLD_3D = { create: create3DScene };
})(window);
