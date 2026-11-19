import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ActionVisionEngine, DetectedActions } from '../game/actionVision';
import { soundEngine } from '../game/audio';
import { CRITTER_ROSTER, generatePuzzle } from '../game/curriculum';
import {
  createBoulderObstacle,
  createBounceMushroom,
  createContactShadowTexture,
  createFallenLogObstacle,
  createForestGroundTexture,
  createGoldenAcornCollectible,
  createHeroExplorer,
  createStarberryCollectible,
  createStarGateAndCritter,
  HeroRig,
} from '../game/forestModels';
import { AgeTier, CritterInfo, GatePuzzle, LearningTrack } from '../game/types';

export interface ForestHudSnapshot {
  hearts: number;
  maxHearts: number;
  berriesCollected: number;
  berriesTotal: number;
  score: number;
  progressPct: number;
  isRunning: boolean;
  isGrabbing: boolean;
  actionLabel: string;
}

export interface Forest3DHandle {
  triggerJump: () => void;
  triggerGrab: () => void;
  setTouchSteer: (x: number, y: number) => void;
  resolvePuzzle: (puzzle: GatePuzzle, firstTry: boolean) => void;
  stepBackFromGate: () => void;
}

interface Forest3DCanvasProps {
  levelNumber: number;
  ageTier: AgeTier;
  track: LearningTrack;
  initialScore: number;
  isPaused: boolean;
  hasActivePuzzle: boolean;
  cameraEnabled: boolean;
  onHudUpdate: (hud: ForestHudSnapshot) => void;
  onOpenPuzzle: (puzzle: GatePuzzle) => void;
  onLevelComplete: (
    finalScore: number,
    starsEarned: number,
    berriesCollected: number,
    berriesTotal: number,
    critter: CritterInfo
  ) => void;
  onGameOver: (finalScore: number) => void;
  onRequestPause: () => void;
  onMissionEvent?: (event: 'collect' | 'hop_obstacle' | 'bounce') => void;
}

interface ObstacleEntity {
  kind: 'log' | 'boulder' | 'mushroom';
  mesh: THREE.Group;
  x: number;
  z: number;
  halfW: number;
  height: number;
  hitCooldown: number;
  clearedBonusAwarded: boolean;
}

interface CollectibleEntity {
  kind: 'berry' | 'acorn';
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  baseY: number;
  collected: boolean;
  magnetized: boolean;
  phase: number;
}

interface Particle3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
}

const TRAIL_LENGTH = 148;
const MAX_HEARTS = 3;

