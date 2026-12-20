import * as THREE from 'three';

export interface MaterialTextureSet {
  map: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function toTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function rand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createWalnutTableTextures(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(512);
  const [b, bctx] = makeCanvas(512);
  const r = rand(101);

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#1a1410');
  grad.addColorStop(0.5, '#241b15');
  grad.addColorStop(1, '#19130f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 160; i++) {
    const y = r() * 512;
    const h = 1 + r() * 4;
    const shade = 20 + Math.floor(r() * 28);
    ctx.strokeStyle = `rgba(${shade + 12}, ${shade + 4}, ${shade - 4}, ${0.25 + r() * 0.35})`;
    ctx.lineWidth = h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 64) {
      ctx.lineTo(x, y + Math.sin(x * 0.015 + i * 0.4) * (2 + r() * 4));
    }
    ctx.stroke();

    const bv = 100 + Math.floor(r() * 55);
    bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bctx.lineWidth = h * 0.8;
    bctx.stroke();
  }

  return {
    map: toTexture(c, 2, 2, true),
    bumpMap: toTexture(b, 2, 2, false),
  };
}

export function createBriocheBunTextures(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const r = rand(202);

  const grad = ctx.createRadialGradient(128, 110, 15, 128, 128, 140);
  grad.addColorStop(0, '#dc8a35');
  grad.addColorStop(0.55, '#c46c22');
  grad.addColorStop(1, '#8c4412');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const rad = 0.8 + r() * 2.2;
    ctx.fillStyle = r() > 0.5 ? 'rgba(245,190,110,0.16)' : 'rgba(92,42,10,0.2)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    const bv = r() > 0.5 ? 165 : 90;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bctx.beginPath();
    bctx.arc(x, y, rad, 0, Math.PI * 2);
    bctx.fill();
  }

  return {
    map: toTexture(c, 1, 1, true),
    bumpMap: toTexture(b, 1, 1, false),
  };
}

export function createPattyTextures(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const r = rand(303);

  ctx.fillStyle = '#472517';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const rad = 1 + r() * 3.5;
    const dark = r() > 0.45;
    ctx.fillStyle = dark ? 'rgba(38,16,10,0.55)' : 'rgba(115,62,36,0.45)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    const bv = dark ? 60 : 185;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.45)`;
    bctx.beginPath();
    bctx.arc(x, y, rad, 0, Math.PI * 2);
    bctx.fill();
  }

  // Grill char stripes
  ctx.strokeStyle = 'rgba(20, 9, 5, 0.72)';
  ctx.lineWidth = 10;
  for (let i = -2; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 44);
    ctx.lineTo(256, i * 44 - 55);
    ctx.stroke();
  }

  return {
    map: toTexture(c, 1, 1, true),
    bumpMap: toTexture(b, 1, 1, false),
  };
}

