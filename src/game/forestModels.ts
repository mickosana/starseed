import * as THREE from 'three';
import { CritterInfo } from './types';

export interface HeroRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tail: THREE.Object3D;
  leafSprout: THREE.Group;
  grabAura: THREE.Mesh;
  shadowPlane: THREE.Mesh;
}

let cachedGlowSpriteTex: THREE.CanvasTexture | null = null;
export function createGlowSpriteTexture(): THREE.CanvasTexture {
  if (cachedGlowSpriteTex) return cachedGlowSpriteTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 252, 220, 1)');
    grad.addColorStop(0.28, 'rgba(253, 224, 71, 0.78)');
    grad.addColorStop(0.65, 'rgba(245, 158, 11, 0.22)');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedGlowSpriteTex = tex;
  return tex;
}

let cachedSunbeamTex: THREE.CanvasTexture | null = null;
export function createSunbeamTexture(): THREE.CanvasTexture {
  if (cachedSunbeamTex) return cachedSunbeamTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const vert = ctx.createLinearGradient(0, 0, 0, 256);
    vert.addColorStop(0, 'rgba(254, 249, 195, 0.42)');
    vert.addColorStop(0.5, 'rgba(254, 240, 138, 0.18)');
    vert.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = vert;
    ctx.fillRect(0, 0, 128, 256);

    // Soft horizontal bell fade so edges never look sharp
    ctx.globalCompositeOperation = 'destination-in';
    const horiz = ctx.createLinearGradient(0, 0, 128, 0);
    horiz.addColorStop(0, 'rgba(255,255,255,0)');
    horiz.addColorStop(0.28, 'rgba(255,255,255,0.85)');
    horiz.addColorStop(0.5, 'rgba(255,255,255,1)');
    horiz.addColorStop(0.72, 'rgba(255,255,255,0.85)');
    horiz.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = horiz;
    ctx.fillRect(0, 0, 128, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSunbeamTex = tex;
  return tex;
}

export function createForestSkyTexture(biomeMod: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    if (biomeMod === 3) {
      // Starlight twilight grove
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.45, '#1e293b');
      grad.addColorStop(0.76, '#1e4d40');
      grad.addColorStop(1, '#113026');
    } else if (biomeMod === 2) {
      // Emerald mist glen
      grad.addColorStop(0, '#0b3b2e');
      grad.addColorStop(0.42, '#1a6650');
      grad.addColorStop(0.74, '#6ee7b7');
      grad.addColorStop(1, '#265843');
    } else {
      // Golden sunlit storybook forest
      grad.addColorStop(0, '#134e3a');
      grad.addColorStop(0.36, '#27724c');
      grad.addColorStop(0.66, '#a3e635');
      grad.addColorStop(0.78, '#fef08a');
      grad.addColorStop(1, '#2e6f40');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Warm sun bloom off-center through the canopy
    const sunGrad = ctx.createRadialGradient(178, 138, 6, 178, 138, 110);
    sunGrad.addColorStop(0, biomeMod === 3 ? 'rgba(186, 230, 253, 0.55)' : 'rgba(254, 249, 195, 0.68)');
    sunGrad.addColorStop(0.45, biomeMod === 3 ? 'rgba(56, 189, 248, 0.18)' : 'rgba(253, 224, 71, 0.22)');
    sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedBarkTex: THREE.CanvasTexture | null = null;
export function createBarkTexture(): THREE.CanvasTexture {
  if (cachedBarkTex) return cachedBarkTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5a3822';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 95; i++) {
      const x = (i * 29) % 256;
      const w = 3 + (i % 6);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(42, 23, 12, 0.45)' : 'rgba(125, 82, 52, 0.35)';
      ctx.fillRect(x, 0, w, 256);
    }
    // Subtle moss flecks on lower bark
    for (let i = 0; i < 45; i++) {
      const x = (i * 53) % 256;
      const y = 140 + ((i * 37) % 116);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
      ctx.beginPath();
      ctx.arc(x, y, 5 + (i % 7), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cachedBarkTex = tex;
  return tex;
}

let cachedStoneRuneTex: THREE.CanvasTexture | null = null;
function createStoneRuneTexture(): THREE.CanvasTexture {
  if (cachedStoneRuneTex) return cachedStoneRuneTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 256, 256);

    // Stone grain & moss patches
    for (let i = 0; i < 120; i++) {
      const x = (i * 47) % 256;
      const y = (i * 71) % 256;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(74, 222, 128, 0.32)' : 'rgba(30, 41, 59, 0.35)';
      ctx.beginPath();
      ctx.arc(x, y, 6 + (i % 10), 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing golden carved star & constellation lines
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(46, 56);
    ctx.lineTo(128, 128);
    ctx.lineTo(210, 62);
    ctx.moveTo(128, 128);
    ctx.lineTo(128, 206);
    ctx.stroke();

    for (const [sx, sy, r] of [
      [128, 128, 22],
      [46, 56, 8],
      [210, 62, 8],
      [128, 206, 9],
    ]) {
      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, r * 1.8);
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.5, '#facc15');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedStoneRuneTex = tex;
  return tex;
}

let cachedPortalVortexTex: THREE.CanvasTexture | null = null;
function createPortalVortexTexture(): THREE.CanvasTexture {
  if (cachedPortalVortexTex) return cachedPortalVortexTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
    bg.addColorStop(0, '#fef08a');
    bg.addColorStop(0.28, '#38bdf8');
    bg.addColorStop(0.65, '#1d4ed8');
    bg.addColorStop(0.9, '#0f172a');
    bg.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);

    // Spiral nebula arms
    for (let arm = 0; arm < 5; arm++) {
      ctx.beginPath();
      const baseAngle = (arm * Math.PI * 2) / 5;
      for (let t = 0; t <= 42; t++) {
        const frac = t / 42;
        const r = frac * 116;
        const ang = baseAngle + frac * 4.2;
        const px = 128 + Math.cos(ang) * r;
        const py = 128 + Math.sin(ang) * r;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = arm % 2 === 0 ? 'rgba(254, 240, 138, 0.72)' : 'rgba(125, 211, 252, 0.65)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Cosmic sparkle dots
    for (let i = 0; i < 40; i++) {
      const a = i * 1.7;
      const r = 16 + ((i * 23) % 98);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 1.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedPortalVortexTex = tex;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(5, 20, 14, 0.6)');
    grad.addColorStop(0.55, 'rgba(5, 20, 14, 0.25)');
    grad.addColorStop(1, 'rgba(5, 20, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createForestGroundTexture(
  maxAnisotropy: number,
  trailLength = 320
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich forest moss base with deeper emerald edges
    const floorGrad = ctx.createLinearGradient(0, 0, 512, 0);
    floorGrad.addColorStop(0, '#163f28');
    floorGrad.addColorStop(0.24, '#245b38');
    floorGrad.addColorStop(0.5, '#2f6f44');
    floorGrad.addColorStop(0.76, '#245b38');
    floorGrad.addColorStop(1, '#163f28');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Sunlit moss dapples & emerald clover tufts
    for (let i = 0; i < 650; i++) {
      const x = (Math.sin(i * 19.7) * 0.5 + 0.5) * 512;
      const y = (Math.cos(i * 43.3) * 0.5 + 0.5) * 512;
      const r = 4 + (i % 10);
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(134, 239, 172, 0.16)'
          : i % 2 === 0
            ? 'rgba(74, 222, 128, 0.14)'
            : 'rgba(15, 65, 36, 0.24)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center warm sunlit woodland dirt trail
    const trailGrad = ctx.createLinearGradient(115, 0, 397, 0);
    trailGrad.addColorStop(0, 'rgba(161, 114, 62, 0)');
    trailGrad.addColorStop(0.18, 'rgba(173, 124, 68, 0.88)');
    trailGrad.addColorStop(0.5, 'rgba(222, 178, 114, 0.96)');
    trailGrad.addColorStop(0.82, 'rgba(173, 124, 68, 0.88)');
    trailGrad.addColorStop(1, 'rgba(161, 114, 62, 0)');
    ctx.fillStyle = trailGrad;
    ctx.fillRect(110, 0, 292, 512);

    // Mossy stepping stones embedded neatly along the trail (like the storybook promo path)
    for (let row = 0; row < 8; row++) {
      const sy = 32 + row * 64;
      const sx = 256 + Math.sin(row * 1.45) * 34;
      ctx.fillStyle = 'rgba(100, 116, 139, 0.36)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, 22, 14, (row % 3) * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 20, 12, (row % 3) * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Golden sun flecks & tiny woodland flowers along trail borders
    for (let i = 0; i < 90; i++) {
      const side = i % 2 === 0 ? 128 + ((i * 23) % 45) : 338 + ((i * 29) % 45);
      const py = (i * 89) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(253, 224, 71, 0.48)' : 'rgba(147, 197, 253, 0.48)';
      ctx.beginPath();
      ctx.arc(side, py, 2.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, Math.max(24, Math.round((trailLength + 60) / 8.5)));
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  return tex;
}

export function createHeroExplorer(shadowTex: THREE.CanvasTexture): HeroRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.58,
    metalness: 0.04,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.68,
    metalness: 0.02,
  });
  const innerEarMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    roughness: 0.72,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.42,
    metalness: 0.05,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.78,
    metalness: 0.08,
  });
  const buckleMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.85,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.15,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cheekMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.65,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    roughness: 0.35,
    emissive: 0x15803d,
    emissiveIntensity: 0.22,
  });

  // Torso jacket (primary silhouette)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.34, 8, 16), orangeMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Belly cream patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), creamMat);
  belly.position.set(0, 0.68, -0.14);
  belly.scale.set(1, 1.15, 0.7);
  bodyGroup.add(belly);

  // Cute Explorer Leather Backpack + Rolled Map Scroll (matches promo fox!)
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.22), leatherMat);
  pack.position.set(0, 0.78, 0.32);
  pack.castShadow = true;
  bodyGroup.add(pack);

  const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.24), leatherMat);
  packFlap.position.set(0, 0.91, 0.32);
  bodyGroup.add(packFlap);

  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), buckleMat);
  clasp.position.set(0, 0.82, 0.44);
  bodyGroup.add(clasp);

  const mapRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.44, 10), creamMat);
  mapRoll.rotation.z = Math.PI / 2 - 0.15;
  mapRoll.position.set(0, 0.99, 0.31);
  bodyGroup.add(mapRoll);

  // Explorer scarf collar + trailing tail ribbon
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.085, 10, 20), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.03;
  scarf.castShadow = true;
  bodyGroup.add(scarf);

  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.38), scarfMat);
  ribbon.position.set(0.14, 0.98, 0.28);
  ribbon.rotation.set(-0.25, 0.25, 0);
  bodyGroup.add(ribbon);

  // Sculpted Fluffy White-Tipped Fox Tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.52, 0.3);
  tail.rotation.x = Math.PI * 0.34;
  const tailBase = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), orangeMat);
  tailBase.scale.set(0.9, 1.7, 0.9);
  tailBase.position.y = 0.24;
  tailBase.castShadow = true;
  tail.add(tailBase);
  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 12), creamMat);
  tailTip.position.y = 0.56;
  tail.add(tailTip);
  bodyGroup.add(tail);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.32, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 16), orangeMat);
  head.castShadow = true;
  headGroup.add(head);

  // Cream cheek tufts & muzzle
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), creamMat);
  muzzle.position.set(0, -0.08, -0.22);
  muzzle.scale.set(1.22, 0.8, 0.9);
  headGroup.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), eyeMat);
  nose.position.set(0, -0.03, -0.41);
  headGroup.add(nose);

  // Expressive Eyes with white sclera & catchlight sparkles
  const makeEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.13, 0.05, -0.31);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), creamMat);
    sclera.scale.set(0.95, 1.1, 0.6);
    eyeGroup.add(sclera);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), eyeMat);
    pupil.position.set(0, 0, -0.025);
    eyeGroup.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), glintMat);
    glint.position.set(0.018, 0.02, -0.068);
    eyeGroup.add(glint);
    headGroup.add(eyeGroup);
  };
  makeEye(-1);
  makeEye(1);

  // Rosy storybook cheek blushes
  const blushGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const blushL = new THREE.Mesh(blushGeo, cheekMat);
  blushL.position.set(-0.22, -0.05, -0.25);
  blushL.scale.set(1.1, 0.65, 0.5);
  headGroup.add(blushL);

  const blushR = new THREE.Mesh(blushGeo, cheekMat);
  blushR.position.set(0.22, -0.05, -0.25);
  blushR.scale.set(1.1, 0.65, 0.5);
  headGroup.add(blushR);

  // Twin Fox Ears with bright warm inner-ear depth
  const earGeo = new THREE.ConeGeometry(0.14, 0.34, 10);
  const innerEarGeo = new THREE.ConeGeometry(0.08, 0.22, 8);
  for (const side of [-1, 1] as const) {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.22, 0.3, 0.01);
    earGroup.rotation.z = -side * 0.3;
    const outer = new THREE.Mesh(earGeo, orangeMat);
    outer.castShadow = true;
    earGroup.add(outer);
    const inner = new THREE.Mesh(innerEarGeo, innerEarMat);
    inner.position.set(0, -0.02, -0.045);
    earGroup.add(inner);
    headGroup.add(earGroup);
  }

  // Twin Sprout Leaf Crest on top of head (exact match to promo fox!)
  const leafSprout = new THREE.Group();
  leafSprout.position.set(0, 0.35, 0);
  headGroup.add(leafSprout);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.2, 8), leafMat);
  stem.position.y = 0.08;
  leafSprout.add(stem);

  const leafBladeGeo = new THREE.SphereGeometry(0.13, 10, 8);
  const bladeR = new THREE.Mesh(leafBladeGeo, leafMat);
  bladeR.scale.set(1.35, 0.32, 0.72);
  bladeR.position.set(0.11, 0.2, 0);
  bladeR.rotation.z = 0.42;
  leafSprout.add(bladeR);

  const bladeL = new THREE.Mesh(leafBladeGeo, leafMat);
  bladeL.scale.set(1.05, 0.28, 0.64);
  bladeL.position.set(-0.09, 0.18, 0);
  bladeL.rotation.z = -0.45;
  leafSprout.add(bladeL);

  // Articulated Arms (pivot at shoulder)
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.36, 0.9, 0);
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.24, 6, 10), orangeMat);
    armMesh.position.y = -0.16;
    armMesh.castShadow = true;
    pivot.add(armMesh);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), creamMat);
    paw.position.y = -0.32;
    pivot.add(paw);
    bodyGroup.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Articulated Legs (pivot at hip, boots touch y=0)
  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 0.44, 0);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 6, 10), orangeMat);
    legMesh.position.y = -0.18;
    legMesh.castShadow = true;
    pivot.add(legMesh);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.26), leatherMat);
    boot.position.set(0, -0.37, -0.04);
    boot.castShadow = true;
    pivot.add(boot);
    bodyGroup.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Glowing Magic Grab Aura Ring (appears when grabbing!)
  const grabAura = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.06, 10, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
    })
  );
  grabAura.rotation.x = Math.PI / 2;
  grabAura.position.y = 0.75;
  root.add(grabAura);

  // Ground contact shadow plane
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.35),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tail,
    leafSprout,
    grabAura,
    shadowPlane,
  };
}

