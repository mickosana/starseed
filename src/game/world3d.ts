import * as THREE from 'three';
import { CritterInfo, LevelData, TileType } from './types';

export const TILE_SIZE = 2.0;

export interface BuiltLevel3D {
  root: THREE.Group;
  tileMeshes: Map<string, THREE.Object3D>;
  collectibleMeshes: Map<string, THREE.Group>;
  platformMeshes: Map<string, THREE.Group>;
  hazardMeshes: Map<string, { group: THREE.Group; telegraph: THREE.Mesh; limbs: THREE.Object3D[] }>;
  bouncePads: Map<string, THREE.Group>;
  gateObjects: Map<string, THREE.Group>;
  pip: {
    group: THREE.Group;
    bodyPivot: THREE.Group;
    leftEar: THREE.Object3D;
    rightEar: THREE.Object3D;
    tail: THREE.Object3D;
    leaf: THREE.Object3D;
    eyeL: THREE.Mesh;
    eyeR: THREE.Mesh;
    scarfTail: THREE.Object3D;
  };
  goalCritter: {
    group: THREE.Group;
    heart: THREE.Mesh;
  };
  waterMesh: THREE.Mesh;
  waterTexture: THREE.CanvasTexture;
  clouds: THREE.Group[];
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

// --- Procedural Canvas Textures (Zero 404s, SRGBColorSpace) ---

function makeGrassTexture(
  mainHex: string,
  altHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = mainHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle organic blades & clover speckles
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 3 === 0 ? altHex : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.ellipse(x, y, 2.5, 6, (i % 5) * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function makePathTexture(
  mainHex: string,
  borderHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = mainHex;
  ctx.fillRect(0, 0, 256, 256);

  // Warm rounded flagstones
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.28;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const px = c * 64 + ((r % 2) * 16) % 32;
      const py = r * 64;
      ctx.beginPath();
      ctx.roundRect(px + 6, py + 6, 48, 48, 12);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeWaterTexture(
  deepHex: string,
  lightHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = deepHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = lightHex;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.32;
  for (let row = 0; row < 8; row++) {
    const y = row * 32 + 16;
    for (let col = 0; col < 4; col++) {
      const x = col * 64 + (row % 2) * 28;
      ctx.beginPath();
      ctx.moveTo(x + 6, y);
      ctx.quadraticCurveTo(x + 28, y - 8, x + 50, y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#B45309';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#92400E';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(0, i * 16, 128, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

// --- Geometry Helpers ---

function createStarShape(outerR: number, innerR: number, points = 5): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

// --- Composite 3–12 Part Procedural 3D Models (Bottom-Center Pivot) ---

function createPipModel(
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
) {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const furMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.72, metalness: 0.04 }));
  const earMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.75, metalness: 0.04 }));
  const creamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.8, metalness: 0.02 }));
  const scarfMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.55, metalness: 0.05 }));
  const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.1 }));
  const noseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.08 }));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.45, metalness: 0.05 }));
  const cheekMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.65 }));

  // 1. Torso
  const torso = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.32, 0.28, 8, 16)), furMat);
  torso.position.y = 0.46;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // 2. Cream Belly Patch
  const belly = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 14, 12)), creamMat);
  belly.position.set(0, 0.44, 0.18);
  belly.scale.set(0.9, 1.0, 0.6);
  bodyPivot.add(belly);

  // 3. Little Feet
  const footGeo = trackGeo(new THREE.SphereGeometry(0.13, 12, 10));
  const footL = new THREE.Mesh(footGeo, earMat);
  footL.position.set(-0.17, 0.11, 0.08);
  footL.scale.set(0.95, 0.75, 1.25);
  footL.castShadow = true;
  const footR = footL.clone();
  footR.position.x = 0.17;
  bodyPivot.add(footL, footR);

  // 4. Teal Explorer Scarf Collar + Fluttering Scarf Tail
  const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.27, 0.085, 10, 20)), scarfMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.72;
  collar.castShadow = true;
  bodyPivot.add(collar);

  const scarfTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.06, 0.36)), scarfMat);
  scarfTail.position.set(0.12, 0.68, -0.26);
  scarfTail.rotation.set(0.35, 0.2, 0);
  bodyPivot.add(scarfTail);

  // 5. Head & Muzzle
  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.36, 18, 16)), furMat);
  head.position.set(0, 1.0, 0);
  head.scale.set(1.05, 0.96, 1.0);
  head.castShadow = true;
  bodyPivot.add(head);

  const muzzle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 14, 12)), creamMat);
  muzzle.position.set(0, 0.93, 0.24);
  muzzle.scale.set(1.1, 0.75, 0.85);
  bodyPivot.add(muzzle);

  const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 10, 8)), noseMat);
  nose.position.set(0, 0.98, 0.42);
  bodyPivot.add(nose);

  // 6. Glossy Eyes & Cheeks
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.06, 10, 10));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.14, 1.05, 0.3);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.14, 1.05, 0.3);
  bodyPivot.add(eyeL, eyeR);

  const cheekGeo = trackGeo(new THREE.SphereGeometry(0.055, 8, 8));
  const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
  cheekL.position.set(-0.23, 0.95, 0.25);
  cheekL.scale.set(1, 0.6, 0.5);
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.23;
  bodyPivot.add(cheekL, cheekR);

  // 7. Twin Fox Ears
  const earGroupL = new THREE.Group();
  earGroupL.position.set(-0.24, 1.26, -0.02);
  const outerEarGeo = trackGeo(new THREE.ConeGeometry(0.15, 0.32, 12));
  const earMeshL = new THREE.Mesh(outerEarGeo, earMat);
  earMeshL.position.y = 0.14;
  earMeshL.castShadow = true;
  earGroupL.add(earMeshL);
  earGroupL.rotation.z = 0.28;
  bodyPivot.add(earGroupL);

  const earGroupR = new THREE.Group();
  earGroupR.position.set(0.24, 1.26, -0.02);
  const earMeshR = new THREE.Mesh(outerEarGeo, earMat);
  earMeshR.position.y = 0.14;
  earMeshR.castShadow = true;
  earGroupR.add(earMeshR);
  earGroupR.rotation.z = -0.28;
  bodyPivot.add(earGroupR);

  // 8. Fluffy Fox Tail with Cream Tip
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.34, -0.28);
  const tailBase = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.14, 0.34, 6, 12)), furMat);
  tailBase.rotation.x = -Math.PI / 3;
  tailBase.position.set(0, 0.14, -0.18);
  tailBase.castShadow = true;
  const tailTip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 10)), creamMat);
  tailTip.position.set(0, 0.28, -0.34);
  tailPivot.add(tailBase, tailTip);
  bodyPivot.add(tailPivot);

  // 9. Sprout Leaf Crest on Head
  const leafPivot = new THREE.Group();
  leafPivot.position.set(0, 1.33, 0.04);
  const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.03, 0.18, 8)), leafMat);
  stem.position.y = 0.08;
  const leafBlade = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), leafMat);
  leafBlade.position.set(0.09, 0.17, 0);
  leafBlade.scale.set(1.3, 0.45, 0.8);
  leafBlade.rotation.z = 0.35;
  leafPivot.add(stem, leafBlade);
  bodyPivot.add(leafPivot);

  return {
    group,
    bodyPivot,
    leftEar: earGroupL,
    rightEar: earGroupR,
    tail: tailPivot,
    leaf: leafPivot,
    eyeL,
    eyeR,
    scarfTail,
  };
}

