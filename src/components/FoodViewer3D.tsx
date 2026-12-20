import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Layers,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
  ArrowDownToLine,
  Box,
  X,
} from 'lucide-react';
import type { MenuItem } from '../types';
import { buildDishScene } from '../three3d/dishes';
import { DishPhysicsWorld } from '../three3d/physicsWorld';
import { createWalnutTableTextures } from '../three3d/textures';
import { playPhysicsTap, unlockAudio } from '../utils/audio';

interface FoodViewer3DProps {
  dish: MenuItem;
  activeCustomizationIds?: string[];
  className?: string;
}

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

export function FoodViewer3D({
  dish,
  activeCustomizationIds = [],
  className = '',
}: FoodViewer3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const physicsRef = useRef<DishPhysicsWorld | null>(null);
  const turntableRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const dishRootRef = useRef<THREE.Group | null>(null);
  const defaultCamPosRef = useRef(new THREE.Vector3(0, 2.4, 4.6));
  const defaultTargetRef = useRef(new THREE.Vector3(0, 0.7, 0));

  const autoRotateRef = useRef(true);
  const foleyEnabledRef = useRef(false);
  const spinVelRef = useRef(0);
  const zoomFactorRef = useRef(1);
  const targetZoomRef = useRef(1);
  const tiltRef = useRef(0);
  const targetTiltRef = useRef(0);

  const [webglSupported, setWebglSupported] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [foleyEnabled, setFoleyEnabled] = useState(false);
  const [garnishCount, setGarnishCount] = useState(0);
  const [arModalOpen, setArModalOpen] = useState(false);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    foleyEnabledRef.current = foleyEnabled;
  }, [foleyEnabled]);

  // Live 3D topping toggle visual feedback when customizations change
  useEffect(() => {
    const root = dishRootRef.current;
    if (!root) return;
    const hasExtraCheese =
      activeCustomizationIds.includes('b-cheese') || activeCustomizationIds.includes('p-burrata');
    const noOnion =
      activeCustomizationIds.includes('b-no-onion') || activeCustomizationIds.includes('pt-no-onion');
    const hasSpicy =
      activeCustomizationIds.includes('b-spicy') || activeCustomizationIds.includes('f-peri');

    // Scale extra cheese / spicy tint cleanly without rebuilding scene
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshPhysicalMaterial) {
        if (obj.material.color.getHex() === 0xf5a623 || obj.material.color.getHex() === 0xfbbf24) {
          obj.scale.set(hasExtraCheese ? 1.12 : 1, hasExtraCheese ? 1.65 : 1, hasExtraCheese ? 1.12 : 1);
          obj.material.color.setHex(hasExtraCheese ? 0xfbbf24 : 0xf5a623);
        }
        if (obj.material.color.getHex() === 0x9b2c68) {
          obj.visible = !noOnion;
        }
      }
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        if (obj.material.color.getHex() === 0xd8b4fe) {
          obj.visible = !noOnion;
        }
        if (obj.material.color.getHex() === 0xe5a93c || obj.material.color.getHex() === 0xeab308) {
          if (hasSpicy) obj.material.emissive.setHex(0x450a0a);
          else obj.material.emissive.setHex(0x000000);
        }
      }
    });
  }, [activeCustomizationIds]);

  useEffect(() => {
    if (!detectWebGL()) {
      setWebglSupported(false);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 260);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglSupported(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f1218');
    scene.fog = new THREE.Fog('#0f1218', 8.5, 18);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    cameraRef.current = camera;

    const hemi = new THREE.HemisphereLight(0xfff1dd, 0x1e293b, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe6c4, 2.2);
    keyLight.position.set(4.2, 6.8, 3.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const d = 3.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.85);
    rimLight.position.set(-4.5, 3.2, -3.5);
    scene.add(rimLight);

    const walnut = createWalnutTableTextures();
    const tableMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 0.2, 48),
      new THREE.MeshStandardMaterial({
        map: walnut.map,
        bumpMap: walnut.bumpMap,
        bumpScale: 0.03,
        roughness: 0.68,
        metalness: 0.06,
      })
    );
    tableMesh.position.y = -0.1;
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    const turntable = new THREE.Group();
    turntableRef.current = turntable;
    scene.add(turntable);

    const physics = new DishPhysicsWorld((velocity) => {
      if (foleyEnabledRef.current) {
        playPhysicsTap(velocity);
      }
    });
    physicsRef.current = physics;

    const dishBuilt = buildDishScene(dish.preset, physics);
    dishRootRef.current = dishBuilt.root;
    turntable.add(dishBuilt.root);
    turntable.add(physics.garnishGroup);

    defaultCamPosRef.current.copy(dishBuilt.cameraPos);
    defaultTargetRef.current.copy(dishBuilt.cameraTarget);
    camera.position.copy(dishBuilt.cameraPos);
    camera.lookAt(dishBuilt.cameraTarget);

    let dragging = false;
    let movedDist = 0;
    let lastX = 0;
    let lastY = 0;
    let lastPinchDist = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      movedDist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      movedDist += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;

      turntable.rotation.y += dx * 0.011;
      spinVelRef.current = dx * 0.018;
      targetTiltRef.current = Math.max(-0.35, Math.min(0.45, targetTiltRef.current + dy * 0.004));
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (movedDist < 7) {
        const rect = renderer.domElement.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        physics.applyPokeImpulse(nx, ny);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetZoomRef.current = Math.max(
        0.68,
        Math.min(1.45, targetZoomRef.current + e.deltaY * 0.0008)
      );
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (lastPinchDist > 0) {
          const delta = (lastPinchDist - dist) * 0.003;
          targetZoomRef.current = Math.max(0.68, Math.min(1.45, targetZoomRef.current + delta));
        }
        lastPinchDist = dist;
      }
    };

    const onTouchEnd = () => {
      lastPinchDist = 0;
    };

    const dom = renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('touchmove', onTouchMove, { passive: true });
    dom.addEventListener('touchend', onTouchEnd);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let paused = document.hidden;

    const onVisibility = () => {
      paused = document.hidden;
      lastTime = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (paused) return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      physics.step(dt);
      dishBuilt.particles?.update(dt, elapsed);

      if (!dragging) {
        turntable.rotation.y += spinVelRef.current * dt * 10;
        spinVelRef.current *= Math.pow(0.08, dt);
        if (autoRotateRef.current && Math.abs(spinVelRef.current) < 0.008) {
          turntable.rotation.y += dt * 0.28;
        }
        targetTiltRef.current *= Math.pow(0.35, dt);
      }

      zoomFactorRef.current += (targetZoomRef.current - zoomFactorRef.current) * Math.min(1, dt * 8);
      tiltRef.current += (targetTiltRef.current - tiltRef.current) * Math.min(1, dt * 8);

      const basePos = defaultCamPosRef.current;
      const baseTarget = defaultTargetRef.current;
      camera.position.set(
        basePos.x * zoomFactorRef.current,
        Math.max(0.85, (basePos.y + tiltRef.current * 2.2) * zoomFactorRef.current),
        basePos.z * zoomFactorRef.current
      );
      camera.lookAt(baseTarget);

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);

      dishBuilt.particles?.dispose();
      physics.dispose();
      dishRootRef.current = null;
      walnut.map.dispose();
      walnut.bumpMap?.dispose();
      envTarget.dispose();
      pmrem.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            m.dispose();
          }
        }
      });

      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, [dish.id, dish.preset]);

  const handleReplayDrop = () => {
    setExploded(false);
    physicsRef.current?.replayDrop();
  };

  const handleToggleLayers = () => {
    const next = !exploded;
    setExploded(next);
    physicsRef.current?.setExploded(next);
  };

  const handleSpawnGarnish = () => {
    physicsRef.current?.spawnGarnish(dish.preset, 4);
    setGarnishCount((c) => Math.min(25, c + 4));
  };

  const handleResetView = () => {
    if (turntableRef.current) {
      turntableRef.current.rotation.y = 0;
    }
    spinVelRef.current = 0;
    targetZoomRef.current = 1;
    targetTiltRef.current = 0;
    setExploded(false);
    physicsRef.current?.setExploded(false);
  };

  const handleToggleFoley = () => {
    if (!foleyEnabled) {
      unlockAudio();
    }
    setFoleyEnabled((v) => !v);
  };

  if (!webglSupported || contextLost) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center rounded-2xl border border-slate-800 overflow-hidden ${className}`}
        style={{
          background: `linear-gradient(135deg, ${dish.gradientFrom}, ${dish.gradientTo})`,
        }}
      >
        <div className="text-7xl mb-3 animate-float-slow select-none">{dish.emoji}</div>
        <p className="text-sm font-semibold text-white">{dish.name}</p>
        <p className="mt-1 px-4 text-center text-xs text-slate-300">
          {contextLost
            ? '3D view temporarily paused — tap to continue ordering.'
            : '2D preview mode active (WebGL unavailable on this device).'}
        </p>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden rounded-2xl bg-[#0f1218] ${className}`}>
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top subtle hint & utility buttons */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
        <span className="rounded-full bg-black/55 backdrop-blur-md border border-white/10 px-3 py-1 text-[11px] font-medium text-amber-200">
          Drag to spin · Tap food to wobble
        </span>
        <div className="pointer-events-auto flex items-center gap-1.5 mr-9">
          <button
            type="button"
            onClick={() => setArModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-md border border-sky-400/40 px-2.5 py-1 text-[10px] font-bold text-sky-300 hover:bg-sky-500 hover:text-slate-950 transition-colors cursor-pointer"
            title="AR See on Your Table"
          >
            <Box className="h-3 w-3" />
            AR
          </button>
          <button
            type="button"
            onClick={handleToggleFoley}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/55 backdrop-blur-md border border-white/10 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
            title={foleyEnabled ? 'Mute 3D Foley Audio' : 'Enable 3D Foley Audio'}
            aria-label={foleyEnabled ? 'Mute 3D Foley Audio' : 'Enable 3D Foley Audio'}
          >
            {foleyEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Exploded Layer Names Pill Strip */}
      {exploded && dish.layerNames.length > 0 && (
        <div className="pointer-events-none absolute left-3 top-12 max-w-[200px] space-y-1">
          {dish.layerNames.slice(0, 6).map((label) => (
            <div
              key={label}
              className="rounded-md bg-black/65 backdrop-blur-md border border-amber-500/30 px-2 py-0.5 text-[10px] font-medium text-amber-100"
            >
              {label}
            </div>
          ))}
        </div>
      )}

      {/* Compact Physics Control Overlay Pills */}
      <div className="absolute bottom-3 left-2 right-2 flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={handleReplayDrop}
          className="inline-flex items-center gap-1 rounded-full bg-black/65 hover:bg-amber-500 hover:text-slate-950 backdrop-blur-md border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
        >
          <ArrowDownToLine className="h-3.5 w-3.5" />
          Drop
        </button>
        <button
          type="button"
          onClick={handleToggleLayers}
          className={`inline-flex items-center gap-1 rounded-full backdrop-blur-md border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
            exploded
              ? 'bg-amber-500 text-slate-950 border-amber-400'
              : 'bg-black/65 text-white border-white/15 hover:bg-white/15'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          {exploded ? 'Stack' : 'Layers'}
        </button>
        <button
          type="button"
          onClick={handleSpawnGarnish}
          className="inline-flex items-center gap-1 rounded-full bg-black/65 hover:bg-emerald-500 hover:text-slate-950 backdrop-blur-md border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Garnish{garnishCount > 0 ? ` (${garnishCount})` : ''}
        </button>
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full bg-black/65 hover:bg-white/15 backdrop-blur-md border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
          title="Toggle Auto-Rotate"
        >
          {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={handleResetView}
          className="inline-flex items-center gap-1 rounded-full bg-black/65 hover:bg-white/15 backdrop-blur-md border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
          title="Reset View"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* AR "See on Your Table" Slot Overlay */}
      {arModalOpen && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="max-w-xs w-full rounded-2xl border border-sky-500/40 bg-[#141922] p-4 text-center space-y-2.5">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setArModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Box className="mx-auto h-9 w-9 text-sky-400" />
            <h4 className="text-sm font-bold text-white">AR Table Projection</h4>
            {dish.modelUrl ? (
              <>
                <p className="text-xs text-slate-300">
                  Custom 3D scan connected! Launch in your phone AR viewer:
                </p>
                <a
                  href={`intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(dish.modelUrl)}&mode=ar_preferred#Intent;scheme=https;package=com.google.android.googlequicksearchbox;end;`}
                  className="block rounded-xl bg-sky-500 py-2 text-xs font-bold text-slate-950"
                >
                  Open in AR Camera ↗
                </a>
              </>
            ) : (
              <p className="text-xs text-slate-400 leading-relaxed">
                This dish currently uses our procedural Three.js physics model. Paste a real{' '}
                <code className="text-amber-300">.glb</code> photogrammetry URL inside{' '}
                <strong className="text-white">Admin → Menu</strong> to activate native Android
                Scene Viewer AR projection.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
