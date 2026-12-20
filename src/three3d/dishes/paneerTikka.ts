import * as THREE from 'three';
import type { DishBuildResult } from './index';
import type { DishPhysicsWorld } from '../physicsWorld';
import { createSteamParticles } from '../particles';
import { createPaneerCharTexture, createSlateBoardTexture } from '../textures';
import { createContactShadowPlane, createSauceKatori } from './plate';

export function buildPaneerTikkaDish(physics: DishPhysicsWorld): DishBuildResult {
  const root = new THREE.Group();
  root.add(createContactShadowPlane(2.15));

  const slateTex = createSlateBoardTexture();
  const paneerTex = createPaneerCharTexture();

  // 1. Sizzling dark slate board
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.3, 0.14, 2.15),
    new THREE.MeshStandardMaterial({
      map: slateTex.map,
      bumpMap: slateTex.bumpMap,
      bumpScale: 0.035,
      roughness: 0.62,
    })
  );
  board.position.y = 0.07;
  board.castShadow = true;
  board.receiveShadow = true;
  root.add(board);
  physics.buildRimColliders(1.5, 0.16, 0.14, 12);

  // 2. Mint chutney katori + fresh lemon wedge
  const chutney = createSauceKatori(0x2da64c, 0.36, 0.24, 0xded9cf);
  chutney.position.set(1.15, 0.14, 0.56);
  root.add(chutney);

  const lemonGroup = new THREE.Group();
  const rind = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.12, 18, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 })
  );
  rind.rotation.z = Math.PI / 2;
  lemonGroup.add(rind);
  const pulp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.23, 0.125, 18, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.28 })
  );
  pulp.rotation.z = Math.PI / 2;
  lemonGroup.add(pulp);
  lemonGroup.position.set(1.18, 0.24, -0.45);
  lemonGroup.rotation.y = 0.6;
  root.add(lemonGroup);

  // 3. Two brushed-steel skewers with charred paneer cubes & tri-color bell peppers
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.92,
    roughness: 0.2,
  });
  const paneerMat = new THREE.MeshStandardMaterial({
    map: paneerTex.map,
    bumpMap: paneerTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.58,
  });
  const pepperMats = [
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32 }),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 }),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 }),
  ];
  const onionMat = new THREE.MeshStandardMaterial({ color: 0xd8b4fe, roughness: 0.38 });

  const buildSkewer = (zOffset: number, label: string, explodeY: number) => {
    const group = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.015, 2.75, 12), steelMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.x = -0.22;
    rod.castShadow = true;
    group.add(rod);

    const xPositions = [-1.05, -0.62, -0.18, 0.24];
    xPositions.forEach((xp, idx) => {
      const cubeGeo = new THREE.BoxGeometry(0.36, 0.32, 0.34, 3, 3, 3);
      const cp = cubeGeo.attributes.position;
      for (let i = 0; i < cp.count; i++) {
        cp.setX(i, cp.getX(i) * (0.95 + Math.sin(i * 1.4) * 0.04));
        cp.setY(i, cp.getY(i) * (0.95 + Math.cos(i * 1.1) * 0.04));
      }
      cubeGeo.computeVertexNormals();
      const cube = new THREE.Mesh(cubeGeo, paneerMat);
      cube.position.set(xp, 0, 0);
      cube.rotation.set(0.08 * idx, 0.14 * idx, 0.05);
      cube.castShadow = true;
      cube.receiveShadow = true;
      group.add(cube);

      // Bell pepper square between paneer cubes
      const pep = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.32, 0.3),
        pepperMats[(idx + (zOffset > 0 ? 1 : 0)) % pepperMats.length]
      );
      pep.position.set(xp + 0.22, 0, 0);
      pep.rotation.x = idx * 0.4;
      pep.castShadow = true;
      group.add(pep);

      if (idx % 2 === 0) {
        const onion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.26), onionMat);
        onion.position.set(xp - 0.22, 0, 0);
        onion.rotation.x = -0.3;
        group.add(onion);
      }
    });

    root.add(group);
    physics.registerLayer({
      name: label,
      mesh: group,
      restX: -0.18,
      restZ: zOffset,
      restY: 0.34,
      radius: 0.85,
      halfHeight: 0.16,
      dropHeight: zOffset > 0 ? 1.1 : 0.7,
      explodeOffset: explodeY,
    });
  };

  buildSkewer(-0.38, 'Tandoor Skewer A', 0.55);
  buildSkewer(0.32, 'Tandoor Skewer B', 1.18);

  const particles = createSteamParticles(0.55, 0.9, 14, 0xffe8d6);
  particles.group.position.x = -0.25;
  root.add(particles.group);

  return {
    root,
    particles,
    cameraPos: new THREE.Vector3(0.25, 2.35, 4.5),
    cameraTarget: new THREE.Vector3(0, 0.32, 0),
  };
}