function createCritterGoalModel(
  critter: CritterInfo,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
) {
  const root = new THREE.Group();

  const nestOuterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 }));
  const nestInnerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa3e635, roughness: 0.8 }));
  const bodyMat = trackMat(new THREE.MeshStandardMaterial({ color: critter.color, roughness: 0.68 }));
  const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: critter.accentColor, roughness: 0.78 }));
  const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 }));
  const heartMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xf43f5e,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    })
  );

  // Leaf Nest Cushion
  const nestRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.62, 0.16, 10, 22)), nestOuterMat);
  nestRing.rotation.x = Math.PI / 2;
  nestRing.position.y = 0.12;
  nestRing.receiveShadow = true;
  root.add(nestRing);

  const nestPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.58, 0.16, 20)), nestInnerMat);
  nestPad.position.y = 0.09;
  nestPad.receiveShadow = true;
  root.add(nestPad);

  // Baby Critter Group
  const critterGroup = new THREE.Group();
  critterGroup.position.y = 0.18;

  const torso = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 16, 14)), bodyMat);
  torso.position.y = 0.3;
  torso.castShadow = true;
  const belly = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 12, 10)), accentMat);
  belly.position.set(0, 0.28, 0.16);
  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.29, 16, 14)), bodyMat);
  head.position.y = 0.68;
  head.castShadow = true;
  const face = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 12, 10)), accentMat);
  face.position.set(0, 0.63, 0.19);
  face.scale.set(1.1, 0.8, 0.7);

  const earGeo = trackGeo(new THREE.SphereGeometry(0.11, 10, 10));
  const earL = new THREE.Mesh(earGeo, bodyMat);
  earL.position.set(-0.22, 0.92, 0);
  const earR = earL.clone();
  earR.position.x = 0.22;

  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.045, 8, 8));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.1, 0.72, 0.26);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;

  critterGroup.add(torso, belly, head, face, earL, earR, eyeL, eyeR);
  root.add(critterGroup);

  // Floating glowing beacon crystal above nest
  const heart = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), heartMat);
  heart.position.y = 1.45;
  root.add(heart);

  return { root, critterGroup, heart };
}

