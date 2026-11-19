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
  tail: THREE.Mesh;
  leafSprout: THREE.Group;
  grabAura: THREE.Mesh;
  shadowPlane: THREE.Mesh;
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

export function createForestGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich forest moss base
    ctx.fillStyle = '#2A623D';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle organic moss dapples
    for (let i = 0; i < 600; i++) {
      const x = (Math.sin(i * 19.7) * 0.5 + 0.5) * 512;
      const y = (Math.cos(i * 43.3) * 0.5 + 0.5) * 512;
      const r = 4 + (i % 9);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(74, 222, 128, 0.14)' : 'rgba(20, 83, 45, 0.22)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center warm sunlit dirt trail running along V axis
    const trailGrad = ctx.createLinearGradient(120, 0, 392, 0);
    trailGrad.addColorStop(0, 'rgba(180, 132, 74, 0)');
    trailGrad.addColorStop(0.18, 'rgba(180, 132, 74, 0.85)');
    trailGrad.addColorStop(0.5, 'rgba(217, 170, 108, 0.96)');
    trailGrad.addColorStop(0.82, 'rgba(180, 132, 74, 0.85)');
    trailGrad.addColorStop(1, 'rgba(180, 132, 74, 0)');
    ctx.fillStyle = trailGrad;
    ctx.fillRect(110, 0, 292, 512);

    // Trail pebbles
    for (let i = 0; i < 80; i++) {
      const px = 175 + ((i * 73) % 162);
      const py = (i * 97) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(120, 80, 40, 0.35)' : 'rgba(254, 243, 199, 0.28)';
      ctx.beginPath();
      ctx.arc(px, py, 2 + (i % 4), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 24);
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  return tex;
}

export function createHeroExplorer(shadowTex: THREE.CanvasTexture): HeroRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xfb923c,
    roughness: 0.65,
    metalness: 0.05,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.72,
    metalness: 0.02,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.45,
    metalness: 0.05,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.85,
    metalness: 0.05,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
    metalness: 0.1,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.4,
    metalness: 0.05,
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

  // Fluffy tail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.56, 12), orangeMat);
  tail.position.set(0, 0.58, 0.36);
  tail.rotation.x = Math.PI * 0.36;
  tail.castShadow = true;
  bodyGroup.add(tail);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.32, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 16), orangeMat);
  head.castShadow = true;
  headGroup.add(head);

  // Muzzle
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), creamMat);
  muzzle.position.set(0, -0.07, -0.22);
  muzzle.scale.set(1.15, 0.82, 0.9);
  headGroup.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), eyeMat);
  nose.position.set(0, -0.03, -0.4);
  headGroup.add(nose);

  // Eyes (facing -Z forward down the forest trail)
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), eyeMat);
  leftEye.position.set(-0.13, 0.05, -0.31);
  headGroup.add(leftEye);

  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), eyeMat);
  rightEye.position.set(0.13, 0.05, -0.31);
  headGroup.add(rightEye);

  // Twin Fox Ears
  const earGeo = new THREE.ConeGeometry(0.13, 0.3, 10);
  const leftEar = new THREE.Mesh(earGeo, orangeMat);
  leftEar.position.set(-0.22, 0.3, 0.02);
  leftEar.rotation.z = 0.28;
  leftEar.castShadow = true;
  headGroup.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, orangeMat);
  rightEar.position.set(0.22, 0.3, 0.02);
  rightEar.rotation.z = -0.28;
  rightEar.castShadow = true;
  headGroup.add(rightEar);

  // Sprout Leaf Crest on top of head
  const leafSprout = new THREE.Group();
  leafSprout.position.set(0, 0.35, 0);
  headGroup.add(leafSprout);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.16, 8), bootMat);
  stem.position.y = 0.06;
  leafSprout.add(stem);

  const leafBlade = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), leafMat);
  leafBlade.scale.set(1.3, 0.35, 0.75);
  leafBlade.position.set(0.08, 0.14, 0);
  leafBlade.rotation.z = 0.35;
  leafSprout.add(leafBlade);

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
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.26), bootMat);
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
    new THREE.PlaneGeometry(1.3, 1.3),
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

export function createFallenLogObstacle(): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x6b3e26,
    roughness: 0.92,
    metalness: 0.02,
  });
  const endMat = new THREE.MeshStandardMaterial({
    color: 0xd9a066,
    roughness: 0.78,
    metalness: 0.02,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    roughness: 0.65,
    metalness: 0.0,
  });

  // Main horizontal log
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 2.35, 14), barkMat);
  log.rotation.z = Math.PI / 2;
  log.position.y = 0.42;
  log.castShadow = true;
  log.receiveShadow = true;
  group.add(log);

  // Cut end caps
  const capGeo = new THREE.CircleGeometry(0.39, 12);
  const leftCap = new THREE.Mesh(capGeo, endMat);
  leftCap.rotation.y = -Math.PI / 2;
  leftCap.position.set(-1.18, 0.42, 0);
  group.add(leftCap);

  const rightCap = new THREE.Mesh(capGeo, endMat);
  rightCap.rotation.y = Math.PI / 2;
  rightCap.position.set(1.18, 0.42, 0);
  group.add(rightCap);

  // Mossy tufts on top so kids clearly see it's a forest hurdle to jump over
  const moss1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), mossMat);
  moss1.scale.set(1.6, 0.4, 0.9);
  moss1.position.set(-0.4, 0.82, 0.05);
  group.add(moss1);

  const moss2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mossMat);
  moss2.scale.set(1.3, 0.4, 0.8);
  moss2.position.set(0.5, 0.81, -0.04);
  group.add(moss2);

  return group;
}

