import * as THREE from 'three';
import type { DishBuildResult } from './index';
import type { DishPhysicsWorld } from '../physicsWorld';
import { createMarinaraTexture, createPizzaCrustTextures, createWoodPeelTexture } from '../textures';
import { createContactShadowPlane } from './plate';

export function buildPizzaDish(physics: DishPhysicsWorld): DishBuildResult {
  const root = new THREE.Group();
  root.add(createContactShadowPlane(2.15));

  const woodTex = createWoodPeelTexture();
  const crustTex = createPizzaCrustTextures();
  const sauceTex = createMarinaraTexture();

  // 1. Seasoned wooden peel board with handle
  const peelGroup = new THREE.Group();
  const boardMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.74,
  });
  const board = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.78, 0.1, 48), boardMat);
  board.position.y = 0.05;
  board.castShadow = true;
  board.receiveShadow = true;
  peelGroup.add(board);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 1.0), boardMat);
  handle.position.set(0, 0.048, 2.05);
  handle.castShadow = true;
  handle.receiveShadow = true;
  peelGroup.add(handle);
  root.add(peelGroup);
  physics.buildRimColliders(1.56, 0.18, 0.1, 16);

  // 2. Blistered hand-tossed crust torus + base
  const crustGroup = new THREE.Group();
  const crustMat = new THREE.MeshStandardMaterial({
    map: crustTex.map,
    bumpMap: crustTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.78,
  });

  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.5, 0.09, 48), crustMat);
  baseDisc.castShadow = true;
  baseDisc.receiveShadow = true;
  crustGroup.add(baseDisc);

  const torusGeo = new THREE.TorusGeometry(1.44, 0.16, 18, 64);
  const tPos = torusGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const y = tPos.getY(i);
    const z = tPos.getZ(i);
    const ang = Math.atan2(y, x);
    const wobble = Math.sin(ang * 9) * 0.032 + Math.cos(ang * 15 + z * 8) * 0.02;
    tPos.setX(i, x + Math.cos(ang) * wobble);
    tPos.setY(i, y + Math.sin(ang) * wobble);
    tPos.setZ(i, z * 0.72 + Math.sin(ang * 13) * 0.015);
  }
  torusGeo.computeVertexNormals();
  const rim = new THREE.Mesh(torusGeo, crustMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.05;
  rim.castShadow = true;
  rim.receiveShadow = true;
  crustGroup.add(rim);

  root.add(crustGroup);
  physics.registerLayer({
    name: 'Blistered Sourdough Crust',
    mesh: crustGroup,
    restY: 0.145,
    radius: 1.5,
    halfHeight: 0.08,
    dropHeight: 0.5,
    explodeOffset: 0.25,
  });

  // 3. Glossy crimson marinara sauce disc
  const sauceGroup = new THREE.Group();
  const sauce = new THREE.Mesh(
    new THREE.CylinderGeometry(1.34, 1.34, 0.04, 40),
    new THREE.MeshPhysicalMaterial({
      map: sauceTex,
      roughness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    })
  );
  sauce.receiveShadow = true;
  sauceGroup.add(sauce);
  root.add(sauceGroup);
  physics.registerLayer({
    name: 'San Marzano Sauce',
    mesh: sauceGroup,
    restY: 0.21,
    radius: 1.32,
    halfHeight: 0.02,
    dropHeight: 1.0,
    explodeOffset: 0.72,
  });

  // 4. Organic mozzarella pools
  const cheeseGroup = new THREE.Group();
  const mozzMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbf4df,
    roughness: 0.22,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });
  const poolCoords: [number, number, number][] = [
    [0, 0, 0.36],
    [0.68, 0.24, 0.31],
    [-0.64, 0.32, 0.34],
    [0.32, -0.68, 0.32],
    [-0.45, -0.58, 0.29],
    [-0.9, -0.1, 0.25],
    [0.92, -0.32, 0.25],
    [0.14, 0.84, 0.29],
  ];
  for (const [px, pz, rad] of poolCoords) {
    const geo = new THREE.SphereGeometry(rad, 20, 12);
    geo.scale(1 + Math.sin(px * 4) * 0.18, 0.18, 1 + Math.cos(pz * 3) * 0.16);
    const pool = new THREE.Mesh(geo, mozzMat);
    pool.position.set(px, 0, pz);
    pool.castShadow = true;
    pool.receiveShadow = true;
    cheeseGroup.add(pool);
  }
  root.add(cheeseGroup);
  physics.registerLayer({
    name: 'Mozzarella Pools',
    mesh: cheeseGroup,
    restY: 0.255,
    radius: 1.2,
    halfHeight: 0.04,
    dropHeight: 1.45,
    explodeOffset: 1.18,
  });

  // 5. Fresh curled basil leaves & olive rings
  const garnishLayer = new THREE.Group();
  const basilMat = new THREE.MeshStandardMaterial({
    color: 0x257a2e,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const basilCoords: [number, number, number][] = [
    [0.24, 0.22, 0.4],
    [-0.36, 0.34, 1.5],
    [0.52, -0.35, -0.8],
    [-0.18, -0.66, 2.1],
    [-0.68, -0.14, 0.9],
    [0.08, 0.72, -1.2],
  ];
  for (const [bx, bz, rot] of basilCoords) {
    const leafGeo = new THREE.PlaneGeometry(0.32, 0.18, 6, 4);
    const lp = leafGeo.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const lx = lp.getX(i);
      const ly = lp.getY(i);
      lp.setZ(i, Math.sin(lx * 10) * 0.03 + Math.abs(ly) * 0.25);
    }
    leafGeo.computeVertexNormals();
    const leaf = new THREE.Mesh(leafGeo, basilMat);
    leaf.rotation.set(-Math.PI / 2 + 0.18, 0, rot);
    leaf.position.set(bx, 0.03, bz);
    leaf.castShadow = true;
    garnishLayer.add(leaf);
  }

  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.35 });
  const oliveCoords: [number, number][] = [
    [-0.1, 0.05],
    [0.72, 0.18],
    [-0.55, 0.56],
    [0.44, -0.78],
    [-0.86, 0.12],
    [0.84, -0.25],
    [0.28, 0.88],
  ];
  for (const [ox, oz] of oliveCoords) {
    const olive = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.028, 10, 18), oliveMat);
    olive.rotation.x = Math.PI / 2;
    olive.position.set(ox, 0.02, oz);
    olive.castShadow = true;
    garnishLayer.add(olive);
  }

  root.add(garnishLayer);
  physics.registerLayer({
    name: 'Fresh Basil & Olives',
    mesh: garnishLayer,
    restY: 0.305,
    radius: 1.15,
    halfHeight: 0.04,
    dropHeight: 2.0,
    explodeOffset: 1.72,
  });

  return {
    root,
    cameraPos: new THREE.Vector3(0, 3.05, 4.15),
    cameraTarget: new THREE.Vector3(0, 0.22, 0.1),
  };
}
