import * as THREE from 'three';

/**
 * Shared glazed stoneware plate built with LatheGeometry:
 * outer foot ring, flat inner well, beveled upward rim.
 */
export function createStonewarePlate(options?: {
  radius?: number;
  rimHeight?: number;
  color?: number;
  rimColor?: number;
}): THREE.Group {
  const radius = options?.radius ?? 1.72;
  const rimHeight = options?.rimHeight ?? 0.24;
  const color = options?.color ?? 0xe7e2d8;
  const rimColor = options?.rimColor ?? 0xb8aa94;

  const group = new THREE.Group();

  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 0.62, 0),
    new THREE.Vector2(radius * 0.66, 0.05),
    new THREE.Vector2(radius * 0.72, 0.05),
    new THREE.Vector2(radius * 0.88, rimHeight * 0.45),
    new THREE.Vector2(radius, rimHeight),
    new THREE.Vector2(radius - 0.06, rimHeight + 0.02),
    new THREE.Vector2(radius * 0.72, 0.11),
    new THREE.Vector2(0, 0.1),
  ];

  const geo = new THREE.LatheGeometry(pts, 48);
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.2,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
  });

  const plate = new THREE.Mesh(geo, mat);
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);

  // Subtle decorative stoneware lip ring
  const ringGeo = new THREE.TorusGeometry(radius - 0.03, 0.022, 10, 48);
  const ringMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.42,
    metalness: 0.08,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = rimHeight + 0.01;
  group.add(ring);

  return group;
}

/**
 * Small ceramic sauce bowl / katori built via LatheGeometry.
 */
export function createSauceKatori(
  sauceColor: number,
  radius = 0.42,
  height = 0.28,
  bowlColor = 0xf1ece2
): THREE.Group {
  const group = new THREE.Group();
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 0.58, 0),
    new THREE.Vector2(radius * 0.85, height * 0.42),
    new THREE.Vector2(radius, height),
    new THREE.Vector2(radius - 0.045, height),
    new THREE.Vector2(radius * 0.78, height * 0.45),
    new THREE.Vector2(radius * 0.5, 0.05),
    new THREE.Vector2(0, 0.05),
  ];

  const bowl = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 32),
    new THREE.MeshPhysicalMaterial({
      color: bowlColor,
      roughness: 0.22,
      clearcoat: 0.65,
    })
  );
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  group.add(bowl);

  const sauceGeo = new THREE.SphereGeometry(radius * 0.84, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
  sauceGeo.scale(1, 0.18, 1);
  const sauce = new THREE.Mesh(
    sauceGeo,
    new THREE.MeshPhysicalMaterial({
      color: sauceColor,
      roughness: 0.1,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    })
  );
  sauce.position.y = height * 0.76;
  group.add(sauce);

  return group;
}

export function createContactShadowPlane(radius = 2.0): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 120);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.005;
  return mesh;
}