function createStarberryModel(
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const group = new THREE.Group();

  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.65,
    })
  );
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 }));
  const haloMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.55,
      roughness: 0.3,
    })
  );

  // Extruded Beveled Star
  const starShape = createStarShape(0.38, 0.18, 5);
  const starGeo = trackGeo(
    new THREE.ExtrudeGeometry(starShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    })
  );
  starGeo.center();
  const starMesh = new THREE.Mesh(starGeo, goldMat);
  starMesh.position.y = 0.56;
  starMesh.castShadow = true;
  group.add(starMesh);

  // Tiny leaf crown
  const leaf = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.08, 0.2, 8)), leafMat);
  leaf.position.set(0.05, 0.96, 0);
  leaf.rotation.z = -0.4;
  group.add(leaf);

  // Ground glow ring
  const halo = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.28, 0.42, 20)), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.03;
  group.add(halo);

  return group;
}

function createBounceMushroomModel(
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const group = new THREE.Group();

  const stemMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 }));
  const capMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.38 }));
  const spotMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfffdf7, roughness: 0.6 }));

  // Lathe stem
  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.22, 0.25),
    new THREE.Vector2(0.26, 0.45),
    new THREE.Vector2(0.01, 0.45),
  ];
  const stem = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(pts, 16)), stemMat);
  stem.castShadow = true;
  group.add(stem);

  // Dome cap
  const cap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.56, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54)),
    capMat
  );
  cap.position.y = 0.38;
  cap.scale.set(1.05, 0.65, 1.05);
  cap.castShadow = true;
  group.add(cap);

  // Raised White Spots
  const spotGeo = trackGeo(new THREE.SphereGeometry(0.1, 10, 8));
  const spots: Array<[number, number, number]> = [
    [-0.25, 0.62, 0.2],
    [0.26, 0.6, 0.18],
    [0, 0.72, -0.18],
    [-0.18, 0.56, -0.32],
  ];
  for (const [sx, sy, sz] of spots) {
    const s = new THREE.Mesh(spotGeo, spotMat);
    s.position.set(sx, sy, sz);
    s.scale.set(1, 0.55, 1);
    group.add(s);
  }

  return group;
}

function createStarGateModel(
  woodTex: THREE.CanvasTexture,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const group = new THREE.Group();

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78, metalness: 0.05 })
  );
  const darkWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }));
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.75,
    })
  );

  // Pillars
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.28, 1.55, 0.32));
  const pL = new THREE.Mesh(pillarGeo, darkWoodMat);
  pL.position.set(-0.68, 0.77, 0);
  pL.castShadow = true;
  const pR = pL.clone();
  pR.position.x = 0.68;
  group.add(pL, pR);

  // Top Arch Lintel
  const topBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 0.28, 0.38)), darkWoodMat);
  topBeam.position.set(0, 1.58, 0);
  topBeam.castShadow = true;
  group.add(topBeam);

  // Double Wooden Gate Door
  const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 1.32, 0.14)), woodMat);
  door.position.set(0, 0.68, 0);
  door.castShadow = true;
  group.add(door);

  // Golden Star Lock Emblem on both sides
  const lockShape = createStarShape(0.32, 0.15, 5);
  const lockGeo = trackGeo(
    new THREE.ExtrudeGeometry(lockShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    })
  );
  lockGeo.center();
  const lock = new THREE.Mesh(lockGeo, goldMat);
  lock.position.set(0, 0.78, 0);
  lock.name = 'starLock';
  group.add(lock);

  return group;
}