export function createBoulderObstacle(): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.88,
    metalness: 0.06,
    flatShading: true,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.7,
    metalness: 0.0,
  });

  const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), stoneMat);
  mainRock.position.y = 0.54;
  mainRock.scale.set(1.2, 0.86, 1.0);
  mainRock.castShadow = true;
  mainRock.receiveShadow = true;
  group.add(mainRock);

  const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), stoneMat);
  sideRock.position.set(0.55, 0.28, 0.22);
  sideRock.castShadow = true;
  group.add(sideRock);

  const mossCap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mossMat);
  mossCap.position.set(-0.1, 0.98, 0);
  mossCap.scale.set(1.1, 0.3, 0.9);
  group.add(mossCap);

  return group;
}

export function createBounceMushroom(): THREE.Group {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    roughness: 0.35,
    emissive: 0x9f1239,
    emissiveIntensity: 0.22,
  });
  const spotMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.4,
    emissive: 0xfef08a,
    emissiveIntensity: 0.35,
  });

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.46, 12), stemMat);
  stem.position.y = 0.23;
  stem.castShadow = true;
  group.add(stem);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    capMat
  );
  cap.position.y = 0.42;
  cap.castShadow = true;
  group.add(cap);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + 0.4;
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), spotMat);
    spot.position.set(Math.cos(ang) * 0.36, 0.68, Math.sin(ang) * 0.36);
    spot.scale.y = 0.5;
    group.add(spot);
  }

  return group;
}

export function createStarberryCollectible(): THREE.Group {
  const group = new THREE.Group();

  // Extruded 5-point Star
  const shape = new THREE.Shape();
  const outer = 0.38;
  const inner = 0.18;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.center();

  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.68,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
  });
  const starMesh = new THREE.Mesh(geo, starMat);
  starMesh.castShadow = true;
  group.add(starMesh);

  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.45 })
  );
  leaf.position.set(0.08, 0.38, 0);
  leaf.scale.set(1.4, 0.45, 0.8);
  group.add(leaf);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.025, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.5 })
  );
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  return group;
}

export function createGoldenAcornCollectible(): THREE.Group {
  const group = new THREE.Group();
  const nutMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.82,
    roughness: 0.18,
    emissive: 0xb45309,
    emissiveIntensity: 0.3,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.72,
    metalness: 0.12,
  });

  const nut = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), nutMat);
  nut.scale.set(0.95, 1.25, 0.95);
  nut.castShadow = true;
  group.add(nut);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.31, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    capMat
  );
  cap.position.y = 0.14;
  group.add(cap);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.18, 8), capMat);
  stem.position.y = 0.44;
  group.add(stem);

  return group;
}

export function createStarGateAndCritter(critter: CritterInfo): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.75,
    roughness: 0.22,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.2,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.82,
  });

  // Left & Right timber pillars
  const pillarGeo = new THREE.CylinderGeometry(0.28, 0.34, 4.2, 12);
  const leftPillar = new THREE.Mesh(pillarGeo, woodMat);
  leftPillar.position.set(-2.3, 2.1, 0);
  leftPillar.castShadow = true;
  group.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, woodMat);
  rightPillar.position.set(2.3, 2.1, 0);
  rightPillar.castShadow = true;
  group.add(rightPillar);

  // Arch lintel beam
  const beam = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.55, 0.65), woodMat);
  beam.position.set(0, 4.25, 0);
  beam.castShadow = true;
  group.add(beam);

  // Glowing Star Keystone
  const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), goldMat);
  keystone.position.set(0, 4.95, 0);
  group.add(keystone);

  // Portal barrier shimmer curtain (fades out when gate unlocked)
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 3.8), crystalMat);
  portal.position.set(0, 2.0, 0);
  portal.name = 'gatePortal';
  group.add(portal);

  // Baby Critter waiting on mossy pedestal right behind the arch!
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.1, 0.35, 16),
    new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.75 })
  );
  pedestal.position.set(0, 0.175, -2.1);
  group.add(pedestal);

  const critterGroup = new THREE.Group();
  critterGroup.position.set(0, 0.35, -2.1);
  critterGroup.name = 'waitingCritter';

  const cMain = new THREE.MeshStandardMaterial({ color: critter.color, roughness: 0.6 });
  const cAccent = new THREE.MeshStandardMaterial({ color: critter.accentColor, roughness: 0.7 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });

  const cBody = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 14), cMain);
  cBody.position.y = 0.45;
  cBody.castShadow = true;
  critterGroup.add(cBody);

  const cMuzzle = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), cAccent);
  cMuzzle.position.set(0, 0.42, 0.3);
  critterGroup.add(cMuzzle);

  const cEarL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), cMain);
  cEarL.position.set(-0.28, 0.85, 0);
  critterGroup.add(cEarL);

  const cEarR = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), cMain);
  cEarR.position.set(0.28, 0.85, 0);
  critterGroup.add(cEarR);

  const cEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eyeMat);
  cEyeL.position.set(-0.14, 0.52, 0.4);
  critterGroup.add(cEyeL);

  const cEyeR = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eyeMat);
  cEyeR.position.set(0.14, 0.52, 0.4);
  critterGroup.add(cEyeR);

  group.add(critterGroup);
  return group;
}