let logAssets: {
  barkMat: THREE.MeshStandardMaterial;
  endMat: THREE.MeshStandardMaterial;
  mossMat: THREE.MeshStandardMaterial;
  sproutMat: THREE.MeshStandardMaterial;
  logGeo: THREE.CylinderGeometry;
  capGeo: THREE.CircleGeometry;
  mossGeo1: THREE.SphereGeometry;
  mossGeo2: THREE.SphereGeometry;
  sproutGeo: THREE.ConeGeometry;
} | null = null;

export function createFallenLogObstacle(): THREE.Group {
  if (!logAssets) {
    const barkTex = createBarkTexture();
    logAssets = {
      barkMat: new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.88, metalness: 0.02 }),
      endMat: new THREE.MeshStandardMaterial({ color: 0xe2b077, roughness: 0.75, metalness: 0.02 }),
      mossMat: new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.62, metalness: 0.0 }),
      sproutMat: new THREE.MeshStandardMaterial({
        color: 0x86efac,
        roughness: 0.45,
        emissive: 0x166534,
        emissiveIntensity: 0.2,
      }),
      logGeo: new THREE.CylinderGeometry(0.42, 0.46, 2.38, 12),
      capGeo: new THREE.CircleGeometry(0.4, 12),
      mossGeo1: new THREE.SphereGeometry(0.3, 8, 6),
      mossGeo2: new THREE.SphereGeometry(0.24, 8, 6),
      sproutGeo: new THREE.ConeGeometry(0.08, 0.22, 5),
    };
  }
  const group = new THREE.Group();

  const log = new THREE.Mesh(logAssets.logGeo, logAssets.barkMat);
  log.rotation.z = Math.PI / 2;
  log.position.y = 0.42;
  log.castShadow = true;
  log.receiveShadow = true;
  group.add(log);

  const leftCap = new THREE.Mesh(logAssets.capGeo, logAssets.endMat);
  leftCap.rotation.y = -Math.PI / 2;
  leftCap.position.set(-1.19, 0.42, 0);
  group.add(leftCap);

  const rightCap = new THREE.Mesh(logAssets.capGeo, logAssets.endMat);
  rightCap.rotation.y = Math.PI / 2;
  rightCap.position.set(1.19, 0.42, 0);
  group.add(rightCap);

  const moss1 = new THREE.Mesh(logAssets.mossGeo1, logAssets.mossMat);
  moss1.scale.set(1.65, 0.42, 0.92);
  moss1.position.set(-0.42, 0.82, 0.05);
  group.add(moss1);

  const moss2 = new THREE.Mesh(logAssets.mossGeo2, logAssets.mossMat);
  moss2.scale.set(1.35, 0.42, 0.82);
  moss2.position.set(0.48, 0.81, -0.04);
  group.add(moss2);

  // Cute tiny sprout tuft growing on the mossy log
  const sprout = new THREE.Mesh(logAssets.sproutGeo, logAssets.sproutMat);
  sprout.position.set(-0.32, 0.94, 0.08);
  sprout.rotation.z = -0.22;
  group.add(sprout);

  return group;
}