// Pre-allocated math helpers outside animation loop (zero GC)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export const Forest3DCanvas = React.forwardRef<Forest3DHandle, Forest3DCanvasProps>(
  (
    {
      levelNumber,
      ageTier,
      track,
      initialScore,
      isPaused,
      hasActivePuzzle,
      cameraEnabled,
      onHudUpdate,
      onOpenPuzzle,
      onLevelComplete,
      onGameOver,
      onRequestPause,
      onMissionEvent,
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const visionEngineRef = useRef<ActionVisionEngine | null>(null);

    const [visionState, setVisionState] = useState<DetectedActions>({
      mode: 'off',
      runIntensity: 0,
      jumpPulse: false,
      jumpActive: false,
      grabActive: false,
      steerX: 0,
      confidence: 0,
    });

    const [webglUnavailable, setWebglUnavailable] = useState(false);

    const flagsRef = useRef({
      isPaused,
      hasActivePuzzle,
      cameraEnabled,
      levelNumber,
      ageTier,
      track,
      initialScore,
    });
    flagsRef.current = {
      isPaused,
      hasActivePuzzle,
      cameraEnabled,
      levelNumber,
      ageTier,
      track,
      initialScore,
    };

    const callbacksRef = useRef({
      onHudUpdate,
      onOpenPuzzle,
      onLevelComplete,
      onGameOver,
      onRequestPause,
      onMissionEvent,
    });
    callbacksRef.current = {
      onHudUpdate,
      onOpenPuzzle,
      onLevelComplete,
      onGameOver,
      onRequestPause,
      onMissionEvent,
    };

    // Live simulation controls & mutable state
    const simRef = useRef({
      playerX: 0,
      playerY: 0,
      playerZ: 0,
      velY: 0,
      onGround: true,
      forwardSpeed: 0,
      runCycle: 0,
      hearts: MAX_HEARTS,
      score: initialScore,
      berriesCollected: 0,
      berriesTotal: 0,
      invulnTimer: 0,
      grabTimer: 0,
      hitstopTimer: 0,
      shakeTimer: 0,
      squashY: 1,
      midGateTriggered: false,
      endGateTriggered: false,
      midGateOpen: false,
      endGateOpen: false,
      finished: false,
      // Inputs
      keyLeft: false,
      keyRight: false,
      keyUp: false,
      keyDown: false,
      touchSteerX: 0,
      touchSteerY: 0,
      visionRunIntensity: 0,
      visionSteerX: 0,
      visionGrab: false,
      queuedJump: false,
      queuedGrab: false,
      gamepadJumpPrev: false,
      gamepadGrabPrev: false,
      actionBanner: '',
      actionBannerTimer: 0,
    });

    // Manage Camera AI Vision Engine lifecycle
    useEffect(() => {
      if (!cameraEnabled) {
        visionEngineRef.current?.stop();
        visionEngineRef.current = null;
        simRef.current.visionRunIntensity = 0;
        simRef.current.visionSteerX = 0;
        simRef.current.visionGrab = false;
        setVisionState({
          mode: 'off',
          runIntensity: 0,
          jumpPulse: false,
          jumpActive: false,
          grabActive: false,
          steerX: 0,
          confidence: 0,
        });
        return;
      }

      const engine = new ActionVisionEngine();
      visionEngineRef.current = engine;
      engine.attachElements(videoRef.current, overlayCanvasRef.current);

      engine.start((actions) => {
        setVisionState(actions);
        simRef.current.visionRunIntensity = actions.runIntensity;
        simRef.current.visionSteerX = actions.steerX;
        simRef.current.visionGrab = actions.grabActive;
        if (actions.jumpPulse) {
          simRef.current.queuedJump = true;
        }
        if (actions.grabActive) {
          simRef.current.queuedGrab = true;
        }
      });

      return () => {
        engine.stop();
        visionEngineRef.current = null;
      };
    }, [cameraEnabled]);

    // Ensure video/overlay elements attach cleanly whenever rendered
    useEffect(() => {
      if (cameraEnabled && visionEngineRef.current) {
        visionEngineRef.current.attachElements(videoRef.current, overlayCanvasRef.current);
      }
    }, [cameraEnabled, visionState.mode]);

    useImperativeHandle(ref, () => ({
      triggerJump: () => {
        soundEngine.unlock();
        simRef.current.queuedJump = true;
      },
      triggerGrab: () => {
        soundEngine.unlock();
        simRef.current.queuedGrab = true;
      },
      setTouchSteer: (x: number, y: number) => {
        simRef.current.touchSteerX = x;
        simRef.current.touchSteerY = y;
      },
      resolvePuzzle: (puzzle: GatePuzzle, firstTry: boolean) => {
        const sim = simRef.current;
        const bonus = firstTry ? 200 : 120;
        sim.score += bonus;
        soundEngine.playGateOpen();

        if (puzzle.id.startsWith('mid-')) {
          sim.midGateOpen = true;
          sim.actionBanner = `Bonus Gate +${bonus}!`;
          sim.actionBannerTimer = 1.6;
        } else {
          sim.endGateOpen = true;
          sim.finished = true;
          soundEngine.playLevelWin();
          const critter = CRITTER_ROSTER[(flagsRef.current.levelNumber - 1) % CRITTER_ROSTER.length];
          const berryRatio = sim.berriesTotal > 0 ? sim.berriesCollected / sim.berriesTotal : 1;
          let starsEarned = 1;
          if (berryRatio >= 0.55 && sim.hearts >= 2) starsEarned = 2;
          if (berryRatio >= 0.85 && sim.hearts === MAX_HEARTS) starsEarned = 3;

          setTimeout(() => {
            callbacksRef.current.onLevelComplete(
              sim.score,
              starsEarned,
              sim.berriesCollected,
              sim.berriesTotal,
              critter
            );
          }, 900);
        }
      },
      stepBackFromGate: () => {
        const sim = simRef.current;
        sim.playerZ += 4.2;
        sim.forwardSpeed = 0;
        if (!sim.midGateOpen) sim.midGateTriggered = false;
        if (!sim.endGateOpen) sim.endGateTriggered = false;
      },
    }));

    // Keyboard & TV Remote D-Pad Input
    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (flagsRef.current.isPaused || flagsRef.current.hasActivePuzzle) return;

        if (e.key === 'Escape' || e.key === 'Backspace') {
          e.preventDefault();
          soundEngine.playUiSelect();
          callbacksRef.current.onRequestPause();
          return;
        }

        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          simRef.current.keyLeft = true;
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          simRef.current.keyRight = true;
        } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
          e.preventDefault();
          simRef.current.keyUp = true;
        } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
          e.preventDefault();
          simRef.current.keyDown = true;
        } else if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          soundEngine.unlock();
          if (!e.repeat) {
            simRef.current.queuedJump = true;
          }
        } else if (e.key === 'g' || e.key === 'G' || e.key === 'Shift') {
          e.preventDefault();
          soundEngine.unlock();
          if (!e.repeat) {
            simRef.current.queuedGrab = true;
          }
        }
      };

      const onKeyUp = (e: KeyboardEvent) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') simRef.current.keyLeft = false;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') simRef.current.keyRight = false;
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') simRef.current.keyUp = false;
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') simRef.current.keyDown = false;
      };

      const onBlur = () => {
        simRef.current.keyLeft = false;
        simRef.current.keyRight = false;
        simRef.current.keyUp = false;
        simRef.current.keyDown = false;
        simRef.current.touchSteerX = 0;
        simRef.current.touchSteerY = 0;
      };

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);
      return () => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
      };
    }, []);

    // Main Three.js Scene Setup & Loop
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      // Detect Software WebGL and Android TV / mobile tile GPUs
      let gpuRendererName = '';
      const isSoftwareGl = (() => {
        try {
          const gl = document.createElement('canvas').getContext('webgl2');
          if (!gl) return true;
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
          gpuRendererName = String(gl.getParameter(param) || '');
          gl.getExtension('WEBGL_lose_context')?.loseContext();
          return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuRendererName);
        } catch {
          return true;
        }
      })();

      const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
      const isTvOrMobileGpu =
        /Android|TV|AFT|BRAVIA|MIBOX|SHIELD|WebView|; wv\)/i.test(ua) ||
        /Mali|Adreno|PowerVR|VideoCore|Tegra|Vivante|Apple GPU/i.test(gpuRendererName);

      let currentPixelRatio = isSoftwareGl
        ? 1
        : isTvOrMobileGpu
          ? 1
          : Math.min(window.devicePixelRatio || 1, 1.5);

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl && !isTvOrMobileGpu,
          powerPreference: 'high-performance',
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setPixelRatio(currentPixelRatio);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = isTvOrMobileGpu ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
      renderer.setSize(container.clientWidth, container.clientHeight);
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

      const critter = CRITTER_ROSTER[(levelNumber - 1) % CRITTER_ROSTER.length];

      const scene = new THREE.Scene();
      const skyColor = new THREE.Color(
        levelNumber % 4 === 3 ? 0x22264b : levelNumber % 2 === 0 ? 0x1e5c4d : 0x2c6e49
      );
      scene.background = skyColor;
      scene.fog = new THREE.FogExp2(skyColor.getHex(), 0.018);

      // Studio Environment Map for metallic acorns & stars
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(
        58,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.1,
        78
      );
      camera.position.set(0, 3.8, 6.2);

      // Warm/Cool 3-Point Forest Lighting
      const hemi = new THREE.HemisphereLight(0xdbeafe, 0x14532d, 0.85);
      scene.add(hemi);

      const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
      sunLight.position.set(14, 24, 12);
      sunLight.castShadow = !isSoftwareGl;
      const shadowRes = isTvOrMobileGpu ? 512 : 1024;
      sunLight.shadow.mapSize.set(shadowRes, shadowRes);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 65;
      sunLight.shadow.camera.left = -14;
      sunLight.shadow.camera.right = 14;
      sunLight.shadow.camera.top = 20;
      sunLight.shadow.camera.bottom = -12;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
      scene.add(sunLight);
      scene.add(sunLight.target);

      const rimLight = new THREE.DirectionalLight(0x6ee7b7, 0.45);
      rimLight.position.set(-10, 8, -16);
      scene.add(rimLight);

      // Forest Ground Terrain extending wide beyond trail (never boxed in!)
      const maxAniso = isTvOrMobileGpu ? 2 : renderer.capabilities.getMaxAnisotropy();
      const groundTex = createForestGroundTexture(maxAniso);
      const groundGeo = new THREE.PlaneGeometry(72, TRAIL_LENGTH + 60);
      const groundMat = new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.92,
        metalness: 0.0,
      });
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, 0, -TRAIL_LENGTH * 0.5 + 8);
      ground.receiveShadow = true;
      scene.add(ground);

      // Instanced Forest Trees lining the trail & horizon (3-part composite instancing)
      const treeCount = isTvOrMobileGpu ? 136 : 190;
      const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 2.4, 6);
      trunkGeo.translate(0, 1.2, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 });
      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
      trunkInst.castShadow = !isSoftwareGl && !isTvOrMobileGpu;

      const lowerConeGeo = new THREE.ConeGeometry(1.55, 2.9, 7);
      lowerConeGeo.translate(0, 3.2, 0);
      const foliageMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.02 });
      const lowerConeInst = new THREE.InstancedMesh(lowerConeGeo, foliageMat, treeCount);
      lowerConeInst.castShadow = !isSoftwareGl && !isTvOrMobileGpu;

      const upperConeGeo = new THREE.ConeGeometry(1.12, 2.35, 7);
      upperConeGeo.translate(0, 4.75, 0);
      const upperConeInst = new THREE.InstancedMesh(upperConeGeo, foliageMat, treeCount);

      const treePalette = [0x15803d, 0x16a34a, 0x22c55e, 0x0f766e, 0x3f6212];
      let seed = levelNumber * 1337 + 91;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };

      for (let i = 0; i < treeCount; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const distFromTrail = 5.4 + rand() * 22;
        const tx = side * distFromTrail;
        const tz = 10 - rand() * (TRAIL_LENGTH + 32);
        const s = 0.85 + rand() * 0.45;

        _pos.set(tx, 0, tz);
        _quat.setFromEuler(new THREE.Euler(0, rand() * Math.PI * 2, 0));
        _scale.set(s, s * (0.9 + rand() * 0.25), s);
        _mat4.compose(_pos, _quat, _scale);

        trunkInst.setMatrixAt(i, _mat4);
        lowerConeInst.setMatrixAt(i, _mat4);
        upperConeInst.setMatrixAt(i, _mat4);

        _color.setHex(treePalette[Math.floor(rand() * treePalette.length)]);
        lowerConeInst.setColorAt(i, _color);
        _color.offsetHSL(0, 0, 0.05);
        upperConeInst.setColorAt(i, _color);
      }
      trunkInst.computeBoundingSphere();
      lowerConeInst.computeBoundingSphere();
      upperConeInst.computeBoundingSphere();
      scene.add(trunkInst, lowerConeInst, upperConeInst);

      // Ambient floating forest fireflies
      const fireflyCount = isTvOrMobileGpu ? 48 : 80;
      const fireflyGeo = new THREE.BufferGeometry();
      const fireflyPositions = new Float32Array(fireflyCount * 3);
      for (let i = 0; i < fireflyCount; i++) {
        fireflyPositions[i * 3] = (rand() - 0.5) * 18;
        fireflyPositions[i * 3 + 1] = 0.8 + rand() * 4.2;
        fireflyPositions[i * 3 + 2] = 4 - rand() * TRAIL_LENGTH;
      }
      fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
      const fireflyMat = new THREE.PointsMaterial({
        color: 0xfef08a,
        size: 0.16,
        transparent: true,
        opacity: 0.8,
      });
      const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
      scene.add(fireflies);

      // Hero Explorer Rig
      const shadowTex = createContactShadowTexture();
      const hero: HeroRig = createHeroExplorer(shadowTex);
      scene.add(hero.root);

      // Populate Forest Trail Obstacles (Logs, Boulders, Bounce Mushrooms) & Collectibles (Star-Berries, Golden Acorns)
      const obstacles: ObstacleEntity[] = [];
      const collectibles: CollectibleEntity[] = [];

      const lanes = [-2.5, 0, 2.5];
      for (let z = -12; z >= -(TRAIL_LENGTH - 14); z -= 11) {
        const laneIdx = Math.floor(rand() * 3);
        const laneX = lanes[laneIdx];
        const roll = rand();

        if (roll < 0.45) {
          const log = createFallenLogObstacle();
          log.position.set(laneX, 0, z);
          scene.add(log);
          obstacles.push({
            kind: 'log',
            mesh: log,
            x: laneX,
            z,
            halfW: 1.15,
            height: 0.82,
            hitCooldown: 0,
            clearedBonusAwarded: false,
          });

          // Floating Star-Berry right above the log to reward hopping over!
          const berry = createStarberryCollectible();
          berry.position.set(laneX, 1.75, z);
          scene.add(berry);
          collectibles.push({
            kind: 'berry',
            mesh: berry,
            x: laneX,
            y: 1.75,
            z,
            baseY: 1.75,
            collected: false,
            magnetized: false,
            phase: rand() * Math.PI * 2,
          });
        } else if (roll < 0.78) {
          const boulder = createBoulderObstacle();
          boulder.position.set(laneX, 0, z);
          scene.add(boulder);
          obstacles.push({
            kind: 'boulder',
            mesh: boulder,
            x: laneX,
            z,
            halfW: 0.9,
            height: 0.95,
            hitCooldown: 0,
            clearedBonusAwarded: false,
          });
        } else {
          const mush = createBounceMushroom();
          mush.position.set(laneX, 0, z);
          scene.add(mush);
          obstacles.push({
            kind: 'mushroom',
            mesh: mush,
            x: laneX,
            z,
            halfW: 0.85,
            height: 0.68,
            hitCooldown: 0,
            clearedBonusAwarded: false,
          });

          // Arc of 3 Star-Berries ahead for mushroom super-bounce!
          for (let b = 1; b <= 3; b++) {
            const arcY = 2.0 + Math.sin((b / 4) * Math.PI) * 1.9;
            const berry = createStarberryCollectible();
            berry.position.set(laneX, arcY, z - b * 2.1);
            scene.add(berry);
            collectibles.push({
              kind: 'berry',
              mesh: berry,
              x: laneX,
              y: arcY,
              z: z - b * 2.1,
              baseY: arcY,
              collected: false,
              magnetized: false,
              phase: b * 0.6,
            });
          }
        }

        // Add collectible Star-Berries & high Golden Acorns along open lanes
        const openLane = lanes[(laneIdx + 1 + Math.floor(rand() * 2)) % 3];
        const berry = createStarberryCollectible();
        berry.position.set(openLane, 0.85, z - 4.5);
        scene.add(berry);
        collectibles.push({
          kind: 'berry',
          mesh: berry,
          x: openLane,
          y: 0.85,
          z: z - 4.5,
          baseY: 0.85,
          collected: false,
          magnetized: false,
          phase: rand() * Math.PI * 2,
        });

        if (Math.abs(z) % 22 < 11) {
          const acornLane = lanes[Math.floor(rand() * 3)];
          const acorn = createGoldenAcornCollectible();
          acorn.position.set(acornLane, 2.15, z - 6.5);
          scene.add(acorn);
          collectibles.push({
            kind: 'acorn',
            mesh: acorn,
            x: acornLane,
            y: 2.15,
            z: z - 6.5,
            baseY: 2.15,
            collected: false,
            magnetized: false,
            phase: rand() * Math.PI * 2,
          });
        }
      }

      // Mid-Trail Bonus Puzzle Gate (at halfway) & Final Star Gate Clearing (at end of forest trail)
      const midGateZ = -(TRAIL_LENGTH * 0.5);
      const midGateGroup = createStarGateAndCritter(critter);
      const midCritter = midGateGroup.getObjectByName('waitingCritter');
      if (midCritter) midCritter.visible = false; // mid-gate is bonus archway
      midGateGroup.position.set(0, 0, midGateZ);
      scene.add(midGateGroup);

      const endGateZ = -TRAIL_LENGTH;
      const endGateGroup = createStarGateAndCritter(critter);
      endGateGroup.position.set(0, 0, endGateZ);
      scene.add(endGateGroup);

      // Pooled 3D burst particles
      const particleGeo = new THREE.OctahedronGeometry(0.14, 0);
      const particles3D: Particle3D[] = Array.from({ length: 48 }, () => {
        const mesh = new THREE.Mesh(
          particleGeo,
          new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
        );
        mesh.visible = false;
        scene.add(mesh);
        return { mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6, active: false };
      });

      const spawnBurst3D = (x: number, y: number, z: number, colorHex: number, count = 10) => {
        let spawned = 0;
        for (const p of particles3D) {
          if (p.active) continue;
          p.active = true;
          p.mesh.visible = true;
          (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
          p.mesh.position.set(x, y, z);
          const ang = (Math.PI * 2 * spawned) / count;
          p.vx = Math.cos(ang) * (2.2 + Math.random() * 2.5);
          p.vy = 2.5 + Math.random() * 3.5;
          p.vz = Math.sin(ang) * (2.2 + Math.random() * 2.5);
          p.life = 0.55;
          p.maxLife = 0.55;
          spawned++;
          if (spawned >= count) break;
        }
      };

      // Reset simulation state for this forest trail
      simRef.current = {
        ...simRef.current,
        playerX: 0,
        playerY: 0,
        playerZ: 0,
        velY: 0,
        onGround: true,
        forwardSpeed: 0,
        runCycle: 0,
        hearts: MAX_HEARTS,
        score: initialScore,
        berriesCollected: 0,
        berriesTotal: collectibles.length,
        invulnTimer: 0,
        grabTimer: 0,
        hitstopTimer: 0,
        shakeTimer: 0,
        squashY: 1,
        midGateTriggered: false,
        endGateTriggered: false,
        midGateOpen: false,
        endGateOpen: false,
        finished: false,
        queuedJump: false,
        queuedGrab: false,
        actionBanner: '',
        actionBannerTimer: 0,
      };

      callbacksRef.current.onHudUpdate({
        hearts: MAX_HEARTS,
        maxHearts: MAX_HEARTS,
        berriesCollected: 0,
        berriesTotal: collectibles.length,
        score: initialScore,
        progressPct: 0,
        isRunning: false,
        isGrabbing: false,
        actionLabel: '',
      });

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const handleResize = () => {
        if (!container) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      let frameId = 0;
      let lastTs = performance.now();
      let hudSyncAccum = 0;
      let lastHudSignature = '';
      let slowFrameScore = 0;
      let perfDowngradeTier = 0;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const tick = () => {
        const now = performance.now();
        const rawDt = (now - lastTs) / 1000;
        lastTs = now;
        const dt = Math.min(Math.max(rawDt, 0), 0.05);

        // Adaptive GPU scaler for constrained TV boxes/sticks: if sustained < 35fps, step down pixelRatio & shadow overhead
        if (!isSoftwareGl && perfDowngradeTier < 2 && rawDt > 0.029 && rawDt < 0.2) {
          slowFrameScore += 1;
          if (slowFrameScore >= 18) {
            slowFrameScore = 0;
            perfDowngradeTier += 1;
            if (perfDowngradeTier === 1) {
              currentPixelRatio = Math.min(currentPixelRatio, 0.8);
              renderer.setPixelRatio(currentPixelRatio);
              renderer.setSize(container.clientWidth, container.clientHeight, false);
            } else if (perfDowngradeTier === 2) {
              renderer.shadowMap.enabled = false;
              sunLight.castShadow = false;
            }
          }
        } else if (rawDt <= 0.022 && slowFrameScore > 0) {
          slowFrameScore = Math.max(0, slowFrameScore - 0.5);
        }

        const sim = simRef.current;
        const pausedOrModal =
          flagsRef.current.isPaused || flagsRef.current.hasActivePuzzle || sim.finished;

        if (!pausedOrModal) {
          if (sim.hitstopTimer > 0) {
            sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
          } else {
            // 1. Poll Hardware Gamepad / TV Joystick API across all connected pads
            let gpSteerX = 0;
            let gpSpeedBoost = 0;
            let anyJumpBtn = false;
            let anyGrabBtn = false;
            if (navigator.getGamepads) {
              const pads = navigator.getGamepads();
              for (const pad of pads) {
                if (!pad || !pad.connected) continue;
                const ax0 = pad.axes[0] ?? 0;
                const ax1 = pad.axes[1] ?? 0;
                if (Math.abs(ax0) > 0.16) gpSteerX = ax0;
                if (ax1 < -0.25) gpSpeedBoost = Math.max(gpSpeedBoost, Math.abs(ax1));
                if (pad.buttons[14]?.pressed) gpSteerX = -1;
                if (pad.buttons[15]?.pressed) gpSteerX = 1;
                if (pad.buttons[0]?.pressed || pad.buttons[1]?.pressed) anyJumpBtn = true;
                if (pad.buttons[2]?.pressed || pad.buttons[3]?.pressed) anyGrabBtn = true;
              }
            }
            if (anyJumpBtn && !sim.gamepadJumpPrev) sim.queuedJump = true;
            sim.gamepadJumpPrev = anyJumpBtn;
            if (anyGrabBtn && !sim.gamepadGrabPrev) sim.queuedGrab = true;
            sim.gamepadGrabPrev = anyGrabBtn;

            // 2. Combine Camera AI + TV Remote/Keyboard + Touch Joystick + Gamepad
            const keySteer = (sim.keyRight ? 1 : 0) - (sim.keyLeft ? 1 : 0);
            const combinedSteer = THREE.MathUtils.clamp(
              keySteer + sim.touchSteerX + gpSteerX + sim.visionSteerX,
              -1,
              1
            );

            // Running Speed: Camera AI drives speed from hand-running motions & stops when hands stop,
            // while Joystick / Remote / Touch provides steady forest jog + sprint boost
            let targetSpeed = 0;
            let cameraBraking = false;
            if (flagsRef.current.cameraEnabled && sim.visionRunIntensity > 0.08) {
              targetSpeed = 4.2 + sim.visionRunIntensity * 7.8;
            } else if (flagsRef.current.cameraEnabled) {
              const manualDrive =
                sim.keyUp || Math.abs(sim.touchSteerY) > 0.2 || gpSpeedBoost > 0;
              if (manualDrive) {
                targetSpeed = 7.8;
              } else if (!sim.onGround) {
                // Keep horizontal jump momentum while hands are lifted over an obstacle
                targetSpeed = sim.forwardSpeed;
              } else {
                targetSpeed = 0.0;
                cameraBraking = true;
              }
            } else {
              // TV Remote / Joystick / Tablet mode: fun forest trot + sprint when holding Up
              const sprint = sim.keyUp || gpSpeedBoost > 0.3 || sim.touchSteerY < -0.35;
              const slow = sim.keyDown || sim.touchSteerY > 0.35;
              targetSpeed = sprint ? 11.2 : slow ? 3.8 : 7.4;
            }

            const speedDamp = cameraBraking ? 13 : 6.5;
            sim.forwardSpeed = THREE.MathUtils.damp(sim.forwardSpeed, targetSpeed, speedDamp, dt);
            if (cameraBraking && sim.forwardSpeed < 0.14) {
              sim.forwardSpeed = 0;
            }
            sim.playerZ -= sim.forwardSpeed * dt;

            // Lateral steering across forest trail (-3.5m .. +3.5m)
            const steerRate = flagsRef.current.cameraEnabled ? 8.2 : 7.2;
            const targetX = THREE.MathUtils.clamp(
              sim.playerX + combinedSteer * steerRate * dt,
              -3.5,
              3.5
            );
            sim.playerX = THREE.MathUtils.damp(sim.playerX, targetX, 14, dt);

            // 3. Jump / Hop Action
            if (sim.queuedJump) {
              sim.queuedJump = false;
              if (sim.onGround) {
                sim.velY = 9.8;
                sim.onGround = false;
                sim.squashY = 1.28;
                soundEngine.playHop();
                spawnBurst3D(sim.playerX, 0.2, sim.playerZ, 0xd1fae5, 6);
              }
            }

            if (!sim.onGround) {
              sim.velY -= 24.5 * dt;
              sim.playerY += sim.velY * dt;
              if (sim.playerY <= 0) {
                sim.playerY = 0;
                sim.velY = 0;
                sim.onGround = true;
                sim.squashY = 0.76;
              }
            }

            // 4. Grab / Reach Action
            if (sim.queuedGrab || sim.visionGrab) {
              if (sim.queuedGrab && sim.grabTimer <= 0.05) {
                soundEngine.playCollect(2);
              }
              sim.queuedGrab = false;
              sim.grabTimer = 0.55;
            } else if (sim.grabTimer > 0) {
              sim.grabTimer = Math.max(0, sim.grabTimer - dt);
            }

            // 5. Timers & Animation
            if (sim.invulnTimer > 0) sim.invulnTimer = Math.max(0, sim.invulnTimer - dt);
            if (sim.shakeTimer > 0) sim.shakeTimer = Math.max(0, sim.shakeTimer - dt);
            if (sim.actionBannerTimer > 0) {
              sim.actionBannerTimer = Math.max(0, sim.actionBannerTimer - dt);
              if (sim.actionBannerTimer === 0) sim.actionBanner = '';
            }
            sim.squashY = THREE.MathUtils.damp(sim.squashY, 1, 14, dt);

            if (sim.forwardSpeed > 0.4) {
              sim.runCycle += dt * (4.5 + sim.forwardSpeed * 0.9);
            }

            // 6. Obstacles Collision & Hop-Over Bonus
            for (const ob of obstacles) {
              if (ob.hitCooldown > 0) ob.hitCooldown = Math.max(0, ob.hitCooldown - dt);

              const dz = Math.abs(sim.playerZ - ob.z);
              const dx = Math.abs(sim.playerX - ob.x);

              if (ob.kind === 'mushroom') {
                if (dz < 0.85 && dx < ob.halfW && sim.playerY < 0.95 && ob.hitCooldown <= 0) {
                  ob.hitCooldown = 0.6;
                  sim.velY = 13.8;
                  sim.onGround = false;
                  sim.squashY = 1.38;
                  sim.score += 60;
                  sim.actionBanner = 'SUPER BOUNCE +60!';
                  sim.actionBannerTimer = 1.1;
                  soundEngine.playBounce();
                  spawnBurst3D(ob.x, 0.8, ob.z, 0xfb7185, 12);
                  callbacksRef.current.onMissionEvent?.('bounce');
                }
                continue;
              }

              // Award Hop-Over Bonus when jumping cleanly above a log or boulder!
              if (
                !ob.clearedBonusAwarded &&
                sim.playerZ < ob.z - 0.5 &&
                dx < ob.halfW + 0.5 &&
                !sim.onGround
              ) {
                ob.clearedBonusAwarded = true;
                sim.score += 40;
                sim.actionBanner = 'GREAT HOP +40!';
                sim.actionBannerTimer = 0.9;
                callbacksRef.current.onMissionEvent?.('hop_obstacle');
              }

              // Collision check
              if (
                dz < 0.62 &&
                dx < ob.halfW &&
                sim.playerY < ob.height * 0.78 &&
                sim.invulnTimer <= 0 &&
                ob.hitCooldown <= 0
              ) {
                ob.hitCooldown = 0.8;
                sim.hearts = Math.max(0, sim.hearts - 1);
                sim.invulnTimer = 1.8;
                sim.hitstopTimer = 0.045;
                sim.shakeTimer = 0.28;
                sim.velY = 5.5;
                sim.onGround = false;
                sim.squashY = 0.65;
                sim.actionBanner = 'WATCH OUT!';
                sim.actionBannerTimer = 1.0;

                soundEngine.playBump();
                spawnBurst3D(sim.playerX, 0.7, sim.playerZ, 0xf43f5e, 10);

                if (sim.hearts <= 0) {
                  sim.finished = true;
                  setTimeout(() => {
                    callbacksRef.current.onGameOver(sim.score);
                  }, 420);
                }
              }
            }

            // 7. Collectibles & Magic Grab Magnet
            const isGrabbingNow = sim.grabTimer > 0;
            const collectRadius = isGrabbingNow ? 3.9 : 1.15;

            for (const c of collectibles) {
              if (c.collected) continue;
              // Skip animation/distance work for collectibles behind camera or hidden in fog
              if (!c.magnetized && (c.z > sim.playerZ + 8 || c.z < sim.playerZ - 58)) {
                continue;
              }
              c.phase += dt * 3.2;
              c.mesh.rotation.y += dt * 2.2;
              c.y = c.baseY + Math.sin(c.phase) * 0.16;

              const dz = c.z - sim.playerZ;
              if (c.magnetized || Math.abs(dz) < 4.5) {
                const dist = Math.hypot(
                  c.x - sim.playerX,
                  c.y - (sim.playerY + 0.85),
                  dz
                );

                if (dist < collectRadius && (isGrabbingNow || dist < 1.15)) {
                  c.magnetized = true;
                }
              }

              if (c.magnetized) {
                c.x = THREE.MathUtils.damp(c.x, sim.playerX, 16, dt);
                c.y = THREE.MathUtils.damp(c.y, sim.playerY + 0.85, 16, dt);
                c.z = THREE.MathUtils.damp(c.z, sim.playerZ, 16, dt);
                if (Math.hypot(c.x - sim.playerX, c.z - sim.playerZ) < 0.75) {
                  c.collected = true;
                  c.mesh.visible = false;
                  sim.berriesCollected++;
                  const pts = c.kind === 'acorn' ? 100 : 50;
                  sim.score += pts;
                  sim.actionBanner = c.kind === 'acorn' ? 'ACORN GRAB +100!' : 'BERRY +50!';
                  sim.actionBannerTimer = 0.85;
                  soundEngine.playCollect(sim.berriesCollected);
                  spawnBurst3D(
                    sim.playerX,
                    sim.playerY + 0.9,
                    sim.playerZ,
                    c.kind === 'acorn' ? 0xf59e0b : 0xfef08a,
                    9
                  );
                  callbacksRef.current.onMissionEvent?.('collect');
                }
              }

              c.mesh.position.set(c.x, c.y, c.z);
            }

            // 8. Star Gate Checkpoints (Mid-Forest Bonus Gate & End-of-Forest Rescue Gate)
            if (!sim.midGateTriggered && sim.playerZ <= midGateZ + 2.1) {
              sim.midGateTriggered = true;
              const puzzle = generatePuzzle(
                `mid-${levelNumber}`,
                0,
                0,
                true,
                flagsRef.current.ageTier,
                flagsRef.current.track,
                levelNumber * 73 + 11,
                levelNumber
              );
              callbacksRef.current.onOpenPuzzle(puzzle);
            }

            if (!sim.endGateTriggered && sim.playerZ <= endGateZ + 2.4) {
              sim.endGateTriggered = true;
              const puzzle = generatePuzzle(
                `end-${levelNumber}`,
                0,
                0,
                false,
                flagsRef.current.ageTier,
                flagsRef.current.track,
                levelNumber * 131 + 29,
                levelNumber
              );
              callbacksRef.current.onOpenPuzzle(puzzle);
            }
          }
        } else if (navigator.getGamepads) {
          const pads = navigator.getGamepads();
          let anyJumpBtn = false;
          let anyGrabBtn = false;
          for (const pad of pads) {
            if (!pad || !pad.connected) continue;
            if (pad.buttons[0]?.pressed || pad.buttons[1]?.pressed) anyJumpBtn = true;
            if (pad.buttons[2]?.pressed || pad.buttons[3]?.pressed) anyGrabBtn = true;
          }
          sim.gamepadJumpPrev = anyJumpBtn;
          sim.gamepadGrabPrev = anyGrabBtn;
        }

        // Update Gate Portals when unlocked
        const midPortal = midGateGroup.getObjectByName('gatePortal');
        if (midPortal) midPortal.visible = !sim.midGateOpen;
        const endPortal = endGateGroup.getObjectByName('gatePortal');
        if (endPortal) endPortal.visible = !sim.endGateOpen;

        const waitingCritter = endGateGroup.getObjectByName('waitingCritter');
        if (waitingCritter) {
          waitingCritter.position.y = 0.35 + Math.abs(Math.sin(now * 0.004)) * 0.25;
        }

        // Update 3D Hero Rig transforms & running kinematics
        hero.root.position.set(sim.playerX, 0, sim.playerZ);
        hero.bodyGroup.position.y = sim.playerY;
        const invSq = 1 / Math.max(0.6, Math.sqrt(sim.squashY));
        hero.bodyGroup.scale.set(invSq, sim.squashY, invSq);

        // Blinking when invulnerable after bump
        hero.bodyGroup.visible =
          sim.invulnTimer <= 0 || Math.floor(sim.invulnTimer * 14) % 2 === 0;

        // Running stride limbs
        const strideAmp = sim.onGround ? Math.min(0.85, sim.forwardSpeed * 0.085) : 0.35;
        hero.leftLeg.rotation.x = Math.sin(sim.runCycle) * strideAmp;
        hero.rightLeg.rotation.x = -Math.sin(sim.runCycle) * strideAmp;

        if (sim.grabTimer > 0) {
          // Reach arms forward/upward during Magic Grab!
          hero.leftArm.rotation.x = -1.65;
          hero.rightArm.rotation.x = -1.65;
          (hero.grabAura.material as THREE.MeshBasicMaterial).opacity = 0.72;
          hero.grabAura.scale.setScalar(1 + Math.sin(now * 0.02) * 0.12);
        } else {
          hero.leftArm.rotation.x = -Math.sin(sim.runCycle) * strideAmp * 0.9;
          hero.rightArm.rotation.x = Math.sin(sim.runCycle) * strideAmp * 0.9;
          (hero.grabAura.material as THREE.MeshBasicMaterial).opacity = 0;
        }

        hero.tail.rotation.y = Math.sin(now * 0.01) * 0.35;
        hero.leafSprout.rotation.z = Math.sin(now * 0.008) * 0.18;
        hero.shadowPlane.scale.setScalar(Math.max(0.45, 1 - sim.playerY * 0.2));

        // Update sun shadow window smoothly in quantized steps to reduce shadow shimmer & overhead
        if (Math.abs(sunLight.target.position.z - sim.playerZ) > 1.5) {
          sunLight.position.set(sim.playerX + 14, 24, sim.playerZ + 12);
          sunLight.target.position.set(sim.playerX, 0, sim.playerZ - 6);
        }

        // Update 3D burst particles
        for (const p of particles3D) {
          if (!p.active) continue;
          p.life -= dt;
          if (p.life <= 0) {
            p.active = false;
            p.mesh.visible = false;
            continue;
          }
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.vy -= 11 * dt;
          p.mesh.rotation.x += dt * 6;
          p.mesh.rotation.y += dt * 6;
          p.mesh.scale.setScalar(p.life / p.maxLife);
        }

        // Smooth Chase Camera with subtle FOV speed widen & shake
        const shakeX = sim.shakeTimer > 0 ? (Math.random() - 0.5) * 0.35 : 0;
        const shakeY = sim.shakeTimer > 0 ? (Math.random() - 0.5) * 0.35 : 0;

        const targetCamX = sim.playerX * 0.55 + shakeX;
        const targetCamY = 3.6 + sim.playerY * 0.45 + shakeY;
        const targetCamZ = sim.playerZ + 6.4;

        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 8, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 8, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 10, dt);
        camera.lookAt(sim.playerX * 0.65, 1.15 + sim.playerY * 0.35, sim.playerZ - 7.5);

        const targetFov = 56 + Math.min(7, sim.forwardSpeed * 0.55);
        if (Math.abs(camera.fov - targetFov) > 0.25) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt);
          camera.updateProjectionMatrix();
        }

        // Sync HUD every ~100ms ONLY when values actually change (avoids useless React re-renders on TV CPUs)
        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.1) {
          hudSyncAccum = 0;
          const pct = Math.min(100, Math.max(0, Math.round((-sim.playerZ / TRAIL_LENGTH) * 100)));
          const isRunning = sim.forwardSpeed > 1.2;
          const isGrabbing = sim.grabTimer > 0;
          const sig = `${sim.hearts}|${sim.berriesCollected}|${sim.score}|${pct}|${isRunning}|${isGrabbing}|${sim.actionBanner}`;
          if (sig !== lastHudSignature) {
            lastHudSignature = sig;
            callbacksRef.current.onHudUpdate({
              hearts: sim.hearts,
              maxHearts: MAX_HEARTS,
              berriesCollected: sim.berriesCollected,
              berriesTotal: sim.berriesTotal,
              score: sim.score,
              progressPct: pct,
              isRunning,
              isGrabbing,
              actionLabel: sim.actionBanner,
            });
          }
        }

        renderer.render(scene, camera);
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      frameId = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', handleResize);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        envTex.dispose();
        groundTex.dispose();
        shadowTex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, [levelNumber, initialScore]);

    // Swipe up on 3D canvas triggers Jump on tablets
    const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

    if (webglUnavailable) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#123326] text-emerald-50 p-6 text-center">
          <div>
            <h2 className="font-display font-extrabold text-2xl mb-2">
              3D Graphics Unavailable
            </h2>
            <p className="text-emerald-200 max-w-md">
              WebGL could not initialize on this device. Try refreshing or enabling hardware acceleration.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div
        className="relative w-full h-full overflow-hidden bg-[#1D4E3B]"
        onPointerDown={(e) => {
          swipeStartRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          if (!swipeStartRef.current) return;
          const dy = e.clientY - swipeStartRef.current.y;
          swipeStartRef.current = null;
          if (dy < -28) {
            soundEngine.unlock();
            simRef.current.queuedJump = true;
          }
        }}
      >
        {/* Isolated 3D WebGL Canvas Mount */}
        <div ref={mountRef} className="w-full h-full" />

        {/* Live Picture-in-Picture Camera AI Monitor (only when Camera Play is ON) */}
        {cameraEnabled && (
          <div className="pointer-events-none fixed bottom-4 left-4 z-20 w-[184px] sm:w-[216px] rounded-2xl overflow-hidden border-2 border-emerald-400/70 bg-[#0A1F18] shadow-xl">
            <div className="relative aspect-[4/3] bg-slate-900">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover -scale-x-100"
              />
              <canvas
                ref={overlayCanvasRef}
                width={216}
                height={162}
                className="absolute inset-0 w-full h-full"
              />
              {visionState.errorMessage && (
                <div className="absolute inset-0 flex items-center justify-center p-2 bg-slate-950/90 text-xs font-semibold text-amber-200 text-center">
                  {visionState.errorMessage}
                </div>
              )}
            </div>
            <div className="px-2.5 py-1.5 bg-[#0A1F18] space-y-0.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-emerald-100">
                <span>
                  {visionState.mode === 'ai-pose'
                    ? 'AI Pose'
                    : visionState.mode === 'motion-cv'
                      ? 'Motion CV'
                      : visionState.mode === 'initializing'
                        ? 'Starting...'
                        : 'Camera'}
                </span>
                <span className="text-amber-300">
                  {visionState.jumpActive
                    ? 'JUMP!'
                    : visionState.steerX < -0.25
                      ? 'LEFT'
                      : visionState.steerX > 0.25
                        ? 'RIGHT'
                        : visionState.runIntensity > 0.12
                          ? 'RUNNING'
                          : 'STOPPED'}
                </span>
              </div>
              <p className="text-[10px] leading-tight text-emerald-200/80">
                Pump hands: Run · Arms out: Steer · Lift hands: Jump
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