function createChestModel(
  woodTex: THREE.CanvasTexture,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const group = new THREE.Group();
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.75 }));
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.2,
      roughness: 0.2,
      metalness: 0.8,
    })
  );

  const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.5, 0.68)), woodMat);
  base.position.y = 0.25;
  base.castShadow = true;
  group.add(base);

  const lid = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.94, 14, 1, false, 0, Math.PI)),
    goldMat
  );
  lid.rotation.z = Math.PI / 2;
  lid.rotation.y = Math.PI / 2;
  lid.position.y = 0.5;
  lid.castShadow = true;
  group.add(lid);

  const clasp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.22, 0.08)), goldMat);
  clasp.position.set(0, 0.45, 0.36);
  group.add(clasp);

  return group;
}

function createHazardModel(
  kind: 'beetle' | 'crab',
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
) {
  const group = new THREE.Group();
  const limbs: THREE.Object3D[] = [];

  if (kind === 'beetle') {
    const shellMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.32, metalness: 0.08 }));
    const headMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 }));
    const dotMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff1f2, roughness: 0.65 }));

    const shell = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.45, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      shellMat
    );
    shell.position.y = 0.18;
    shell.scale.set(1.0, 0.95, 1.15);
    shell.castShadow = true;
    group.add(shell);

    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 12, 10)), headMat);
    head.position.set(0, 0.26, 0.42);
    head.castShadow = true;
    group.add(head);

    // Polka dots
    const dotGeo = trackGeo(new THREE.SphereGeometry(0.085, 8, 8));
    for (const [dx, dy, dz] of [
      [-0.2, 0.44, 0.08],
      [0.2, 0.44, 0.08],
      [0, 0.52, -0.18],
    ] as Array<[number, number, number]>) {
      const d = new THREE.Mesh(dotGeo, dotMat);
      d.position.set(dx, dy, dz);
      d.scale.set(1, 0.5, 1);
      group.add(d);
    }

    // 6 Scuttling Legs
    const legGeo = trackGeo(new THREE.CapsuleGeometry(0.04, 0.18, 4, 6));
    for (let side of [-1, 1]) {
      for (let zOff of [-0.22, 0, 0.22]) {
        const leg = new THREE.Mesh(legGeo, headMat);
        leg.position.set(side * 0.44, 0.14, zOff);
        leg.rotation.z = side * 0.65;
        group.add(leg);
        limbs.push(leg);
      }
    }
  } else {
    const shellMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.48 }));
    const clawMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 }));
    const eyeWhite = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }));
    const pupilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 }));

    const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 16, 12)), shellMat);
    body.position.y = 0.28;
    body.scale.set(1.22, 0.65, 0.92);
    body.castShadow = true;
    group.add(body);

    // Claws
    const clawGeo = trackGeo(new THREE.SphereGeometry(0.16, 10, 10));
    const clawL = new THREE.Mesh(clawGeo, clawMat);
    clawL.position.set(-0.48, 0.42, 0.32);
    clawL.scale.set(1.1, 0.85, 1.3);
    clawL.castShadow = true;
    const clawR = clawL.clone();
    clawR.position.x = 0.48;
    group.add(clawL, clawR);
    limbs.push(clawL, clawR);

    // Eye stalks
    for (const sx of [-0.16, 0.16]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 10, 8)), eyeWhite);
      eye.position.set(sx, 0.56, 0.2);
      const pupil = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 8, 8)), pupilMat);
      pupil.position.set(sx, 0.57, 0.27);
      group.add(eye, pupil);
    }
  }

  // Telegraph ring for next-tile step
  const teleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    })
  );
  const telegraph = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.42, 0.58, 22)), teleMat);
  telegraph.rotation.x = -Math.PI / 2;
  telegraph.position.y = 0.05;

  return { group, telegraph, limbs };
}