export function createPizzaCrustTextures(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const r = rand(404);

  ctx.fillStyle = '#d49a5a';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 256, 256);

  // Blistered char spots
  for (let i = 0; i < 85; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const rad = 4 + r() * 11;
    const isChar = r() > 0.55;
    ctx.fillStyle = isChar ? 'rgba(42,24,12,0.52)' : 'rgba(232,190,126,0.4)';
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * (0.6 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const bv = isChar ? 210 : 110;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.45)`;
    bctx.beginPath();
    bctx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
    bctx.fill();
  }

  return {
    map: toTexture(c, 2, 1, true),
    bumpMap: toTexture(b, 2, 1, false),
  };
}

export function createMarinaraTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  const r = rand(412);
  ctx.fillStyle = '#b42318';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const rad = 2 + r() * 6;
    ctx.fillStyle = r() > 0.35 ? 'rgba(210,48,30,0.45)' : 'rgba(130,22,12,0.5)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny oregano flecks
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = 'rgba(35,68,26,0.65)';
    ctx.fillRect(r() * 256, r() * 256, 2.5, 1.5);
  }
  return toTexture(c, 1, 1, true);
}

export function createSaffronRiceTextures(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const r = rand(505);

  ctx.fillStyle = '#e7cf98';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, 256, 256);

  const palette = ['#fff7e6', '#f5e1ad', '#f4b43f', '#e59a24', '#d97706', '#fef3c7'];
  for (let i = 0; i < 1100; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const angle = r() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = palette[Math.floor(r() * palette.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.8, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    bctx.save();
    bctx.translate(x, y);
    bctx.rotate(angle);
    bctx.fillStyle = r() > 0.4 ? '#d8d8d8' : '#a8a8a8';
    bctx.beginPath();
    bctx.ellipse(0, 0, 4.5, 1.4, 0, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }

  return {
    map: toTexture(c, 2, 2, true),
    bumpMap: toTexture(b, 2, 2, false),
  };
}

export function createTerracottaTexture(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const r = rand(555);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#b55635');
  grad.addColorStop(0.5, '#9d4327');
  grad.addColorStop(1, '#7a2f1a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Subtle wheel-thrown rings
  for (let y = 0; y < 256; y += 6) {
    const shade = r() > 0.5 ? 'rgba(255,205,175,0.08)' : 'rgba(40,12,6,0.12)';
    ctx.fillStyle = shade;
    ctx.fillRect(0, y, 256, 2);
    bctx.fillStyle = r() > 0.5 ? '#969696' : '#6e6e6e';
    bctx.fillRect(0, y, 256, 2);
  }

  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = 'rgba(60,22,12,0.18)';
    ctx.fillRect(r() * 256, r() * 256, 2, 2);
  }

  return {
    map: toTexture(c, 1, 1, true),
    bumpMap: toTexture(b, 1, 1, false),
  };
}

export function createFryTexture(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(128);
  const [b, bctx] = makeCanvas(128);
  const r = rand(606);

  ctx.fillStyle = '#e5a93c';
  ctx.fillRect(0, 0, 128, 128);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);

  for (let i = 0; i < 250; i++) {
    const x = r() * 128;
    const y = r() * 128;
    ctx.fillStyle = r() > 0.65 ? 'rgba(180,83,9,0.38)' : 'rgba(253,224,71,0.32)';
    ctx.fillRect(x, y, 2 + r() * 4, 2 + r() * 3);
    bctx.fillStyle = r() > 0.5 ? '#b4b4b4' : '#5e5e5e';
    bctx.fillRect(x, y, 3, 2);
  }

  // Salt & chili masala specks
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.75)' : 'rgba(185,28,28,0.65)';
    ctx.fillRect(r() * 128, r() * 128, 1.8, 1.8);
  }

  return {
    map: toTexture(c, 1, 1, true),
    bumpMap: toTexture(b, 1, 1, false),
  };
}

export function createPaneerCharTexture(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const r = rand(707);

  ctx.fillStyle = '#d95326';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#858585';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 380; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const rad = 2 + r() * 7;
    const char = r() > 0.72;
    ctx.fillStyle = char
      ? 'rgba(30,15,10,0.62)'
      : r() > 0.5
        ? 'rgba(249,115,22,0.45)'
        : 'rgba(185,28,28,0.4)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    bctx.fillStyle = char ? '#d0d0d0' : '#656565';
    bctx.beginPath();
    bctx.arc(x, y, rad * 0.6, 0, Math.PI * 2);
    bctx.fill();
  }

  return {
    map: toTexture(c, 1, 1, true),
    bumpMap: toTexture(b, 1, 1, false),
  };
}

export function createSlateBoardTexture(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const r = rand(755);

  ctx.fillStyle = '#242933';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(70,80,95,0.2)' : 'rgba(18,22,28,0.25)';
    ctx.fillRect(r() * 256, r() * 256, 12 + r() * 38, 2 + r() * 12);
    bctx.fillStyle = r() > 0.5 ? '#969696' : '#6a6a6a';
    bctx.fillRect(r() * 256, r() * 256, 18, 6);
  }

  return {
    map: toTexture(c, 1, 1, true),
    bumpMap: toTexture(b, 1, 1, false),
  };
}

export function createBambooTexture(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const r = rand(808);

  ctx.fillStyle = '#c9a36b';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 6) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(155,112,56,0.3)' : 'rgba(232,202,148,0.25)';
    ctx.fillRect(x, 0, 3, 256);
    bctx.fillStyle = x % 12 === 0 ? '#a8a8a8' : '#626262';
    bctx.fillRect(x, 0, 3, 256);
  }

  return {
    map: toTexture(c, 2, 1, true),
    bumpMap: toTexture(b, 2, 1, false),
  };
}

export function createChocolateSpongeTextures(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const r = rand(909);

  ctx.fillStyle = '#2d1a14';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 800; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const rad = 1 + r() * 2.8;
    ctx.fillStyle = r() > 0.45 ? 'rgba(20,10,7,0.6)' : 'rgba(72,42,30,0.5)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    bctx.fillStyle = r() > 0.5 ? '#c0c0c0' : '#404040';
    bctx.beginPath();
    bctx.arc(x, y, rad, 0, Math.PI * 2);
    bctx.fill();
  }

  return {
    map: toTexture(c, 1, 1, true),
    bumpMap: toTexture(b, 1, 1, false),
  };
}

export function createCondensationBumpTexture(): THREE.CanvasTexture {
  const [b, bctx] = makeCanvas(256);
  const r = rand(999);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 240; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const rad = 1 + r() * 3.5;
    const grad = bctx.createRadialGradient(x, y, 0.2, x, y, rad);
    grad.addColorStop(0, '#f5f5f5');
    grad.addColorStop(1, '#808080');
    bctx.fillStyle = grad;
    bctx.beginPath();
    bctx.arc(x, y, rad, 0, Math.PI * 2);
    bctx.fill();
  }
  return toTexture(b, 2, 1, false);
}

export function createSoftSmokeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255, 250, 244, 0.55)');
  grad.addColorStop(0.5, 'rgba(245, 238, 228, 0.22)');
  grad.addColorStop(1, 'rgba(245, 238, 228, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(c, 1, 1, true);
}

export function createParchmentTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  const r = rand(650);
  ctx.fillStyle = '#eadec9';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(180, 130, 82, 0.28)';
  ctx.lineWidth = 2;
  for (let i = -256; i < 512; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + 256, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = 'rgba(160,120,70,0.08)';
    ctx.fillRect(r() * 256, r() * 256, 8, 8);
  }
  return toTexture(c, 1, 1, true);
}

export function createSwirlShakeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#5c3322');
  grad.addColorStop(0.35, '#7c4d35');
  grad.addColorStop(0.7, '#3d2015');
  grad.addColorStop(1, '#26120b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Cream swirl ribbons
  ctx.strokeStyle = 'rgba(244, 224, 198, 0.55)';
  ctx.lineWidth = 14;
  for (let i = 0; i < 5; i++) {
    const baseY = 30 + i * 48;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 8) {
      const y = baseY + Math.sin(x * 0.04 + i) * 14;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return toTexture(c, 1, 1, true);
}

export function createWoodPeelTexture(): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const r = rand(444);

  ctx.fillStyle = '#8b5e34';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 90; i++) {
    const y = r() * 256;
    ctx.strokeStyle = r() > 0.5 ? 'rgba(65,38,16,0.35)' : 'rgba(175,128,82,0.28)';
    ctx.lineWidth = 1 + r() * 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + (r() - 0.5) * 12);
    ctx.stroke();

    bctx.strokeStyle = r() > 0.5 ? '#9f9f9f' : '#656565';
    bctx.stroke();
  }

  return {
    map: toTexture(c, 1, 1, true),
    bumpMap: toTexture(b, 1, 1, false),
  };
}

export function createStripedStrawTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 16;
  for (let i = -128; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }
  return toTexture(c, 1, 3, true);
}