let boulderAssets: {
  stoneMat: THREE.MeshStandardMaterial;
  mossMat: THREE.MeshStandardMaterial;
  blossomMat: THREE.MeshStandardMaterial;
  mainGeo: THREE.DodecahedronGeometry;
  sideGeo: THREE.DodecahedronGeometry;
  capGeo: THREE.SphereGeometry;
  blossomGeo: THREE.SphereGeometry;
} | null = null;

export function createBoulderObstacle(): THREE.Group {
  if (!boulderAssets) {
    boulderAssets = {
      stoneMat: new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.85,
        metalness: 0.06,
        flatShading: true,
      }),
      mossMat: new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65, metalness: 0.0 }),
      blossomMat: new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.35,
        roughness: 0.4,
      }),
      mainGeo: new THREE.DodecahedronGeometry(0.68, 1),
      sideGeo: new THREE.DodecahedronGeometry(0.36, 0),
      capGeo: new THREE.SphereGeometry(0.44, 8, 6),
      blossomGeo: new THREE.SphereGeometry(0.08, 6, 6),
    };
  }
  const group = new THREE.Group();

  const mainRock = new THREE.Mesh(boulderAssets.mainGeo, boulderAssets.stoneMat);
  mainRock.position.y = 0.54;
  mainRock.scale.set(1.2, 0.86, 1.0);
  mainRock.castShadow = true;
  mainRock.receiveShadow = true;
  group.add(mainRock);

  const sideRock = new THREE.Mesh(boulderAssets.sideGeo, boulderAssets.stoneMat);
  sideRock.position.set(0.55, 0.28, 0.22);
  group.add(sideRock);

  const mossCap = new THREE.Mesh(boulderAssets.capGeo, boulderAssets.mossMat);
  mossCap.position.set(-0.08, 0.98, 0);
  mossCap.scale.set(1.15, 0.32, 0.95);
  group.add(mossCap);

  const flower = new THREE.Mesh(boulderAssets.blossomGeo, boulderAssets.blossomMat);
  flower.position.set(-0.22, 1.12, 0.14);
  group.add(flower);

  return group;
}

