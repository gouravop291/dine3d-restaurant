import * as THREE from 'three';
import { createSoftSmokeTexture } from './textures';

export interface ParticleSystem {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

interface SteamParticle {
  sprite: THREE.Sprite;
  age: number;
  life: number;
  speedY: number;
  phase: number;
  baseX: number;
  baseZ: number;
  baseScale: number;
}

export function createSteamParticles(
  originY = 1.0,
  radius = 0.45,
  count = 16,
  tint = 0xfff5eb
): ParticleSystem {
  const group = new THREE.Group();
  const texture = createSoftSmokeTexture();
  const particles: SteamParticle[] = [];

  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: texture,
      color: tint,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * radius;
    const p: SteamParticle = {
      sprite,
      age: Math.random() * 3.4,
      life: 2.6 + Math.random() * 1.4,
      speedY: 0.36 + Math.random() * 0.24,
      phase: Math.random() * Math.PI * 2,
      baseX: Math.cos(angle) * dist,
      baseZ: Math.sin(angle) * dist,
      baseScale: 0.38 + Math.random() * 0.26,
    };
    sprite.position.set(p.baseX, originY + p.age * p.speedY, p.baseZ);
    group.add(sprite);
    particles.push(p);
  }

  const update = (dt: number, elapsed: number) => {
    for (const p of particles) {
      p.age += dt;
      if (p.age >= p.life) {
        p.age = 0;
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * radius;
        p.baseX = Math.cos(a) * d;
        p.baseZ = Math.sin(a) * d;
      }
      const t = p.age / p.life;
      const driftX = Math.sin(elapsed * 1.4 + p.phase + t * 4.5) * 0.14 * t;
      const driftZ = Math.cos(elapsed * 1.1 + p.phase + t * 3.5) * 0.14 * t;
      p.sprite.position.set(
        p.baseX + driftX,
        originY + p.age * p.speedY,
        p.baseZ + driftZ
      );
      const scale = p.baseScale * (0.65 + t * 1.65);
      p.sprite.scale.set(scale, scale, 1);

      const alpha = Math.sin(t * Math.PI) * 0.26;
      (p.sprite.material as THREE.SpriteMaterial).opacity = alpha;
    }
  };

  const dispose = () => {
    texture.dispose();
    for (const p of particles) {
      p.sprite.material.dispose();
    }
  };

  return { group, update, dispose };
}

interface FizzBubble {
  mesh: THREE.Mesh;
  speedY: number;
  baseX: number;
  baseZ: number;
  phase: number;
  minY: number;
  maxY: number;
}

export function createFizzBubbles(
  minY = 0.25,
  maxY = 1.65,
  radius = 0.42,
  count = 24
): ParticleSystem {
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.026, 8, 8);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.55,
  });

  const bubbles: FizzBubble[] = [];
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * radius;
    const s = 0.55 + Math.random() * 0.9;
    mesh.scale.setScalar(s);
    const b: FizzBubble = {
      mesh,
      speedY: 0.28 + Math.random() * 0.26,
      baseX: Math.cos(angle) * dist,
      baseZ: Math.sin(angle) * dist,
      phase: Math.random() * Math.PI * 2,
      minY,
      maxY,
    };
    mesh.position.set(b.baseX, minY + Math.random() * (maxY - minY), b.baseZ);
    group.add(mesh);
    bubbles.push(b);
  }

  const update = (dt: number, elapsed: number) => {
    for (const b of bubbles) {
      b.mesh.position.y += b.speedY * dt;
      if (b.mesh.position.y > b.maxY) {
        b.mesh.position.y = b.minY;
      }
      b.mesh.position.x = b.baseX + Math.sin(elapsed * 2.5 + b.phase) * 0.025;
      b.mesh.position.z = b.baseZ + Math.cos(elapsed * 2.1 + b.phase) * 0.025;
    }
  };

  const dispose = () => {
    geo.dispose();
    mat.dispose();
  };

  return { group, update, dispose };
}
