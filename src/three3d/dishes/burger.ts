import * as THREE from 'three';
import type { DishBuildResult } from './index';
import type { DishPhysicsWorld } from '../physicsWorld';
import { createBriocheBunTextures, createPattyTextures } from '../textures';
import { createContactShadowPlane, createStonewarePlate } from './plate';

export function buildBurgerDish(physics: DishPhysicsWorld): DishBuildResult {
  const root = new THREE.Group();
  root.add(createContactShadowPlane(1.95));

  const plate = createStonewarePlate({ radius: 1.72, rimHeight: 0.22, color: 0xe6dfd3, rimColor: 0x9c8b76 });
  root.add(plate);
  physics.buildRimColliders(1.56, 0.24, 0.1, 16);

  const bunTex = createBriocheBunTextures();
  const pattyTex = createPattyTextures();

  const bunMat = new THREE.MeshStandardMaterial({
    map: bunTex.map,
    bumpMap: bunTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.58,
  });

  // 1. Bottom bun (chamfered heel)
  const bottomBunGroup = new THREE.Group();
  const heelPts = [
    new THREE.Vector2(0, -0.14),
    new THREE.Vector2(0.86, -0.14),
    new THREE.Vector2(0.95, -0.06),
    new THREE.Vector2(0.97, 0.12),
    new THREE.Vector2(0.9, 0.16),
    new THREE.Vector2(0, 0.16),
  ];
  const heel = new THREE.Mesh(new THREE.LatheGeometry(heelPts, 40), bunMat);
  heel.castShadow = true;
  heel.receiveShadow = true;
  bottomBunGroup.add(heel);
  root.add(bottomBunGroup);
  physics.registerLayer({
    name: 'Toasted Brioche Heel',
    mesh: bottomBunGroup,
    restY: 0.24,
    radius: 0.92,
    halfHeight: 0.14,
    dropHeight: 0.5,
    explodeOffset: 0.05,
  });

  // 2. Curled frilly lettuce wave
  const lettuceGroup = new THREE.Group();
  const letGeo = new THREE.CylinderGeometry(1.06, 0.98, 0.05, 48, 3);
  const pos = letGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const angle = Math.atan2(z, x);
    if (r > 0.45) {
      const wave = Math.sin(angle * 11) * 0.095 + Math.cos(angle * 17) * 0.04;
      pos.setY(i, pos.getY(i) + wave * (r / 1.05));
      pos.setX(i, x + Math.cos(angle) * Math.sin(angle * 9) * 0.06);
      pos.setZ(i, z + Math.sin(angle) * Math.sin(angle * 9) * 0.06);
    }
  }
  letGeo.computeVertexNormals();
  const lettuce = new THREE.Mesh(
    letGeo,
    new THREE.MeshStandardMaterial({ color: 0x3f9c35, roughness: 0.56, side: THREE.DoubleSide })
  );
  lettuce.castShadow = true;
  lettuce.receiveShadow = true;
  lettuceGroup.add(lettuce);
  root.add(lettuceGroup);
  physics.registerLayer({
    name: 'Crisp Lettuce Wave',
    mesh: lettuceGroup,
    restY: 0.44,
    radius: 0.98,
    halfHeight: 0.06,
    dropHeight: 0.95,
    explodeOffset: 0.42,
  });

  // 3. Thick charred patty
  const pattyGroup = new THREE.Group();
  const pattyGeo = new THREE.CylinderGeometry(0.95, 0.96, 0.28, 36, 4);
  const pPos = pattyGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const x = pPos.getX(i);
    const y = pPos.getY(i);
    const z = pPos.getZ(i);
    const ang = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (r > 0.5) {
      const bump = (Math.sin(ang * 13 + y * 20) * 0.025 + Math.cos(ang * 7) * 0.018);
      pPos.setX(i, x * (1 + bump));
      pPos.setZ(i, z * (1 + bump));
    }
  }
  pattyGeo.computeVertexNormals();
  const patty = new THREE.Mesh(
    pattyGeo,
    new THREE.MeshStandardMaterial({
      map: pattyTex.map,
      bumpMap: pattyTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.68,
    })
  );
  patty.castShadow = true;
  patty.receiveShadow = true;
  pattyGroup.add(patty);
  root.add(pattyGroup);
  physics.registerLayer({
    name: 'Char-Grilled Patty',
    mesh: pattyGroup,
    restY: 0.61,
    radius: 0.95,
    halfHeight: 0.14,
    dropHeight: 1.4,
    explodeOffset: 0.85,
  });

  // 4. Draped melted cheddar slice with drooping corner flaps
  const cheeseGroup = new THREE.Group();
  const chGeo = new THREE.BoxGeometry(1.78, 0.06, 1.78, 16, 1, 16);
  const cPos = chGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    const z = cPos.getZ(i);
    const d = Math.hypot(x, z);
    if (d > 0.86) {
      const droop = Math.pow(d - 0.86, 1.55) * 1.15;
      cPos.setY(i, cPos.getY(i) - droop);
    }
  }
  chGeo.computeVertexNormals();
  const cheese = new THREE.Mesh(
    chGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xf5a623,
      roughness: 0.24,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    })
  );
  cheese.rotation.y = Math.PI / 5;
  cheese.castShadow = true;
  cheese.receiveShadow = true;
  cheeseGroup.add(cheese);
  root.add(cheeseGroup);
  physics.registerLayer({
    name: 'Melted Cheddar Flap',
    mesh: cheeseGroup,
    restY: 0.77,
    radius: 0.92,
    halfHeight: 0.04,
    dropHeight: 1.85,
    explodeOffset: 1.32,
  });

  // 5. Glossy tomato slices + red onion rings
  const toppingsGroup = new THREE.Group();
  const tomatoMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9342b,
    roughness: 0.16,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
  });
  const tomatoOffsets = [
    [-0.28, -0.18],
    [0.26, 0.16],
  ];
  for (const [tx, tz] of tomatoOffsets) {
    const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.075, 28), tomatoMat);
    slice.position.set(tx, -0.01, tz);
    slice.castShadow = true;
    toppingsGroup.add(slice);
  }
  const onionMat = new THREE.MeshPhysicalMaterial({
    color: 0x9b2c68,
    roughness: 0.28,
    clearcoat: 0.5,
  });
  const onionOffsets: [number, number, number][] = [
    [0.14, 0.055, -0.18],
    [-0.22, 0.07, 0.16],
    [0.05, 0.06, 0.24],
  ];
  for (const [ox, oy, oz] of onionOffsets) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 10, 28), onionMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(ox, oy, oz);
    ring.castShadow = true;
    toppingsGroup.add(ring);
  }
  root.add(toppingsGroup);
  physics.registerLayer({
    name: 'Vine Tomato & Onion Rings',
    mesh: toppingsGroup,
    restY: 0.86,
    radius: 0.84,
    halfHeight: 0.06,
    dropHeight: 2.25,
    explodeOffset: 1.78,
  });

  // 6. Domed brioche top bun with instanced sesame seeds aligned to surface normals
  const topBunGroup = new THREE.Group();
  const domeGeo = new THREE.SphereGeometry(0.96, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.54);
  domeGeo.scale(1, 0.62, 1);
  const topBun = new THREE.Mesh(domeGeo, bunMat);
  topBun.castShadow = true;
  topBun.receiveShadow = true;
  topBunGroup.add(topBun);

  // Subtle base rim cap
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.96, 32), bunMat);
  cap.rotation.x = Math.PI / 2;
  cap.position.y = -0.07;
  topBunGroup.add(cap);

  // Instanced sesame seeds aligned to dome surface normals
  const seedCount = 72;
  const seedGeo = new THREE.SphereGeometry(0.032, 6, 5);
  seedGeo.scale(1.45, 0.42, 0.8);
  const seedMat = new THREE.MeshStandardMaterial({ color: 0xf7e3b5, roughness: 0.55 });
  const seeds = new THREE.InstancedMesh(seedGeo, seedMat, seedCount);
  const dummy = new THREE.Object3D();
  const normal = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < seedCount; i++) {
    const phi = Math.acos(1 - (i + 0.5) / seedCount * 0.72);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const x = Math.sin(phi) * Math.cos(theta) * 0.96;
    const y = Math.cos(phi) * 0.96 * 0.62;
    const z = Math.sin(phi) * Math.sin(theta) * 0.96;
    dummy.position.set(x, y + 0.008, z);
    normal.set(x / (0.96 * 0.96), y / (0.595 * 0.595), z / (0.96 * 0.96)).normalize();
    dummy.quaternion.setFromUnitVectors(up, normal);
    dummy.rotateY(i * 1.7);
    dummy.updateMatrix();
    seeds.setMatrixAt(i, dummy.matrix);
  }
  seeds.instanceMatrix.needsUpdate = true;
  topBunGroup.add(seeds);

  root.add(topBunGroup);
  physics.registerLayer({
    name: 'Sesame Brioche Crown',
    mesh: topBunGroup,
    restY: 0.98,
    radius: 0.96,
    halfHeight: 0.25,
    dropHeight: 2.85,
    explodeOffset: 2.38,
  });

  return {
    root,
    cameraPos: new THREE.Vector3(0, 2.35, 4.75),
    cameraTarget: new THREE.Vector3(0, 0.78, 0),
  };
}
