import * as THREE from 'three';
import type { DishBuildResult } from './index';
import type { DishPhysicsWorld } from '../physicsWorld';
import { createFryTexture, createParchmentTexture } from '../textures';
import { createContactShadowPlane, createSauceKatori } from './plate';

export function buildFriesDish(physics: DishPhysicsWorld): DishBuildResult {
  const root = new THREE.Group();
  root.add(createContactShadowPlane(1.75));

  const fryTex = createFryTexture();
  const parchmentTex = createParchmentTexture();

  // 1. Matte-black metal cone basket holder
  const holderGroup = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x1c212b,
    metalness: 0.78,
    roughness: 0.34,
  });
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.08, 32), metalMat);
  foot.position.y = 0.04;
  foot.castShadow = true;
  foot.receiveShadow = true;
  holderGroup.add(foot);

  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.42, 1.38, 28, 1, true), metalMat);
  basket.position.y = 0.76;
  basket.castShadow = true;
  holderGroup.add(basket);

  // Decorative wire rim rings
  for (const [ry, rr] of [[0.45, 0.54], [0.95, 0.66], [1.44, 0.78]] as [number, number][]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.025, 8, 32), metalMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    holderGroup.add(ring);
  }

  // Parchment cone liner
  const liner = new THREE.Mesh(
    new THREE.ConeGeometry(0.84, 1.48, 28, 1, true),
    new THREE.MeshStandardMaterial({
      map: parchmentTex,
      roughness: 0.88,
      side: THREE.DoubleSide,
    })
  );
  liner.rotation.x = Math.PI;
  liner.position.y = 0.92;
  holderGroup.add(liner);

  holderGroup.position.x = -0.25;
  root.add(holderGroup);
  physics.buildRimColliders(1.15, 0.2, 0.04, 12);

  // 2. Glossy ketchup ramekin beside cone
  const ramekin = createSauceKatori(0xc81e1e, 0.42, 0.3, 0xf3eee6);
  ramekin.position.set(1.02, 0, 0.42);
  root.add(ramekin);

  // 3. Bundle of 28 individually tilted slightly bent golden fry sticks
  const friesGroup = new THREE.Group();
  const fryMat = new THREE.MeshStandardMaterial({
    map: fryTex.map,
    bumpMap: fryTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.56,
  });

  const fryCount = 28;
  for (let i = 0; i < fryCount; i++) {
    const ring = i < 10 ? 0 : i < 20 ? 1 : 2;
    const idxInRing = ring === 0 ? i : ring === 1 ? i - 10 : i - 20;
    const totalInRing = ring === 0 ? 10 : ring === 1 ? 10 : 8;
    const angle = (idxInRing / totalInRing) * Math.PI * 2 + ring * 0.42;
    const dist = ring === 0 ? 0.14 : ring === 1 ? 0.34 : 0.48;
    const len = 1.05 + (i % 5) * 0.14;

    const geo = new THREE.BoxGeometry(0.11, len, 0.11, 1, 6, 1);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const y = pos.getY(k);
      const bend = Math.sin(((y + len / 2) / len) * Math.PI) * 0.065 * (i % 2 === 0 ? 1 : -1);
      pos.setX(k, pos.getX(k) + bend);
    }
    geo.computeVertexNormals();

    const fry = new THREE.Mesh(geo, fryMat);
    fry.position.set(
      Math.cos(angle) * dist,
      0.3 + (i % 3) * 0.06,
      Math.sin(angle) * dist
    );
    const tilt = 0.08 + ring * 0.14 + (i % 3) * 0.04;
    fry.rotation.set(Math.sin(angle) * tilt, angle, -Math.cos(angle) * tilt);
    fry.castShadow = true;
    fry.receiveShadow = true;
    friesGroup.add(fry);
  }

  root.add(friesGroup);
  physics.registerLayer({
    name: 'Double-Fried Masala Batons',
    mesh: friesGroup,
    restX: -0.25,
    restY: 1.02,
    radius: 0.72,
    halfHeight: 0.45,
    dropHeight: 1.2,
    explodeOffset: 0.95,
  });

  return {
    root,
    cameraPos: new THREE.Vector3(0.35, 2.35, 4.45),
    cameraTarget: new THREE.Vector3(0.05, 0.95, 0),
  };
}
