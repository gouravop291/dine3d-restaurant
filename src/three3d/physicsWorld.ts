import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import type { DishPreset } from '../types';

export interface LayerBody {
  name: string;
  mesh: THREE.Object3D;
  body: CANNON.Body;
  restY: number;
  restX: number;
  restZ: number;
  dropHeight: number;
  explodeOffset: number;
  halfHeight: number;
}

interface DynamicGarnish {
  mesh: THREE.Mesh;
  body: CANNON.Body;
}

const MAX_GARNISHES = 25;

export class DishPhysicsWorld {
  public readonly world: CANNON.World;
  public readonly garnishGroup: THREE.Group;
  private readonly groundMat: CANNON.Material;
  private readonly foodMat: CANNON.Material;
  private readonly layers: LayerBody[] = [];
  private readonly garnishes: DynamicGarnish[] = [];
  private exploded = false;
  private wobbleTime = 0;
  private wobbleAmplitude = 0;
  private wobbleDir = new THREE.Vector2(1, 0);
  private onLandTap?: (velocity: number) => void;
  private lastTapAt = 0;

  constructor(onLandTap?: (velocity: number) => void) {
    this.onLandTap = onLandTap;
    this.garnishGroup = new THREE.Group();

    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -9.82, 0),
    });
    this.world.allowSleep = true;
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);

    this.groundMat = new CANNON.Material('plate');
    this.foodMat = new CANNON.Material('food');

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.groundMat, this.foodMat, {
        friction: 0.55,
        restitution: 0.24,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.foodMat, this.foodMat, {
        friction: 0.62,
        restitution: 0.16,
      })
    );

    // Floor tabletop plane
    const tableBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      material: this.groundMat,
      shape: new CANNON.Plane(),
    });
    tableBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    tableBody.position.set(0, -0.02, 0);
    this.world.addBody(tableBody);
  }

  /**
   * Builds compound angled box colliders around a raised plate/bowl rim
   * so tossed garnishes deflect off the lip and settle inside the dish.
   */
  public buildRimColliders(radius = 1.65, rimHeight = 0.28, baseFloorY = 0.08, segments = 16): void {
    // Inner flat well collider
    const baseBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      material: this.groundMat,
      shape: new CANNON.Cylinder(radius, radius, 0.08, 16),
    });
    baseBody.position.set(0, baseFloorY - 0.04, 0);
    this.world.addBody(baseBody);

    const wallLen = (2 * Math.PI * radius) / segments;
    const wallThickness = 0.06;

    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const wallBody = new CANNON.Body({
        type: CANNON.Body.STATIC,
        material: this.groundMat,
        shape: new CANNON.Box(new CANNON.Vec3(wallLen * 0.55, rimHeight * 0.65, wallThickness)),
      });
      const r = radius + 0.04;
      wallBody.position.set(Math.cos(angle) * r, baseFloorY + rimHeight * 0.42, Math.sin(angle) * r);
      const qYaw = new CANNON.Quaternion();
      qYaw.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), -angle + Math.PI / 2);
      const qTilt = new CANNON.Quaternion();
      qTilt.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -0.45);
      wallBody.quaternion = qYaw.mult(qTilt);
      this.world.addBody(wallBody);
    }
  }

  public registerLayer(params: {
    name: string;
    mesh: THREE.Object3D;
    restY: number;
    restX?: number;
    restZ?: number;
    radius?: number;
    halfHeight?: number;
    mass?: number;
    dropHeight?: number;
    explodeOffset?: number;
  }): void {
    const restX = params.restX ?? 0;
    const restZ = params.restZ ?? 0;
    const radius = params.radius ?? 0.6;
    const halfHeight = params.halfHeight ?? 0.09;
    const mass = params.mass ?? 0.35;
    const dropHeight = params.dropHeight ?? 0.8;
    const explodeOffset = params.explodeOffset ?? 0;

    const body = new CANNON.Body({
      mass,
      material: this.foodMat,
      linearDamping: 0.35,
      angularDamping: 0.6,
      shape: new CANNON.Cylinder(radius, radius, Math.max(0.04, halfHeight * 2), 12),
    });
    body.position.set(restX, params.restY + dropHeight, restZ);
    body.fixedRotation = true;
    body.updateMassProperties();

    body.addEventListener('collide', (e: { contact: CANNON.ContactEquation }) => {
      const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (impact > 1.25 && this.onLandTap) {
        const now = performance.now();
        if (now - this.lastTapAt > 85) {
          this.lastTapAt = now;
          this.onLandTap(Math.min(impact / 4, 1.4));
        }
      }
    });

    this.world.addBody(body);

    params.mesh.position.set(restX, params.restY + dropHeight, restZ);
    this.layers.push({
      name: params.name,
      mesh: params.mesh,
      body,
      restY: params.restY,
      restX,
      restZ,
      dropHeight,
      explodeOffset,
      halfHeight,
    });
  }

  public replayDrop(): void {
    this.exploded = false;
    this.layers.forEach((layer, idx) => {
      layer.body.wakeUp();
      layer.body.type = CANNON.Body.DYNAMIC;
      layer.body.velocity.set(0, 0, 0);
      layer.body.angularVelocity.set(0, 0, 0);
      layer.body.position.set(
        layer.restX,
        layer.restY + layer.dropHeight + idx * 0.24,
        layer.restZ
      );
      layer.body.quaternion.set(0, 0, 0, 1);
    });
  }

  public setExploded(exploded: boolean): void {
    this.exploded = exploded;
    if (!exploded) {
      // Release back into gravity-drop re-stacking!
      for (const layer of this.layers) {
        layer.body.wakeUp();
        layer.body.velocity.set(0, -0.4, 0);
      }
    }
  }

  public isExploded(): boolean {
    return this.exploded;
  }

  /**
   * Tap / poke impulse: triggers a tactile spring-damper wobble across layers
   * and nudges dynamic garnishes upward softly.
   */
  public applyPokeImpulse(dirX = 0.6, dirZ = 0.4): void {
    this.wobbleAmplitude = 0.14;
    this.wobbleTime = 0;
    const len = Math.hypot(dirX, dirZ) || 1;
    this.wobbleDir.set(dirX / len, dirZ / len);

    for (const g of this.garnishes) {
      g.body.wakeUp();
      g.body.applyImpulse(
        new CANNON.Vec3((Math.random() - 0.5) * 0.25, 0.35 + Math.random() * 0.25, (Math.random() - 0.5) * 0.25)
      );
    }
    this.onLandTap?.(0.95);
  }

  public spawnGarnish(preset: DishPreset, count = 4): void {
    for (let i = 0; i < count; i++) {
      // Cap total dynamic bodies for smooth mobile FPS
      if (this.garnishes.length >= MAX_GARNISHES) {
        const oldest = this.garnishes.shift();
        if (oldest) {
          this.garnishGroup.remove(oldest.mesh);
          oldest.mesh.geometry.dispose();
          (oldest.mesh.material as THREE.Material).dispose();
          this.world.removeBody(oldest.body);
        }
      }

      const { mesh, shape, mass } = this.createGarnishMeshAndShape(preset);
      const body = new CANNON.Body({
        mass,
        material: this.foodMat,
        linearDamping: 0.22,
        angularDamping: 0.3,
        shape,
      });

      const angle = Math.random() * Math.PI * 2;
      const dist = 0.15 + Math.random() * 0.72;
      body.position.set(
        Math.cos(angle) * dist,
        2.35 + Math.random() * 0.95 + i * 0.16,
        Math.sin(angle) * dist
      );
      body.velocity.set(
        (Math.random() - 0.5) * 0.85,
        -0.5,
        (Math.random() - 0.5) * 0.85
      );
      body.angularVelocity.set(
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 6
      );

      this.world.addBody(body);
      this.garnishGroup.add(mesh);
      this.garnishes.push({ mesh, body });
    }
  }

  private createGarnishMeshAndShape(preset: DishPreset): {
    mesh: THREE.Mesh;
    shape: CANNON.Shape;
    mass: number;
  } {
    if (preset === 'fries') {
      const geo = new THREE.BoxGeometry(0.08, 0.08, 0.52);
      const mat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      return {
        mesh,
        shape: new CANNON.Box(new CANNON.Vec3(0.04, 0.04, 0.26)),
        mass: 0.06,
      };
    }

    if (preset === 'shake') {
      const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.08,
        metalness: 0.02,
        transparent: true,
        opacity: 0.72,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      return {
        mesh,
        shape: new CANNON.Box(new CANNON.Vec3(0.09, 0.09, 0.09)),
        mass: 0.08,
      };
    }

    if (preset === 'pizza' || preset === 'paneer') {
      // Olive ring / basil flake
      const isOlive = Math.random() > 0.4;
      if (isOlive) {
        const geo = new THREE.TorusGeometry(0.07, 0.024, 8, 14);
        const mat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.35 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        return { mesh, shape: new CANNON.Sphere(0.075), mass: 0.04 };
      }
      const geo = new THREE.SphereGeometry(0.08, 8, 6);
      geo.scale(1.4, 0.25, 0.9);
      const mat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      return { mesh, shape: new CANNON.Sphere(0.06), mass: 0.03 };
    }

    if (preset === 'lavacake') {
      const geo = new THREE.SphereGeometry(0.065, 8, 8);
      const mat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.4 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      return { mesh, shape: new CANNON.Sphere(0.065), mass: 0.04 };
    }

    if (preset === 'momos') {
      // Chili flake / scallion ring
      const geo = new THREE.BoxGeometry(0.07, 0.03, 0.07);
      const mat = new THREE.MeshStandardMaterial({
        color: Math.random() > 0.5 ? 0xdc2626 : 0x22c55e,
        roughness: 0.45,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      return { mesh, shape: new CANNON.Box(new CANNON.Vec3(0.035, 0.015, 0.035)), mass: 0.03 };
    }

    // Burger / Biryani default: sesame / crispy birista bits
    const geo = new THREE.SphereGeometry(0.055, 8, 6);
    geo.scale(1.3, 0.55, 0.8);
    const mat = new THREE.MeshStandardMaterial({
      color: preset === 'biryani' ? 0x92400e : 0xfde68a,
      roughness: 0.52,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return { mesh, shape: new CANNON.Sphere(0.05), mass: 0.03 };
  }

  public step(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.world.step(1 / 60, dt, 3);

    // Update wobble spring-damper
    if (this.wobbleAmplitude > 0.001) {
      this.wobbleTime += dt;
      this.wobbleAmplitude *= Math.pow(0.08, dt);
    } else {
      this.wobbleAmplitude = 0;
    }

    const wobbleWave = Math.sin(this.wobbleTime * 22) * this.wobbleAmplitude;

    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];
      if (this.exploded) {
        const targetY = layer.restY + layer.explodeOffset;
        layer.body.position.y += (targetY - layer.body.position.y) * Math.min(1, dt * 8.5);
        layer.body.velocity.set(0, 0, 0);
      } else {
        // Keep physics layers anchored smoothly to their exact rest plane (no sinking/drift)
        if (layer.body.position.y < layer.restY) {
          layer.body.position.y = layer.restY;
          if (layer.body.velocity.y < 0) {
            layer.body.velocity.y *= -0.22;
            if (Math.abs(layer.body.velocity.y) < 0.08) {
              layer.body.velocity.y = 0;
            }
          }
        }
        // Subtle gentle spring-back horizontally
        layer.body.position.x += (layer.restX - layer.body.position.x) * Math.min(1, dt * 10);
        layer.body.position.z += (layer.restZ - layer.body.position.z) * Math.min(1, dt * 10);
      }

      const layerFlex = (i + 1) / Math.max(1, this.layers.length);
      const wx = this.wobbleDir.x * wobbleWave * layerFlex * 0.55;
      const wz = this.wobbleDir.y * wobbleWave * layerFlex * 0.55;
      const tilt = wobbleWave * layerFlex * 0.4;

      layer.mesh.position.set(layer.body.position.x + wx, layer.body.position.y, layer.body.position.z + wz);
      layer.mesh.rotation.x = tilt * this.wobbleDir.y;
      layer.mesh.rotation.z = -tilt * this.wobbleDir.x;
    }

    for (const g of this.garnishes) {
      g.mesh.position.set(g.body.position.x, g.body.position.y, g.body.position.z);
      g.mesh.quaternion.set(
        g.body.quaternion.x,
        g.body.quaternion.y,
        g.body.quaternion.z,
        g.body.quaternion.w
      );
    }
  }

  public dispose(): void {
    for (const g of this.garnishes) {
      g.mesh.geometry.dispose();
      (g.mesh.material as THREE.Material).dispose();
    }
    this.garnishes.length = 0;
    this.layers.length = 0;
  }
}
