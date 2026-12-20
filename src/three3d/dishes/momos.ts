import * as THREE from 'three';
import type { DishBuildResult } from './index';
import type { DishPhysicsWorld } from '../physicsWorld';
import { createSteamParticles } from '../particles';
import { createBambooTexture, createParchmentTexture } from '../textures';
import { createContactShadowPlane, createSauceKatori } from './plate';

function createPleatedMomoMesh(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = new THREE.SphereGeometry(0.27, 22, 16);
  bodyGeo.scale(1.18, 0.76, 0.92);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Flatten bottom
    if (y < -0.1) pos.setY(i, -0.1);
    // Pinched pleated ridge along top crest
    if (y > 0.08 && Math.abs(z) < 0.14) {
      const pleat = Math.sin(x * 22) * 0.032;
      pos.setY(i, y + 0.065 + pleat);
      pos.setZ(i, z * 0.55);
    }
  }
  bodyGeo.computeVertexNormals();
  const mesh = new THREE.Mesh(bodyGeo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}

export function buildMomosDish(physics: DishPhysicsWorld): DishBuildResult {
  const root = new THREE.Group();
  root.add(createContactShadowPlane(2.1));

  const bambooTex = createBambooTexture();
  const linerTex = createParchmentTexture();

  const bambooMat = new THREE.MeshStandardMaterial({
    map: bambooTex.map,
    bumpMap: bambooTex.bumpMap,
    bumpScale: 0.045,
    roughness: 0.72,
  });

  // 1. Ribbed bamboo steamer basket
  const basketGroup = new THREE.Group();
  const wallPts = [
    new THREE.Vector2(1.12, 0),
    new THREE.Vector2(1.36, 0),
    new THREE.Vector2(1.36, 0.68),
    new THREE.Vector2(1.24, 0.68),
    new THREE.Vector2(1.24, 0.16),
    new THREE.Vector2(0, 0.16),
  ];
  const basket = new THREE.Mesh(new THREE.LatheGeometry(wallPts, 40), bambooMat);
  basket.castShadow = true;
  basket.receiveShadow = true;
  basketGroup.add(basket);

  // Decorative woven rim bands
  for (const by of [0.12, 0.58]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.038, 10, 40), bambooMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = by;
    basketGroup.add(band);
  }

  // Steamer parchment base liner
  const liner = new THREE.Mesh(
    new THREE.CircleGeometry(1.2, 32),
    new THREE.MeshStandardMaterial({ map: linerTex, roughness: 0.9 })
  );
  liner.rotation.x = -Math.PI / 2;
  liner.position.y = 0.175;
  liner.receiveShadow = true;
  basketGroup.add(liner);

  basketGroup.position.x = -0.25;
  root.add(basketGroup);
  physics.buildRimColliders(1.2, 0.5, 0.18, 16);

  // 2. Woven steamer lid resting tilted off to side
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.12, 32), bambooMat);
  lid.position.set(1.38, 0.45, -0.58);
  lid.rotation.set(0.35, -0.45, -1.02);
  lid.castShadow = true;
  root.add(lid);

  // 3. Fiery glossy chili-garlic dip cup
  const dipCup = createSauceKatori(0xdc2626, 0.4, 0.28, 0xf2ece1);
  dipCup.position.set(1.22, 0, 0.72);
  root.add(dipCup);

  // 4. Six pleated crescent momos arranged neatly inside basket
  const momosGroup = new THREE.Group();
  const wrapperMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7efe0,
    roughness: 0.42,
    clearcoat: 0.28,
    clearcoatRoughness: 0.35,
  });

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const rad = i === 0 ? 0.0 : 0.68;
    const momo = createPleatedMomoMesh(wrapperMat);
    momo.position.set(Math.cos(angle) * rad, 0.1, Math.sin(angle) * rad);
    momo.rotation.y = -angle + Math.PI / 2;
    momosGroup.add(momo);
  }
  root.add(momosGroup);
  physics.registerLayer({
    name: 'Pleated Crescent Momos',
    mesh: momosGroup,
    restX: -0.25,
    restY: 0.19,
    radius: 1.05,
    halfHeight: 0.2,
    dropHeight: 1.15,
    explodeOffset: 1.0,
  });

  const particles = createSteamParticles(0.68, 0.72, 16, 0xffffff);
  particles.group.position.x = -0.25;
  root.add(particles.group);

  return {
    root,
    particles,
    cameraPos: new THREE.Vector3(0.25, 2.65, 4.4),
    cameraTarget: new THREE.Vector3(0.05, 0.38, 0),
  };
}