function createLilyPadModel(
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const group = new THREE.Group();
  const padMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.62 }));
  const rimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 }));
  const flowerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 }));

  const pad = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.76, 0.72, 0.14, 20, 1, false, 0.2, Math.PI * 1.88)),
    padMat
  );
  pad.position.y = 0.02;
  pad.receiveShadow = true;
  pad.castShadow = true;
  group.add(pad);

  const ripple = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.82, 0.92, 24)), rimMat);
  ripple.rotation.x = -Math.PI / 2;
  ripple.position.y = -0.02;
  group.add(ripple);

  const flower = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.16, 0)), flowerMat);
  flower.position.set(-0.32, 0.16, -0.22);
  group.add(flower);

  return group;
}

// --- Full 3D Island Level Builder ---

export function gridToWorld(
  gx: number,
  gy: number,
  level: LevelData
): { x: number; z: number } {
  const halfW = ((level.cols - 1) * TILE_SIZE) / 2;
  const halfH = ((level.rows - 1) * TILE_SIZE) / 2;
  return {
    x: gx * TILE_SIZE - halfW,
    z: gy * TILE_SIZE - halfH,
  };
}

export function worldToGrid(
  wx: number,
  wz: number,
  level: LevelData
): { gx: number; gy: number } | null {
  const halfW = ((level.cols - 1) * TILE_SIZE) / 2;
  const halfH = ((level.rows - 1) * TILE_SIZE) / 2;
  const gx = Math.round((wx + halfW) / TILE_SIZE);
  const gy = Math.round((wz + halfH) / TILE_SIZE);
  if (gx < 0 || gy < 0 || gx >= level.cols || gy >= level.rows) return null;
  return { gx, gy };
}