let mushroomAssets: {
  stemMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  spotMat: THREE.MeshStandardMaterial;
  stemGeo: THREE.CylinderGeometry;
  capGeo: THREE.SphereGeometry;
  spotGeo: THREE.SphereGeometry;
} | null = null;

export function createBounceMushroom(): THREE.Group {
  if (!mushroomAssets) {
    mushroomAssets = {
      stemMat: new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.62 }),
      capMat: new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        roughness: 0.32,
        emissive: 0xbe123c,
        emissiveIntensity: 0.28,
      }),
      spotMat: new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        roughness: 0.35,
        emissive: 0xfef08a,
        emissiveIntensity: 0.45,
      }),
      stemGeo: new THREE.CylinderGeometry(0.24, 0.34, 0.48, 12),
      capGeo: new THREE.SphereGeometry(0.64, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      spotGeo: new THREE.SphereGeometry(0.11, 7, 6),
    };
  }
  const group = new THREE.Group();

  const stem = new THREE.Mesh(mushroomAssets.stemGeo, mushroomAssets.stemMat);
  stem.position.y = 0.24;
  group.add(stem);

  const cap = new THREE.Mesh(mushroomAssets.capGeo, mushroomAssets.capMat);
  cap.position.y = 0.42;
  cap.castShadow = true;
  group.add(cap);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + 0.4;
    const spot = new THREE.Mesh(mushroomAssets.spotGeo, mushroomAssets.spotMat);
    spot.position.set(Math.cos(ang) * 0.37, 0.7, Math.sin(ang) * 0.37);
    spot.scale.y = 0.5;
    group.add(spot);
  }

  return group;
}

