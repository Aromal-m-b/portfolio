import { useEffect, useRef } from "react";

/** A small procedural, pointer-responsive model for the hero panel. */
export default function NeuralCore() {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let disposed = false;
    let frame = 0;
    let observer;
    let resizeObserver;
    let renderer;
    let scene;
    let camera;
    let system;
    let core;
    let rings = [];
    let lastFrame = 0;
    let active = false;
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    async function mountModel() {
      try {
        const THREE = await import("three");
        if (disposed || !host.isConnected) return;

        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
        camera.position.set(0, 0, 8.2);

        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "low-power",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.setAttribute("aria-hidden", "true");
        renderer.domElement.className = "neural-canvas";
        host.prepend(renderer.domElement);

        scene.add(new THREE.AmbientLight(0xffd79a, 1.5));
        const keyLight = new THREE.PointLight(0xffa719, 16, 16);
        keyLight.position.set(3.6, 2.7, 4.5);
        scene.add(keyLight);
        const rimLight = new THREE.PointLight(0xff7433, 8, 14);
        rimLight.position.set(-4, -2, 1);
        scene.add(rimLight);

        system = new THREE.Group();
        scene.add(system);

        const coreMaterial = new THREE.MeshPhysicalMaterial({
          color: 0xffb32b,
          emissive: 0x8a3908,
          emissiveIntensity: 0.52,
          metalness: 0.76,
          roughness: 0.24,
          clearcoat: 0.8,
          clearcoatRoughness: 0.18,
        });
        core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.93, 2), coreMaterial);
        system.add(core);

        const inner = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.52, 1),
          new THREE.MeshBasicMaterial({ color: 0xffde94, wireframe: true, transparent: true, opacity: 0.68 }),
        );
        inner.rotation.set(0.35, 0.2, 0.1);
        system.add(inner);

        const ringMaterial = new THREE.MeshBasicMaterial({
          color: 0xffa719,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
        });
        [
          [1.7, 0.12, 0.46],
          [2.08, 1.08, -0.25],
          [1.42, -0.82, 0.94],
        ].forEach(([radius, x, y], index) => {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(radius, index === 1 ? 0.009 : 0.013, 6, 120),
            ringMaterial.clone(),
          );
          ring.rotation.set(x, y, index * 0.3);
          system.add(ring);
          rings.push(ring);
        });
        ringMaterial.dispose();

        const nodeCount = 18;
        const nodeGeometry = new THREE.SphereGeometry(0.045, 10, 10);
        const nodeMaterial = new THREE.MeshBasicMaterial({ color: 0xffc65d });
        const nodes = new THREE.InstancedMesh(nodeGeometry, nodeMaterial, nodeCount);
        const matrix = new THREE.Object3D();
        const positions = [];
        for (let i = 0; i < nodeCount; i += 1) {
          const angle = (i / nodeCount) * Math.PI * 2;
          const radius = 1.58 + (i % 3) * 0.16;
          const z = Math.sin(angle * 2.5) * 0.54;
          const position = new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.68, z);
          positions.push(position);
          matrix.position.copy(position);
          matrix.scale.setScalar(i % 4 === 0 ? 1.45 : 1);
          matrix.updateMatrix();
          nodes.setMatrixAt(i, matrix.matrix);
        }
        nodes.instanceMatrix.needsUpdate = true;
        system.add(nodes);

        const edgePositions = [];
        positions.forEach((position, index) => {
          const next = positions[(index + 1) % positions.length];
          const skip = positions[(index + 5) % positions.length];
          edgePositions.push(...position.toArray(), ...next.toArray());
          if (index % 2 === 0) edgePositions.push(...position.toArray(), ...skip.toArray());
        });
        const edgeGeometry = new THREE.BufferGeometry();
        edgeGeometry.setAttribute("position", new THREE.Float32BufferAttribute(edgePositions, 3));
        const edges = new THREE.LineSegments(
          edgeGeometry,
          new THREE.LineBasicMaterial({ color: 0xffa719, transparent: true, opacity: 0.3 }),
        );
        system.add(edges);

        const resize = () => {
          if (!renderer || !host.clientWidth || !host.clientHeight) return;
          camera.aspect = host.clientWidth / host.clientHeight;
          camera.position.z = host.clientWidth < 430 ? 8.8 : 8.2;
          camera.updateProjectionMatrix();
          renderer.setSize(host.clientWidth, host.clientHeight, false);
        };
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(host);
        resize();

        const onPointerMove = (event) => {
          const bounds = host.getBoundingClientRect();
          pointer.targetY = ((event.clientX - bounds.left) / bounds.width - 0.5) * 0.55;
          pointer.targetX = ((event.clientY - bounds.top) / bounds.height - 0.5) * 0.4;
        };
        const onPointerLeave = () => {
          pointer.targetX = 0;
          pointer.targetY = 0;
        };
        host.addEventListener("pointermove", onPointerMove, { passive: true });
        host.addEventListener("pointerleave", onPointerLeave, { passive: true });

        const render = (time) => {
          frame = 0;
          if (disposed || !active) return;
          if (!reducedMotion.matches && time - lastFrame < 33) {
            frame = requestAnimationFrame(render);
            return;
          }
          lastFrame = time;
          pointer.x += (pointer.targetX - pointer.x) * 0.045;
          pointer.y += (pointer.targetY - pointer.y) * 0.045;
          system.rotation.x = pointer.x + (reducedMotion.matches ? 0 : time * 0.00008);
          system.rotation.y = pointer.y + (reducedMotion.matches ? 0 : time * 0.00012);
          core.rotation.x = -pointer.x * 0.5;
          core.rotation.y = reducedMotion.matches ? 0 : time * 0.0001;
          rings.forEach((ring, index) => {
            ring.rotation.z += reducedMotion.matches ? 0 : (index % 2 ? -1 : 1) * 0.0007;
          });
          renderer.render(scene, camera);
          if (!reducedMotion.matches) frame = requestAnimationFrame(render);
        };
        const renderOnce = () => {
          if (active) render(performance.now());
        };
        observer = new IntersectionObserver(([entry]) => {
          active = entry.isIntersecting;
          if (!active && frame) {
            cancelAnimationFrame(frame);
            frame = 0;
          }
          if (active && !frame) renderOnce();
        }, { threshold: 0.05 });
        observer.observe(host);

        const onMotionChange = () => {
          if (!active || frame) return;
          renderOnce();
        };
        reducedMotion.addEventListener("change", onMotionChange);
        host._neuralCleanup = () => {
          reducedMotion.removeEventListener("change", onMotionChange);
          host.removeEventListener("pointermove", onPointerMove);
          host.removeEventListener("pointerleave", onPointerLeave);
        };
      } catch (error) {
        // The HTML monogram remains visible when WebGL is unavailable.
        console.warn("Three.js hero visual could not start:", error);
      }
    }

    mountModel();
    return () => {
      disposed = true;
      active = false;
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      resizeObserver?.disconnect();
      host._neuralCleanup?.();
      if (scene) {
        scene.traverse((object) => {
          object.geometry?.dispose();
          if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
          else object.material?.dispose();
        });
      }
      renderer?.dispose();
      renderer?.domElement.remove();
    };
  }, []);

  return (
    <div className="neural-core" ref={hostRef} aria-hidden="true">
      <span className="neural-monogram"><span>{"{"}</span> am <span>{"}"}</span></span>
      <span className="neural-caption">INTELLIGENT SYSTEMS / 3D MODEL</span>
    </div>
  );
}
