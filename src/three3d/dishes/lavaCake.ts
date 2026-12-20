import * as THREE from 'three';
import type { DishBuildResult } from './index';
import type { DishPhysicsWorld } from '../physicsWorld';
import { createSteamParticles } from '../particles';
import { createChocolateSpongeTextures } from '../textures';
import { createContactShadowPlane, createStonewarePlate } from './plate';

export function buildLavaCakeDish(physics: DishPhysicsWorld): DishBuildResult {
  const root = new THREE.Group();
  root.add(createContactShadowPlane(1.85));

  const plate = createStonewarePlate({
    radius: 1.68,
    rimHeight: 0.19,
    color: 0xf4f1eb,
    rimColor: 0xc2b8a8,
  });
  root.add(plate);
  physics.buildRimColliders(1.52, 0.22, 0.1, 16);

  const spongeTex = createChocolateSpongeTextures();

  // 1. Fluted warm dark chocolate sponge cylinder with sunken top
  const cakeGroup = new THREE.Group();
  const cakePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.78, 0),
    new THREE.Vector2(0.84, 0.72),
    new THREE.Vector2(0.76, 0.86),
    new THREE.Vector2(0.45, 0.8),
    new THREE.Vector2(0.2, 0.66),
    new THREE.Vector2(0, 0.64),
  ];
  const cakeGeo = new THREE.LatheGeometry(cakePts, 36);
  // Subtle fluted ridges around side
  const cp = cakeGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i);
    const z = cp.getZ(i);
    const y = cp.getY(i);
    const r = Math.hypot(x, z);
    if (r > 0.65 && y < 0.84) {
      const ang = Math.atan2(z, x);
      const flute = Math.sin(ang * 16) * 0.032;
      cp.setX(i, x + Math.cos(ang) * flute);
      cp.setZ(i, z + Math.sin(ang) * flute);
    }
  }
  cakeGeo.computeVertexNormals();
  const cake = new THREE.Mesh(
    cakeGeo,
    new THREE.MeshStandardMaterial({
      map: spongeTex.map,
      bumpMap: spongeTex.bumpMap,
      bumpScale: 0.055,
      roughness: 0.86,
    })
  );
  cake.castShadow = true;
  cake.receiveShadow = true;
  cakeGroup.add(cake);

  root.add(cakeGroup);
  physics.registerLayer({
    name: 'Fluted Dark Sponge',
    mesh: cakeGroup,
    restX: -0.22,
    restY: 0.12,
    radius: 0.82,
    halfHeight: 0.42,
    dropHeight: 0.6,
    explodeOffset: 0.25,
  });

  // 2. Glossy flowing molten ganache core spilling onto plate
  const lavaGroup = new THREE.Group();
  const lavaMat = new THREE.MeshPhysicalMaterial({
    color: 0x260f08,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const corePool = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.35, 0.16, 24), lavaMat);
  corePool.position.set(0, 0.69, 0);
  lavaGroup.add(corePool);

  // Flowing cascade curve down one side
  const flowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.22, 0.72, 0.14),
    new THREE.Vector3(0.55, 0.64, 0.34),
    new THREE.Vector3(0.76, 0.32, 0.46),
    new THREE.Vector3(0.92, 0.04, 0.56),
  ]);
  const cascade = new THREE.Mesh(new THREE.TubeGeometry(flowCurve, 24, 0.14, 12, false), lavaMat);
  cascade.castShadow = true;
  lavaGroup.add(cascade);

  // Plate puddle
  const puddleGeo = new THREE.SphereGeometry(0.48, 24, 10);
  puddleGeo.scale(1.2, 0.12, 0.95);
  const puddle = new THREE.Mesh(puddleGeo, lavaMat);
  puddle.position.set(0.95, 0.03, 0.56);
  lavaGroup.add(puddle);

  root.add(lavaGroup);
  physics.registerLayer({
    name: 'Molten Ganache Flow',
    mesh: lavaGroup,
    restX: -0.22,
    restY: 0.12,
    radius: 0.65,
    halfHeight: 0.25,
    dropHeight: 1.05,
    explodeOffset: 0.8,
  });

  // 3. Vanilla bean ice cream scoop beside cake + melting rim pool
  const scoopGroup = new THREE.Group();
  const iceCreamMat = new THREE.MeshStandardMaterial({
    color: 0xfbf4e4,
    roughness: 0.52,
  });
  const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 18), iceCreamMat);
  scoop.scale.set(1, 0.85, 1);
  scoop.position.y = 0.28;
  scoop.castShadow = true;
  scoopGroup.add(scoop);

  const meltPool = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.035, 24), iceCreamMat);
  meltPool.position.y = 0.02;
  scoopGroup.add(meltPool);

  root.add(scoopGroup);
  physics.registerLayer({
    name: 'Vanilla Bean Ice Cream',
    mesh: scoopGroup,
    restX: 0.72,
    restZ: -0.45,
    restY: 0.12,
    radius: 0.42,
    halfHeight: 0.25,
    dropHeight: 1.45,
    explodeOffset: 1.25,
  });

  // 4. Fresh mint leaf garnish
  const mintGroup = new THREE.Group();
  const mintMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.46, side: THREE.DoubleSide });
  for (const ang of [-0.5, 0.5]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mintMat);
    leaf.scale.set(1.5, 0.18, 0.68);
    leaf.position.set(Math.cos(ang) * 0.14, 0, Math.sin(ang) * 0.14);
    leaf.rotation.set(0.28, ang, 0.18);
    mintGroup.add(leaf);
  }
  root.add(mintGroup);
  physics.registerLayer({
    name: 'Fresh Mint Garnish',
    mesh: mintGroup,
    restX: -0.22,
    restY: 0.96,
    radius: 0.24,
    halfHeight: 0.08,
    dropHeight: 1.9,
    explodeOffset: 1.65,
  });

  const particles = createSteamParticles(1.02, 0.35, 10, 0xffeede);
  particles.group.position.x = -0.22;
  root.add(particles.group);

  return {
    root,
    particles,
    cameraPos: new THREE.Vector3(0.35, 2.25, 4.45),
    cameraTarget: new THREE.Vector3(0, 0.45, 0),
  };
}