let starberryAssets: {
  starGeo: THREE.ExtrudeGeometry;
  leafGeo: THREE.SphereGeometry;
  ringGeo: THREE.TorusGeometry;
  haloGeo: THREE.PlaneGeometry;
  starMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
} | null = null;

export function createStarberryCollectible(): THREE.Group {
  if (!starberryAssets) {
    const shape = new THREE.Shape();
    const outer = 0.39;
    const inner = 0.19;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const starGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    starGeo.center();

    starberryAssets = {
      starGeo,
      leafGeo: new THREE.SphereGeometry(0.11, 7, 6),
      ringGeo: new THREE.TorusGeometry(0.47, 0.025, 6, 16),
      haloGeo: new THREE.PlaneGeometry(1.15, 1.15),
      starMat: new THREE.MeshStandardMaterial({
        color: 0xfde047,
        roughness: 0.2,
        metalness: 0.55,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.58,
      }),
      leafMat: new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.42 }),
      ringMat: new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.55 }),
      haloMat: new THREE.MeshBasicMaterial({
        map: createGlowSpriteTexture(),
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    };
  }

  const group = new THREE.Group();
  const starMesh = new THREE.Mesh(starberryAssets.starGeo, starberryAssets.starMat);
  group.add(starMesh);

  const leaf = new THREE.Mesh(starberryAssets.leafGeo, starberryAssets.leafMat);
  leaf.position.set(0.08, 0.39, 0);
  leaf.scale.set(1.4, 0.45, 0.8);
  group.add(leaf);

  const ring = new THREE.Mesh(starberryAssets.ringGeo, starberryAssets.ringMat);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  const halo = new THREE.Mesh(starberryAssets.haloGeo, starberryAssets.haloMat);
  group.add(halo);

  return group;
}

let acornAssets: {
  nutGeo: THREE.SphereGeometry;
  capGeo: THREE.SphereGeometry;
  stemGeo: THREE.CylinderGeometry;
  nutMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
} | null = null;

export function createGoldenAcornCollectible(): THREE.Group {
  if (!acornAssets) {
    acornAssets = {
      nutGeo: new THREE.SphereGeometry(0.29, 12, 10),
      capGeo: new THREE.SphereGeometry(0.32, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      stemGeo: new THREE.CylinderGeometry(0.035, 0.04, 0.18, 6),
      nutMat: new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        metalness: 0.75,
        roughness: 0.18,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
      }),
      capMat: new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.7,
        metalness: 0.12,
      }),
    };
  }
  const group = new THREE.Group();

  const nut = new THREE.Mesh(acornAssets.nutGeo, acornAssets.nutMat);
  nut.scale.set(0.95, 1.25, 0.95);
  group.add(nut);

  const cap = new THREE.Mesh(acornAssets.capGeo, acornAssets.capMat);
  cap.position.y = 0.14;
  group.add(cap);

  const stem = new THREE.Mesh(acornAssets.stemGeo, acornAssets.capMat);
  stem.position.y = 0.44;
  group.add(stem);

  return group;
}

