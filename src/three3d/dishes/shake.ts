import * as THREE from 'three';
import type { DishBuildResult } from './index';
import type { DishPhysicsWorld } from '../physicsWorld';
import { createFizzBubbles } from '../particles';
import {
  createCondensationBumpTexture,
  createStripedStrawTexture,
  createSwirlShakeTexture,
} from '../textures';
import { createContactShadowPlane } from './plate';

export function buildShakeDish(physics: DishPhysicsWorld): DishBuildResult {
  const root = new THREE.Group();
  root.add(createContactShadowPlane(1.3));

  const swirlTex = createSwirlShakeTexture();
  const condBump = createCondensationBumpTexture();
  const strawTex = createStripedStrawTexture();

  // 1. Fluted tall glass tumbler (MeshPhysicalMaterial)
  const glassPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.54, 0),
    new THREE.Vector2(0.56, 0.16),
    new THREE.Vector2(0.68, 1.95),
    new THREE.Vector2(0.72, 2.02),
    new THREE.Vector2(0.64, 2.02),
    new THREE.Vector2(0.52, 0.18),
    new THREE.Vector2(0, 0.16),
  ];
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef6ff,
    roughness: 0.12,
    metalness: 0.04,
    transparent: true,
    opacity: 0.34,
    bumpMap: condBump,
    bumpScale: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    side: THREE.DoubleSide,
  });
  const glass = new THREE.Mesh(new THREE.LatheGeometry(glassPts, 36), glassMat);
  glass.castShadow = true;
  root.add(glass);
  physics.buildRimColliders(0.62, 0.2, 1.72, 12);

  // 2. Swirled chocolate-espresso drink interior
  const liquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.61, 0.49, 1.62, 32),
    new THREE.MeshPhysicalMaterial({
      map: swirlTex,
      roughness: 0.18,
      clearcoat: 0.65,
    })
  );
  liquid.position.y = 0.99;
  root.add(liquid);

  // 3. Tumbling ice cubes near top surface
  const iceGroup = new THREE.Group();
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    transparent: true,
    opacity: 0.72,
    clearcoat: 0.9,
  });
  const iceCoords: [number, number, number, number][] = [
    [-0.18, 0.04, -0.14, 0.4],
    [0.2, 0.06, 0.16, -0.5],
    [0.08, 0.01, -0.22, 0.9],
  ];
  for (const [ix, iy, iz, rot] of iceCoords) {
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), iceMat);
    cube.position.set(ix, iy, iz);
    cube.rotation.set(rot, rot * 0.7, 0.2);
    iceGroup.add(cube);
  }
  root.add(iceGroup);
  physics.registerLayer({
    name: 'Bobbing Ice Cubes',
    mesh: iceGroup,
    restY: 1.74,
    radius: 0.48,
    halfHeight: 0.12,
    dropHeight: 0.7,
    explodeOffset: 0.35,
  });

  // 4. Whipped cream helical spiral (TubeGeometry) + chocolate drizzle
  const creamGroup = new THREE.Group();
  const curvePts: THREE.Vector3[] = [];
  const turns = 3.2;
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * Math.PI * 2 * turns;
    const radius = 0.54 * (1 - t * 0.9);
    const y = t * 0.62;
    curvePts.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }
  const spiralCurve = new THREE.CatmullRomCurve3(curvePts);
  const cream = new THREE.Mesh(
    new THREE.TubeGeometry(spiralCurve, 64, 0.12, 12, false),
    new THREE.MeshStandardMaterial({ color: 0xfefaf2, roughness: 0.58 })
  );
  cream.castShadow = true;
  creamGroup.add(cream);

  // Dark cocoa drizzle arcs
  const drizzleMat = new THREE.MeshPhysicalMaterial({
    color: 0x2b1208,
    roughness: 0.12,
    clearcoat: 0.9,
  });
  const drizzleCurve = new THREE.CatmullRomCurve3(
    curvePts.filter((_, i) => i % 2 === 0).map((p) => p.clone().add(new THREE.Vector3(0, 0.09, 0)))
  );
  const drizzle = new THREE.Mesh(new THREE.TubeGeometry(drizzleCurve, 36, 0.028, 8, false), drizzleMat);
  creamGroup.add(drizzle);

  root.add(creamGroup);
  physics.registerLayer({
    name: 'Whipped Cream Spiral',
    mesh: creamGroup,
    restY: 1.94,
    radius: 0.56,
    halfHeight: 0.25,
    dropHeight: 1.15,
    explodeOffset: 0.85,
  });

  // 5. Tilted striped straw
  const strawGroup = new THREE.Group();
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 2.55, 16, 1, true),
    new THREE.MeshStandardMaterial({ map: strawTex, roughness: 0.3, side: THREE.DoubleSide })
  );
  straw.position.set(0.2, 0.35, 0);
  straw.rotation.z = -0.22;
  straw.castShadow = true;
  strawGroup.add(straw);
  root.add(strawGroup);
  physics.registerLayer({
    name: 'Striped Straw',
    mesh: strawGroup,
    restY: 1.72,
    radius: 0.15,
    halfHeight: 0.35,
    dropHeight: 1.5,
    explodeOffset: 1.45,
  });

  const particles = createFizzBubbles(0.26, 1.72, 0.44, 24);
  root.add(particles.group);

  return {
    root,
    particles,
    cameraPos: new THREE.Vector3(0.25, 2.25, 4.95),
    cameraTarget: new THREE.Vector3(0, 1.25, 0),
  };
}