export function buildLevel3D(
  level: LevelData,
  maxAnisotropy: number
): BuiltLevel3D {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const root = new THREE.Group();
  const { biome } = level;

  const grassTex = trackTex(makeGrassTexture(biome.grassMain, biome.grassAlt, maxAnisotropy));
  const pathTex = trackTex(makePathTexture(biome.pathMain, biome.pathBorder, maxAnisotropy));
  const waterTex = trackTex(makeWaterTexture(biome.waterDeep, biome.waterLight, maxAnisotropy));
  const woodTex = trackTex(makeWoodTexture(maxAnisotropy));

  // Shared materials
  const grassMat = trackMat(new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.85 }));
  const earthMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.92 }));
  const edgeMat = trackMat(new THREE.MeshStandardMaterial({ color: biome.grassEdge, roughness: 0.88 }));
  const pathMat = trackMat(new THREE.MeshStandardMaterial({ map: pathTex, roughness: 0.72 }));
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78 }));
  const bushMat = trackMat(new THREE.MeshStandardMaterial({ color: biome.bushMain, roughness: 0.82 }));
  const bushHiMat = trackMat(new THREE.MeshStandardMaterial({ color: biome.bushHighlight, roughness: 0.78 }));

  // Expansive Lagoon Water Plane (extends smoothly into fog)
  const waterGeo = trackGeo(new THREE.PlaneGeometry(160, 160, 24, 24));
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: waterTex,
      roughness: 0.18,
      metalness: 0.15,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -0.24;
  waterMesh.receiveShadow = true;
  root.add(waterMesh);

  // Island Sub-Base Earth Cliff Under Playfield
  const islandW = level.cols * TILE_SIZE + 0.6;
  const islandD = level.rows * TILE_SIZE + 0.6;
  const underCliff = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(islandW, 2.2, islandD)),
    earthMat
  );
  underCliff.position.y = -1.35;
  underCliff.receiveShadow = true;
  root.add(underCliff);

  const tileMeshes = new Map<string, THREE.Object3D>();
  const bouncePads = new Map<string, THREE.Group>();
  const gateObjects = new Map<string, THREE.Group>();

  const tileBlockGeo = trackGeo(new THREE.BoxGeometry(TILE_SIZE * 0.98, 0.5, TILE_SIZE * 0.98));
  const pathPadGeo = trackGeo(new THREE.BoxGeometry(TILE_SIZE * 0.84, 0.08, TILE_SIZE * 0.84));
  const stoneGeo = trackGeo(new THREE.CylinderGeometry(0.72, 0.8, 0.42, 16));
  const bridgePlankGeo = trackGeo(new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.16, TILE_SIZE * 0.26));

  // Build Tiles
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      const tile: TileType = level.tiles[y][x];
      const { x: wx, z: wz } = gridToWorld(x, y, level);
      const key = `${x},${y}`;

      if (tile === 'water') {
        // Cut a recessed basin feel: skip grass block so water plane shows clearly
        continue;
      }

      if (tile === 'stone') {
        const stone = new THREE.Mesh(stoneGeo, stoneMat);
        stone.position.set(wx, -0.18, wz);
        stone.receiveShadow = true;
        stone.castShadow = true;
        root.add(stone);
        tileMeshes.set(key, stone);
        continue;
      }

      if (tile === 'bridge') {
        const bridgeGroup = new THREE.Group();
        bridgeGroup.position.set(wx, -0.04, wz);
        for (let p = -1; p <= 1; p++) {
          const plank = new THREE.Mesh(bridgePlankGeo, woodMat);
          plank.position.set(0, 0, p * 0.6);
          plank.castShadow = true;
          plank.receiveShadow = true;
          bridgeGroup.add(plank);
        }
        root.add(bridgeGroup);
        tileMeshes.set(key, bridgeGroup);
        continue;
      }

      // Grass/Earthen base block for all land tiles
      const block = new THREE.Mesh(tileBlockGeo, (x + y) % 2 === 0 ? grassMat : edgeMat);
      block.position.set(wx, -0.25, wz);
      block.receiveShadow = true;
      root.add(block);
      tileMeshes.set(key, block);

      if (tile === 'path' || tile === 'goal') {
        const pad = new THREE.Mesh(pathPadGeo, pathMat);
        pad.position.set(wx, 0.03, wz);
        pad.receiveShadow = true;
        root.add(pad);
      } else if (tile === 'bush') {
        // Composite 3-part bush/tree hedge
        const bushGroup = new THREE.Group();
        bushGroup.position.set(wx, 0, wz);
        const base = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.68, 12, 10)), bushMat);
        base.position.y = 0.42;
        base.scale.set(1.05, 0.85, 1.05);
        base.castShadow = true;
        const crown = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.48, 10, 8)), bushHiMat);
        crown.position.set(0.12, 0.78, -0.06);
        crown.castShadow = true;
        bushGroup.add(base, crown);

        // Add occasional tall pine/storybook tree on perimeter bushes
        if ((x === 0 || y === 0 || x === level.cols - 1 || y === level.rows - 1) && (x + y) % 3 === 0) {
          const trunk = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 1.1, 8)),
            woodMat
          );
          trunk.position.y = 0.55;
          trunk.castShadow = true;
          const canopy = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.82, 1.4, 10)), bushHiMat);
          canopy.position.y = 1.55;
          canopy.castShadow = true;
          bushGroup.add(trunk, canopy);
        }

        root.add(bushGroup);
      } else if (tile === 'bounce') {
        const mush = createBounceMushroomModel(trackGeo, trackMat);
        mush.position.set(wx, 0, wz);
        root.add(mush);
        bouncePads.set(key, mush);
      } else if (tile === 'gate') {
        const pad = new THREE.Mesh(pathPadGeo, pathMat);
        pad.position.set(wx, 0.03, wz);
        pad.receiveShadow = true;
        root.add(pad);

        const gate = createStarGateModel(woodTex, trackGeo, trackMat);
        gate.position.set(wx, 0, wz);
        root.add(gate);
        gateObjects.set(key, gate);
      } else if (tile === 'chest') {
        const chest = createChestModel(woodTex, trackGeo, trackMat);
        chest.position.set(wx, 0, wz);
        root.add(chest);
        gateObjects.set(key, chest);
      }
    }
  }

  // Surrounding Scenic Floating Rocks & Trees (Natural Horizon Framing)
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 }));
  const scenicSpots: Array<[number, number, number]> = [
    [-16, -12, 1.8],
    [17, -11, 2.2],
    [-18, 9, 1.5],
    [18, 10, 2.0],
    [0, -16, 2.6],
  ];
  for (const [sx, sz, sc] of scenicSpots) {
    const islet = new THREE.Group();
    islet.position.set(sx, -0.4, sz);
    const rock = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(sc, 0)), rockMat);
    rock.scale.set(1.4, 0.55, 1.2);
    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(sc * 1.1, sc * 1.25, 0.4, 8)), grassMat);
    cap.position.y = sc * 0.35;
    const treeTrunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.25, 1.2, 8)), woodMat);
    treeTrunk.position.y = sc * 0.35 + 0.6;
    const treeTop = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.95, 1.8, 9)), bushHiMat);
    treeTop.position.y = sc * 0.35 + 1.65;
    islet.add(rock, cap, treeTrunk, treeTop);
    root.add(islet);
  }

  // Soft Floating Clouds in the Sky
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfffdf7,
      roughness: 0.9,
      transparent: true,
      opacity: 0.85,
    })
  );
  const cloudPuffGeo = trackGeo(new THREE.SphereGeometry(1.1, 10, 8));
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const cGroup = new THREE.Group();
    const p1 = new THREE.Mesh(cloudPuffGeo, cloudMat);
    const p2 = new THREE.Mesh(cloudPuffGeo, cloudMat);
    p2.position.set(1.1, -0.15, 0.1);
    p2.scale.setScalar(0.8);
    const p3 = new THREE.Mesh(cloudPuffGeo, cloudMat);
    p3.position.set(-1.05, -0.2, -0.1);
    p3.scale.setScalar(0.75);
    cGroup.add(p1, p2, p3);
    cGroup.position.set(-22 + i * 9, 6.5 + (i % 2) * 2.2, -16 - (i % 3) * 4);
    root.add(cGroup);
    clouds.push(cGroup);
  }

  // Moving Lily Pads
  const platformMeshes = new Map<string, THREE.Group>();
  for (const plat of level.platforms) {
    const pad = createLilyPadModel(trackGeo, trackMat);
    const { x: wx, z: wz } = gridToWorld(plat.x, plat.y, level);
    pad.position.set(wx, -0.18, wz);
    root.add(pad);
    platformMeshes.set(plat.id, pad);
  }

  // Collectibles (3D Beveled Golden Starberries)
  const collectibleMeshes = new Map<string, THREE.Group>();
  for (const item of level.collectibles) {
    const berry = createStarberryModel(trackGeo, trackMat);
    const { x: wx, z: wz } = gridToWorld(item.x, item.y, level);
    berry.position.set(wx, 0, wz);
    root.add(berry);
    collectibleMeshes.set(item.id, berry);
  }

  // Goal Critter Nest
  const goalCritterBuilt = createCritterGoalModel(level.critter, trackGeo, trackMat);
  const goalPos = gridToWorld(level.goalX, level.goalY, level);
  goalCritterBuilt.root.position.set(goalPos.x, 0.04, goalPos.z);
  root.add(goalCritterBuilt.root);

  // Patrolling 3D Hazards
  const hazardMeshes = new Map<
    string,
    { group: THREE.Group; telegraph: THREE.Mesh; limbs: THREE.Object3D[] }
  >();
  for (const h of level.hazards) {
    const built = createHazardModel(h.kind, trackGeo, trackMat);
    const { x: wx, z: wz } = gridToWorld(h.x, h.y, level);
    built.group.position.set(wx, 0, wz);
    root.add(built.group);
    root.add(built.telegraph);
    hazardMeshes.set(h.id, built);
  }

  // Pip Hero Character
  const pip = createPipModel(trackGeo, trackMat);
  const startPos = gridToWorld(level.startX, level.startY, level);
  pip.group.position.set(startPos.x, 0, startPos.z);
  root.add(pip.group);

  return {
    root,
    tileMeshes,
    collectibleMeshes,
    platformMeshes,
    hazardMeshes,
    bouncePads,
    gateObjects,
    pip,
    goalCritter: {
      group: goalCritterBuilt.critterGroup,
      heart: goalCritterBuilt.heart,
    },
    waterMesh,
    waterTexture: waterTex,
    clouds,
    disposables: { geometries, materials, textures },
  };
}

export function disposeLevel3D(built: BuiltLevel3D, scene: THREE.Scene): void {
  scene.remove(built.root);
  for (const g of built.disposables.geometries) g.dispose();
  for (const m of built.disposables.materials) m.dispose();
  for (const t of built.disposables.textures) t.dispose();
}