export function createStarGateAndCritter(critter: CritterInfo): THREE.Group {
  const group = new THREE.Group();

  const runeStoneMat = new THREE.MeshStandardMaterial({
    map: createStoneRuneTexture(),
    emissiveMap: createStoneRuneTexture(),
    emissive: 0xfde047,
    emissiveIntensity: 0.42,
    roughness: 0.78,
    metalness: 0.08,
  });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.68 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    metalness: 0.65,
    roughness: 0.22,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.55,
  });
  const portalMat = new THREE.MeshBasicMaterial({
    map: createPortalVortexTexture(),
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
  });

  // Sculpted Mossy Rune Stone Archway (matching the promo Star Gate!)
  const archBlocks: Array<[number, number, number, number]> = [
    [-2.25, 0.65, 0, 0.85],
    [2.25, 0.65, 0, 0.85],
    [-2.2, 1.85, 0, 0.82],
    [2.2, 1.85, 0, 0.82],
    [-1.95, 3.05, 0.25, 0.82],
    [1.95, 3.05, -0.25, 0.82],
    [-1.18, 4.02, 0.55, 0.84],
    [1.18, 4.02, -0.55, 0.84],
  ];
  const blockGeo = new THREE.BoxGeometry(0.92, 1.25, 0.88);
  for (const [bx, by, rotZ, scale] of archBlocks) {
    const stone = new THREE.Mesh(blockGeo, runeStoneMat);
    stone.position.set(bx, by, 0);
    stone.rotation.z = rotZ;
    stone.scale.setScalar(scale);
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Carved Crown Keystone Block with Glowing Golden Star Emblem
  const keystoneBlock = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.08, 0.96), runeStoneMat);
  keystoneBlock.position.set(0, 4.35, 0);
  keystoneBlock.castShadow = true;
  group.add(keystoneBlock);

  const starEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), goldMat);
  starEmblem.position.set(0, 4.42, 0.52);
  starEmblem.scale.set(1, 1, 0.45);
  group.add(starEmblem);

  // Lush moss cushions over top arch stones
  const mossPuffGeo = new THREE.SphereGeometry(0.42, 8, 6);
  for (const [mx, my] of [
    [-1.4, 4.4],
    [0, 4.9],
    [1.4, 4.4],
    [-2.35, 1.3],
    [2.35, 1.3],
  ]) {
    const puff = new THREE.Mesh(mossPuffGeo, mossMat);
    puff.position.set(mx, my, 0);
    puff.scale.set(1.3, 0.45, 1.0);
    group.add(puff);
  }

  // Swirling Cosmic Galaxy Portal Vortex inside arch
  const portal = new THREE.Mesh(new THREE.CircleGeometry(2.05, 28), portalMat);
  portal.position.set(0, 2.15, 0);
  portal.scale.set(0.92, 1.12, 1);
  portal.name = 'gatePortal';
  group.add(portal);

  // Mossy stepped stone pedestal right beyond portal
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.18, 0.36, 16),
    new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.72 })
  );
  pedestal.position.set(0, 0.18, -2.1);
  group.add(pedestal);

  // Cute Waiting Critter with Expressive Eyes & Rosy Cheeks
  const critterGroup = new THREE.Group();
  critterGroup.position.set(0, 0.36, -2.1);
  critterGroup.name = 'waitingCritter';

  const cMain = new THREE.MeshStandardMaterial({ color: critter.color, roughness: 0.56 });
  const cAccent = new THREE.MeshStandardMaterial({ color: critter.accentColor, roughness: 0.68 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.6 });

  const cBody = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), cMain);
  cBody.position.y = 0.46;
  cBody.castShadow = true;
  critterGroup.add(cBody);

  const cMuzzle = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), cAccent);
  cMuzzle.position.set(0, 0.42, 0.3);
  critterGroup.add(cMuzzle);

  const cEarL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), cMain);
  cEarL.position.set(-0.29, 0.86, 0);
  critterGroup.add(cEarL);

  const cEarR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), cMain);
  cEarR.position.set(0.29, 0.86, 0);
  critterGroup.add(cEarR);

  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), eyeMat);
    eye.position.set(side * 0.14, 0.54, 0.41);
    critterGroup.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), glintMat);
    glint.position.set(side * 0.14 + 0.02, 0.56, 0.465);
    critterGroup.add(glint);
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), blushMat);
    blush.position.set(side * 0.24, 0.45, 0.37);
    blush.scale.set(1.1, 0.6, 0.5);
    critterGroup.add(blush);
  }

  group.add(critterGroup);
  return group;
}

// ============================================================================
// WEATHER & CITY SCENARIO PROCEDURAL TEXTURES & 3D MODELS
// ============================================================================

let cachedMistTex: THREE.CanvasTexture | null = null;
export function createMistParticleTexture(): THREE.CanvasTexture {
  if (cachedMistTex) return cachedMistTex;
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(48, 48, 4, 48, 48, 46);
    grad.addColorStop(0, 'rgba(241, 245, 249, 0.72)');
    grad.addColorStop(0.42, 'rgba(203, 213, 225, 0.34)');
    grad.addColorStop(1, 'rgba(203, 213, 225, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 96, 96);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedMistTex = tex;
  return tex;
}

export function createCitySkyTexture(biomeMod: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    if (biomeMod === 3) {
      // Twilight neon skyline
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.45, '#1e293b');
      grad.addColorStop(0.78, '#334155');
      grad.addColorStop(1, '#1e293b');
    } else if (biomeMod === 2) {
      // Golden hour downtown sunset
      grad.addColorStop(0, '#1e3a5f');
      grad.addColorStop(0.45, '#3b6d9c');
      grad.addColorStop(0.75, '#f59e0b');
      grad.addColorStop(1, '#fde68a');
    } else {
      // Crisp bright metro morning sky
      grad.addColorStop(0, '#0c4a6e');
      grad.addColorStop(0.45, '#0284c7');
      grad.addColorStop(0.78, '#bae6fd');
      grad.addColorStop(1, '#e0f2fe');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const sunGrad = ctx.createRadialGradient(184, 134, 8, 184, 134, 96);
    sunGrad.addColorStop(
      0,
      biomeMod === 3 ? 'rgba(147, 197, 253, 0.5)' : 'rgba(254, 249, 195, 0.72)'
    );
    sunGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCityGroundTexture(
  maxAnisotropy: number,
  trailLength = 320
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Concrete city sidewalks extending outward from street curbs (world width 72m -> 14.22 px/m)
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 1024, 512);

    // Sidewalk slab expansion joints
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }
    for (let sx = 32; sx < 1024; sx += 44) {
      if (sx > 442 && sx < 582) continue;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, 512);
      ctx.stroke();
    }

    // Raised light-concrete curbs flanking the street at ~±4.1m (px 450 & 574)
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(446, 0, 8, 512);
    ctx.fillRect(570, 0, 8, 512);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fillRect(454, 0, 3, 512);
    ctx.fillRect(567, 0, 3, 512);

    // Smooth dark asphalt avenue between ±4.0m (px 454..570)
    const roadGrad = ctx.createLinearGradient(454, 0, 570, 0);
    roadGrad.addColorStop(0, '#1e293b');
    roadGrad.addColorStop(0.5, '#334155');
    roadGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(454, 0, 116, 512);

    // Subtle asphalt aggregate speckles
    for (let i = 0; i < 320; i++) {
      const rx = 456 + ((i * 29) % 112);
      const ry = (i * 73) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(rx, ry, 2, 3);
    }

    // White edge lines + dashed yellow dividers between the 3 lanes (x = ±1.28m -> px 494 & 530)
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.fillRect(458, 0, 3, 512);
    ctx.fillRect(563, 0, 3, 512);

    ctx.fillStyle = 'rgba(253, 224, 71, 0.92)';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(493, y, 3, 34);
      ctx.fillRect(528, y, 3, 34);
    }

    // Crisp white pedestrian crosswalk bars near tile seam
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    for (let cx = 466; cx <= 550; cx += 14) {
      ctx.fillRect(cx, 12, 8, 42);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, Math.max(24, Math.round((trailLength + 60) / 11)));
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  return tex;
}

