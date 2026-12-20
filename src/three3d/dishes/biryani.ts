import * as THREE from 'three';
import type { DishBuildResult } from './index';
import type { DishPhysicsWorld } from '../physicsWorld';
import { createSteamParticles } from '../particles';
import { createPaneerCharTexture, createSaffronRiceTextures, createTerracottaTexture } from '../textures';
import { createContactShadowPlane, createSauceKatori } from './plate';

export function buildBiryaniDish(physics: DishPhysicsWorld): DishBuildResult {
  const root = new THREE.Group();
  root.add(createContactShadowPlane(1.9));

  const clayTex = createTerracottaTexture();
  const riceTex = createSaffronRiceTextures();
  const paneerTex = createPaneerCharTexture();

  // 1. Terracotta Dum Handi (LatheGeometry with rounded rim + handles)
  const handiGroup = new THREE.Group();
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.75, 0),
    new THREE.Vector2(1.12, 0.35),
    new THREE.Vector2(1.24, 0.68),
    new THREE.Vector2(1.04, 1.02),
    new THREE.Vector2(0.96, 1.14),
    new THREE.Vector2(1.08, 1.24),
    new THREE.Vector2(0.95, 1.26),
    new THREE.Vector2(0.86, 1.02),
    new THREE.Vector2(0, 0.96),
  ];
  const clayMat = new THREE.MeshStandardMaterial({
    map: clayTex.map,
    bumpMap: clayTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.66,
  });
  const handi = new THREE.Mesh(new THREE.LatheGeometry(pts, 44), clayMat);
  handi.castShadow = true;
  handi.receiveShadow = true;
  handiGroup.add(handi);

  // Side handles
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 10, 20, Math.PI), clayMat);
    handle.position.set(side * 1.16, 0.84, 0);
    handle.rotation.z = side * (-Math.PI / 2);
    handle.castShadow = true;
    handiGroup.add(handle);
  }
  handiGroup.position.x = -0.22;
  root.add(handiGroup);
  physics.buildRimColliders(1.05, 0.28, 0.98, 14);

  // 2. Cool Raita Katori beside the handi
  const raita = createSauceKatori(0xf4f0e8, 0.44, 0.32, 0xd6cfc2);
  raita.position.set(1.28, 0, 0.56);
  // Cumin flecks inside raita
  const speckGeo = new THREE.SphereGeometry(0.018, 6, 6);
  const speckMat = new THREE.MeshStandardMaterial({ color: 0x573b26, roughness: 0.8 });
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Mesh(speckGeo, speckMat);
    const a = i * 2.3;
    const d = 0.06 + (i % 4) * 0.065;
    sp.position.set(Math.cos(a) * d, 0.31, Math.sin(a) * d);
    raita.add(sp);
  }
  root.add(raita);

  // 3. Domed bed of layered saffron-and-white basmati rice
  const riceGroup = new THREE.Group();
  const riceGeo = new THREE.SphereGeometry(0.95, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.5);
  riceGeo.scale(1, 0.56, 1);
  const rice = new THREE.Mesh(
    riceGeo,
    new THREE.MeshStandardMaterial({
      map: riceTex.map,
      bumpMap: riceTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.72,
    })
  );
  rice.castShadow = true;
  rice.receiveShadow = true;
  riceGroup.add(rice);

  // Instanced floating rice grain accents across the peak
  const grainCount = 95;
  const grainGeo = new THREE.CapsuleGeometry(0.018, 0.075, 4, 6);
  const grainColors = [0xfff8e7, 0xf59e0b, 0xfde68a, 0xd97706];
  const grainMat = new THREE.MeshStandardMaterial({ roughness: 0.65 });
  const grains = new THREE.InstancedMesh(grainGeo, grainMat, grainCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < grainCount; i++) {
    const phi = Math.acos(1 - (i + 0.5) / grainCount * 0.68);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const x = Math.sin(phi) * Math.cos(theta) * 0.92;
    const y = Math.cos(phi) * 0.95 * 0.56;
    const z = Math.sin(phi) * Math.sin(theta) * 0.92;
    dummy.position.set(x, y + 0.01, z);
    dummy.rotation.set(Math.random() * 1.2, Math.random() * 3.1, Math.random() * 1.2);
    dummy.updateMatrix();
    grains.setMatrixAt(i, dummy.matrix);
    color.setHex(grainColors[i % grainColors.length]);
    grains.setColorAt(i, color);
  }
  grains.instanceMatrix.needsUpdate = true;
  if (grains.instanceColor) grains.instanceColor.needsUpdate = true;
  riceGroup.add(grains);

  root.add(riceGroup);
  physics.registerLayer({
    name: 'Saffron Basmati Crown',
    mesh: riceGroup,
    restX: -0.22,
    restY: 1.06,
    radius: 0.88,
    halfHeight: 0.18,
    dropHeight: 0.8,
    explodeOffset: 0.45,
  });

  // 4. Charred paneer chunks + caramelized fried onions + mint sprig
  const garnishGroup = new THREE.Group();
  const pMat = new THREE.MeshStandardMaterial({
    map: paneerTex.map,
    bumpMap: paneerTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.62,
  });
  const chunkOffsets: [number, number, number][] = [
    [-0.28, 0.25, 0.12],
    [0.24, 0.24, -0.16],
    [0.08, 0.34, 0.22],
    [-0.12, 0.22, -0.32],
  ];
  for (const [cx, cy, cz] of chunkOffsets) {
    const chunk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.19, 0.22), pMat);
    chunk.position.set(cx, cy, cz);
    chunk.rotation.set(cx * 2, cz * 3, 0.2);
    chunk.castShadow = true;
    garnishGroup.add(chunk);
  }

  // Golden fried onion rings (birista)
  const onionMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.55 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const r = 0.22 + (i % 2) * 0.22;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 14, Math.PI * 1.4), onionMat);
    ring.position.set(Math.cos(a) * r, 0.42 + (i % 3) * 0.04, Math.sin(a) * r);
    ring.rotation.set(Math.PI / 2 + 0.4, a, 0.2);
    garnishGroup.add(ring);
  }

  // Fresh mint sprig at peak
  const mintMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.48, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mintMat);
    leaf.scale.set(1.4, 0.2, 0.7);
    const a = (i / 4) * Math.PI * 2 + 0.4;
    leaf.position.set(Math.cos(a) * 0.12, 0.55, Math.sin(a) * 0.12);
    leaf.rotation.set(0.3, a, -0.35);
    garnishGroup.add(leaf);
  }

  root.add(garnishGroup);
  physics.registerLayer({
    name: 'Mint Sprig & Birista',
    mesh: garnishGroup,
    restX: -0.22,
    restY: 1.12,
    radius: 0.65,
    halfHeight: 0.15,
    dropHeight: 1.45,
    explodeOffset: 1.15,
  });

  const particles = createSteamParticles(1.62, 0.48, 16, 0xfff3de);
  particles.group.position.x = -0.22;
  root.add(particles.group);

  return {
    root,
    particles,
    cameraPos: new THREE.Vector3(0.45, 2.55, 4.6),
    cameraTarget: new THREE.Vector3(0.08, 0.92, 0),
  };
}