let cachedFacadeTex: THREE.CanvasTexture | null = null;
export function createBuildingFacadeTexture(): THREE.CanvasTexture {
  if (cachedFacadeTex) return cachedFacadeTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, 256, 512);

    // Concrete horizontal floor spandrel stripes
    for (let row = 0; row < 16; row++) {
      const y = row * 32;
      ctx.fillStyle = row % 4 === 0 ? '#475569' : '#64748b';
      ctx.fillRect(0, y, 256, 6);

      // Lit & sky-tinted skyscraper windows
      for (let col = 0; col < 6; col++) {
        const wx = 14 + col * 39;
        const wy = y + 10;
        const seed = row * 17 + col * 31;
        const warmLit = seed % 5 === 0 || seed % 7 === 0;
        ctx.fillStyle = warmLit ? '#fef08a' : seed % 3 === 0 ? '#38bdf8' : '#0f172a';
        ctx.fillRect(wx, wy, 26, 17);
        ctx.fillStyle = warmLit ? 'rgba(255,255,255,0.45)' : 'rgba(186,230,253,0.28)';
        ctx.fillRect(wx + 2, wy + 2, 10, 5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  cachedFacadeTex = tex;
  return tex;
}

let cityBarrierAssets: {
  barGeo: THREE.BoxGeometry;
  legGeo: THREE.CylinderGeometry;
  coneGeo: THREE.ConeGeometry;
  stripeGeo: THREE.BoxGeometry;
  orangeMat: THREE.MeshStandardMaterial;
  whiteMat: THREE.MeshStandardMaterial;
  darkMat: THREE.MeshStandardMaterial;
} | null = null;

export function createCityBarrierObstacle(): THREE.Group {
  if (!cityBarrierAssets) {
    cityBarrierAssets = {
      barGeo: new THREE.BoxGeometry(2.25, 0.36, 0.24),
      legGeo: new THREE.CylinderGeometry(0.06, 0.08, 0.72, 8),
      coneGeo: new THREE.ConeGeometry(0.24, 0.56, 10),
      stripeGeo: new THREE.BoxGeometry(0.45, 0.37, 0.26),
      orangeMat: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 }),
      whiteMat: new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.35,
        emissive: 0xfef08a,
        emissiveIntensity: 0.12,
      }),
      darkMat: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }),
    };
  }
  const group = new THREE.Group();

  const bar = new THREE.Mesh(cityBarrierAssets.barGeo, cityBarrierAssets.orangeMat);
  bar.position.y = 0.62;
  bar.castShadow = true;
  group.add(bar);

  for (const sx of [-0.65, 0, 0.65]) {
    const stripe = new THREE.Mesh(cityBarrierAssets.stripeGeo, cityBarrierAssets.whiteMat);
    stripe.position.set(sx, 0.62, 0);
    group.add(stripe);
  }

  for (const lx of [-0.92, 0.92]) {
    const leg = new THREE.Mesh(cityBarrierAssets.legGeo, cityBarrierAssets.darkMat);
    leg.position.set(lx, 0.36, 0);
    leg.castShadow = true;
    group.add(leg);

    const cone = new THREE.Mesh(cityBarrierAssets.coneGeo, cityBarrierAssets.orangeMat);
    cone.position.set(lx, 0.28, 0.26);
    cone.castShadow = true;
    group.add(cone);
  }

  return group;
}

let cityCrateAssets: {
  crateGeo: THREE.BoxGeometry;
  trimGeo: THREE.BoxGeometry;
  beaconGeo: THREE.CylinderGeometry;
  crateMat: THREE.MeshStandardMaterial;
  frameMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
} | null = null;

export function createCityCrateObstacle(): THREE.Group {
  if (!cityCrateAssets) {
    cityCrateAssets = {
      crateGeo: new THREE.BoxGeometry(1.38, 0.94, 1.15),
      trimGeo: new THREE.BoxGeometry(1.46, 0.14, 1.23),
      beaconGeo: new THREE.CylinderGeometry(0.14, 0.16, 0.18, 10),
      crateMat: new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55, metalness: 0.25 }),
      frameMat: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.4 }),
      amberMat: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.5,
        roughness: 0.25,
      }),
    };
  }
  const group = new THREE.Group();

  const body = new THREE.Mesh(cityCrateAssets.crateGeo, cityCrateAssets.crateMat);
  body.position.y = 0.47;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const topRim = new THREE.Mesh(cityCrateAssets.trimGeo, cityCrateAssets.frameMat);
  topRim.position.y = 0.92;
  group.add(topRim);

  const botRim = new THREE.Mesh(cityCrateAssets.trimGeo, cityCrateAssets.frameMat);
  botRim.position.y = 0.07;
  group.add(botRim);

  const beacon = new THREE.Mesh(cityCrateAssets.beaconGeo, cityCrateAssets.amberMat);
  beacon.position.y = 1.06;
  group.add(beacon);

  return group;
}

let cityBounceAssets: {
  baseGeo: THREE.CylinderGeometry;
  ringGeo: THREE.TorusGeometry;
  padGeo: THREE.CylinderGeometry;
  baseMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  padMat: THREE.MeshStandardMaterial;
} | null = null;

export function createCityBouncePad(): THREE.Group {
  if (!cityBounceAssets) {
    cityBounceAssets = {
      baseGeo: new THREE.CylinderGeometry(0.76, 0.88, 0.24, 16),
      ringGeo: new THREE.TorusGeometry(0.68, 0.08, 8, 20),
      padGeo: new THREE.CylinderGeometry(0.58, 0.62, 0.18, 16),
      baseMat: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.5 }),
      ringMat: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }),
      padMat: new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.48,
        roughness: 0.25,
      }),
    };
  }
  const group = new THREE.Group();

  const base = new THREE.Mesh(cityBounceAssets.baseGeo, cityBounceAssets.baseMat);
  base.position.y = 0.12;
  group.add(base);

  const ring = new THREE.Mesh(cityBounceAssets.ringGeo, cityBounceAssets.ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.28;
  group.add(ring);

  const pad = new THREE.Mesh(cityBounceAssets.padGeo, cityBounceAssets.padMat);
  pad.position.y = 0.32;
  pad.castShadow = true;
  group.add(pad);

  return group;
}

export function createCityPlazaGateAndCritter(critter: CritterInfo): THREE.Group {
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.32,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    metalness: 0.68,
    roughness: 0.2,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.55,
  });
  const portalMat = new THREE.MeshBasicMaterial({
    map: createPortalVortexTexture(),
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
  });

  // Sleek steel & neon metro star archway pillars
  const pillarGeo = new THREE.BoxGeometry(0.68, 4.4, 0.72);
  const stripGeo = new THREE.BoxGeometry(0.16, 4.1, 0.78);
  for (const side of [-1, 1] as const) {
    const pillar = new THREE.Mesh(pillarGeo, steelMat);
    pillar.position.set(side * 2.25, 2.2, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const strip = new THREE.Mesh(stripGeo, neonMat);
    strip.position.set(side * 1.98, 2.15, 0);
    group.add(strip);
  }

  const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.72, 0.82), steelMat);
  headerBeam.position.set(0, 4.52, 0);
  headerBeam.castShadow = true;
  group.add(headerBeam);

  const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 0.88), neonMat);
  neonTrim.position.set(0, 4.18, 0);
  group.add(neonTrim);

  const starEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), goldMat);
  starEmblem.position.set(0, 4.56, 0.48);
  starEmblem.scale.set(1, 1, 0.45);
  group.add(starEmblem);

  // Cosmic Portal inside City Gate
  const portal = new THREE.Mesh(new THREE.CircleGeometry(1.98, 28), portalMat);
  portal.position.set(0, 2.15, 0);
  portal.scale.set(0.92, 1.08, 1);
  portal.name = 'gatePortal';
  group.add(portal);

  // Metro plaza pedestal & waiting critter
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.15, 0.34, 16),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.35 })
  );
  pedestal.position.set(0, 0.17, -2.1);
  group.add(pedestal);

  const critterGroup = new THREE.Group();
  critterGroup.position.set(0, 0.34, -2.1);
  critterGroup.name = 'waitingCritter';

  const cMain = new THREE.MeshStandardMaterial({ color: critter.color, roughness: 0.56 });
  const cAccent = new THREE.MeshStandardMaterial({ color: critter.accentColor, roughness: 0.68 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.6 });

  const cBody = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), cMain);
  cBody.position.y = 0.46;
  cBody.castShadow = true;
  critterGroup.add(cBody);

  const cMuzzle = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), cAccent);
  cMuzzle.position.set(0, 0.42, 0.3);
  critterGroup.add(cMuzzle);

  const cEarL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), cMain);
  cEarL.position.set(-0.29, 0.86, 0);
  critterGroup.add(cEarL);

  const cEarR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), cMain);
  cEarR.position.set(0.29, 0.86, 0);
  critterGroup.add(cEarR);

  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), eyeMat);
    eye.position.set(side * 0.14, 0.54, 0.41);
    critterGroup.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), glintMat);
    glint.position.set(side * 0.14 + 0.02, 0.56, 0.465);
    critterGroup.add(glint);
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), blushMat);
    blush.position.set(side * 0.24, 0.45, 0.37);
    blush.scale.set(1.1, 0.6, 0.5);
    critterGroup.add(blush);
  }

  group.add(critterGroup);
  return group;
}

