import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ActionVisionEngine, DetectedActions } from '../game/actionVision';
import { soundEngine } from '../game/audio';
import { CRITTER_ROSTER } from '../game/curriculum';
import { drawGatePuzzle, prefetchAiPuzzleBank } from '../game/puzzleBank';
import {
  createBarkTexture,
  createBoulderObstacle,
  createBounceMushroom,
  createBuildingFacadeTexture,
  createCityBarrierObstacle,
  createCityBouncePad,
  createCityCrateObstacle,
  createCityGroundTexture,
  createCityPlazaGateAndCritter,
  createCitySkyTexture,
  createContactShadowTexture,
  createFallenLogObstacle,
  createForestGroundTexture,
  createForestSkyTexture,
  createGlowSpriteTexture,
  createGoldenAcornCollectible,
  createHeroExplorer,
  createMistParticleTexture,
  createStarberryCollectible,
  createStarGateAndCritter,
  createSunbeamTexture,
  HeroRig,
} from '../game/forestModels';
import { AgeTier, CritterInfo, GatePuzzle, LearningTrack, ScenarioKind, WeatherKind } from '../game/types';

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
  weather: WeatherKind;
}

export interface LevelSpeedSummary {
  clearSeconds: number;
  stageSpeedBonus: number;
  puzzleSpeedBonus: number;
}

export interface Forest3DHandle {
  triggerJump: () => void;
  triggerGrab: () => void;
  setTouchSteer: (x: number, y: number) => void;
  resolvePuzzle: (puzzle: GatePuzzle, firstTry: boolean, solveSeconds?: number) => void;
  penalizeScore: (points: number) => void;
  stepBackFromGate: () => void;
}

interface Forest3DCanvasProps {
  levelNumber: number;
  scenario?: ScenarioKind;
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
    critter: CritterInfo,
    speedSummary: LevelSpeedSummary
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

interface GateCheckpoint {
  id: string;
  z: number;
  isEnd: boolean;
  group: THREE.Group;
  triggered: boolean;
  open: boolean;
  categoryHint: 'math' | 'words' | 'science';
}

function getTrailLength(levelNumber: number): number {
  return 310 + Math.min(150, Math.max(0, levelNumber - 1) * 30);
}

const MAX_HEARTS = 3;

// Pre-allocated math helpers outside animation loop (zero GC)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _workColor = new THREE.Color();
const _clearFogColor = new THREE.Color();
const _mistFogColor = new THREE.Color();
const _rainFogColor = new THREE.Color();
const _clearSunColor = new THREE.Color(0xfff7d6);
const _mistSunColor = new THREE.Color(0xdbeafe);
const _rainSunColor = new THREE.Color(0x93c5fd);
const _clearHemiSky = new THREE.Color(0xfef9c3);
const _mistHemiSky = new THREE.Color(0xe2e8f0);
const _rainHemiSky = new THREE.Color(0x94a3b8);
const _clearHemiGround = new THREE.Color();
const _mistHemiGround = new THREE.Color(0x475569);
const _rainHemiGround = new THREE.Color(0x1e293b);

export const Forest3DCanvas = React.forwardRef<Forest3DHandle, Forest3DCanvasProps>(
  (
    {
      levelNumber,
      scenario = 'forest',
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
      scenario,
      ageTier,
      track,
      initialScore,
    });
    flagsRef.current = {
      isPaused,
      hasActivePuzzle,
      cameraEnabled,
      levelNumber,
      scenario,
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

    const gatesRef = useRef<GateCheckpoint[]>([]);

    // Live simulation controls & mutable state
    const simRef = useRef({
      playerX: 0,
      playerY: 0,
      playerZ: 0,
      velY: 0,
      onGround: true,
      forwardSpeed: 0,
      runCycle: 0,
      trailLength: getTrailLength(levelNumber),
      hearts: MAX_HEARTS,
      score: initialScore,
      berriesCollected: 0,
      berriesTotal: 0,
      invulnTimer: 0,
      grabTimer: 0,
      hitstopTimer: 0,
      shakeTimer: 0,
      squashY: 1,
      finished: false,
      activeRunSeconds: 0,
      puzzleSpeedBonusTotal: 0,
      celebrationActive: false,
      celebrationElapsed: 0,
      celebrationBurstStep: 0,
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
      resolvePuzzle: (puzzle: GatePuzzle, firstTry: boolean, solveSeconds = 10) => {
        const sim = simRef.current;
        const baseBonus = firstTry ? 200 : 120;
        const speedBonus = Math.max(0, Math.min(150, Math.round((16 - solveSeconds) * 12.5)));
        sim.score += baseBonus + speedBonus;
        sim.puzzleSpeedBonusTotal += speedBonus;
        soundEngine.playGateOpen();

        const matchedGate = gatesRef.current.find((g) => g.id === puzzle.id);
        if (matchedGate) {
          matchedGate.open = true;
        }

        const isEndGate = matchedGate ? matchedGate.isEnd : puzzle.id.startsWith('end-');
        if (!isEndGate) {
          sim.actionBanner =
            speedBonus > 0
              ? `Star Gate +${baseBonus} (Speed +${speedBonus}!)`
              : `Star Gate +${baseBonus}!`;
          sim.actionBannerTimer = 1.6;
        } else {
          const parSeconds = Math.round(sim.trailLength / 4.2);
          const stageSpeedBonus = Math.max(
            0,
            Math.min(350, Math.round((parSeconds - sim.activeRunSeconds) * 8))
          );
          sim.score += stageSpeedBonus;
          sim.finished = true;
          sim.celebrationActive = true;
          sim.celebrationElapsed = 0;
          sim.celebrationBurstStep = 0;
          sim.actionBanner =
            stageSpeedBonus > 0
              ? `STAGE CLEAR! Speed +${stageSpeedBonus}!`
              : 'STAGE CLEAR!';
          sim.actionBannerTimer = 1.6;
          soundEngine.playLevelWin();

          const critter = CRITTER_ROSTER[(flagsRef.current.levelNumber - 1) % CRITTER_ROSTER.length];
          const berryRatio = sim.berriesTotal > 0 ? sim.berriesCollected / sim.berriesTotal : 1;
          let starsEarned = 1;
          if (berryRatio >= 0.55 && sim.hearts >= 2) starsEarned = 2;
          if (berryRatio >= 0.85 && sim.hearts === MAX_HEARTS) starsEarned = 3;

          const clearSeconds = Math.max(1, Math.round(sim.activeRunSeconds));
          const puzzleSpeedBonus = sim.puzzleSpeedBonusTotal;

          setTimeout(() => {
            callbacksRef.current.onLevelComplete(
              sim.score,
              starsEarned,
              sim.berriesCollected,
              sim.berriesTotal,
              critter,
              { clearSeconds, stageSpeedBonus, puzzleSpeedBonus }
            );
          }, 1450);
        }
      },
      penalizeScore: (points: number) => {
        const sim = simRef.current;
        if (points <= 0 || sim.finished) return;
        sim.score = Math.max(0, sim.score - points);
        sim.actionBanner = `WRONG! -${points} PTS`;
        sim.actionBannerTimer = 1.25;
      },
      stepBackFromGate: () => {
        const sim = simRef.current;
        sim.playerZ += 4.5;
        sim.forwardSpeed = 0;
        for (const gate of gatesRef.current) {
          if (!gate.open) {
            gate.triggered = false;
          }
        }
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
      const isCity = scenario === 'city';

      const scene = new THREE.Scene();
      const biomeMod = levelNumber % 4;
      const clearFogHex = isCity
        ? biomeMod === 3
          ? 0x1e293b
          : biomeMod === 2
            ? 0x7c5848
            : 0x7dd3fc
        : biomeMod === 3
          ? 0x162436
          : biomeMod === 2
            ? 0x1e5c4d
            : 0x2a6640;
      const clearFogDensity = isCity ? 0.0135 : 0.0155;
      const mistFogDensity = isCity ? 0.031 : 0.034;
      const rainFogDensity = isCity ? 0.022 : 0.0235;

      _clearFogColor.setHex(clearFogHex);
      _mistFogColor.setHex(isCity ? 0x94a3b8 : 0x8fb5aa);
      _rainFogColor.setHex(isCity ? 0x334155 : 0x2f4f5c);
      _clearHemiGround.setHex(isCity ? 0x334155 : 0x14532d);

      const skyTex = isCity ? createCitySkyTexture(biomeMod) : createForestSkyTexture(biomeMod);
      scene.background = skyTex;
      const sceneFog = new THREE.FogExp2(clearFogHex, clearFogDensity);
      scene.fog = sceneFog;

      // Studio Environment Map for metallic acorns & stars
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(
        58,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.1,
        92
      );
      camera.position.set(0, 3.8, 6.2);

      // Sunlit Storybook 3-Point Lighting
      const baseHemiIntensity = isCity ? 1.08 : 1.0;
      const baseSunIntensity = isCity ? 2.15 : 2.05;
      const hemi = new THREE.HemisphereLight(0xfef9c3, _clearHemiGround.getHex(), baseHemiIntensity);
      scene.add(hemi);

      const sunLight = new THREE.DirectionalLight(0xfff7d6, baseSunIntensity);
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

      const rimLight = new THREE.DirectionalLight(isCity ? 0x7dd3fc : 0x6ee7b7, 0.55);
      rimLight.position.set(-10, 8, -16);
      scene.add(rimLight);

      const trailLength = getTrailLength(levelNumber);
      const lengthRatio = trailLength / 148;
      const runEntropy =
        Math.floor(Math.random() * 900000) + (Date.now() % 9973) + levelNumber * 173;

      // Quietly top up AI puzzle bank for this tier/track while the kid explores
      void prefetchAiPuzzleBank(
        flagsRef.current.ageTier,
        flagsRef.current.track,
        levelNumber
      );

      // Ground Terrain extending wide beyond the 3-lane avenue / forest trail
      const maxAniso = isTvOrMobileGpu ? 2 : renderer.capabilities.getMaxAnisotropy();
      const groundTex = isCity
        ? createCityGroundTexture(maxAniso, trailLength)
        : createForestGroundTexture(maxAniso, trailLength);
      const groundGeo = new THREE.PlaneGeometry(72, trailLength + 60);
      const groundMat = new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: isCity ? 0.82 : 0.9,
        metalness: isCity ? 0.08 : 0.0,
      });
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, 0, -trailLength * 0.5 + 8);
      ground.receiveShadow = true;
      scene.add(ground);

      let seed = levelNumber * 1337 + 91 + (isCity ? 503 : 0);
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };

      const disposableGeos: THREE.BufferGeometry[] = [groundGeo];
      const disposableMats: THREE.Material[] = [groundMat];

      if (isCity) {
        // City High-Rise Skyscrapers flanking both sides of the street (1 draw call per layer!)
        const bldgCount = Math.round((isTvOrMobileGpu ? 76 : 112) * lengthRatio);
        const facadeTex = createBuildingFacadeTexture();

        const towerGeo = new THREE.BoxGeometry(1, 1, 1);
        towerGeo.translate(0, 0.5, 0);
        const towerMat = new THREE.MeshStandardMaterial({
          map: facadeTex,
          roughness: 0.45,
          metalness: 0.22,
        });
        const towerInst = new THREE.InstancedMesh(towerGeo, towerMat, bldgCount);
        towerInst.castShadow = !isSoftwareGl && !isTvOrMobileGpu;
        towerInst.receiveShadow = true;

        const crownGeo = new THREE.BoxGeometry(0.72, 0.16, 0.72);
        crownGeo.translate(0, 1.08, 0);
        const crownMat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.55,
          metalness: 0.4,
        });
        const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, bldgCount);

        const spireGeo = new THREE.CylinderGeometry(0.03, 0.06, 0.22, 6);
        spireGeo.translate(0, 1.25, 0);
        const spireMat = new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.6,
          roughness: 0.25,
        });
        const spireInst = new THREE.InstancedMesh(spireGeo, spireMat, bldgCount);

        const towerPalette = [0xf8fafc, 0xe2e8f0, 0xdbeafe, 0xcbd5e1, 0xe0e7ff, 0xf1f5f9];
        for (let i = 0; i < bldgCount; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const rowLayer = i % 4 === 0 || i % 4 === 1 ? 0 : 1; // front & back city blocks
          const bx = side * (rowLayer === 0 ? 9.5 + rand() * 4.5 : 16.5 + rand() * 8.5);
          const bz = 14 - (i / bldgCount) * (trailLength + 44) + (rand() - 0.5) * 4.5;
          const bw = 4.2 + rand() * 3.6;
          const bd = 4.4 + rand() * 4.0;
          const bh = (rowLayer === 0 ? 15 : 22) + rand() * 26;

          _pos.set(bx, 0, bz);
          _quat.identity();
          _scale.set(bw, bh, bd);
          _mat4.compose(_pos, _quat, _scale);

          towerInst.setMatrixAt(i, _mat4);
          crownInst.setMatrixAt(i, _mat4);
          spireInst.setMatrixAt(i, _mat4);

          _color.setHex(towerPalette[Math.floor(rand() * towerPalette.length)]);
          towerInst.setColorAt(i, _color);
        }
        towerInst.computeBoundingSphere();
        crownInst.computeBoundingSphere();
        spireInst.computeBoundingSphere();
        scene.add(towerInst, crownInst, spireInst);

        // Tall Urban Streetlamps lining both sidewalks
        const lampCount = Math.max(26, Math.round(24 * lengthRatio));
        const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 3.6, 8);
        poleGeo.translate(0, 1.8, 0);
        const poleMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.45,
          metalness: 0.65,
        });
        const lampPoles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
        const bulbGeo = new THREE.SphereGeometry(0.22, 8, 8);
        const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
        const lampBulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCount);

        for (let i = 0; i < lampCount; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const lx = side * 4.65;
          const lz = -3 - i * (trailLength / lampCount);
          _pos.set(lx, 0, lz);
          _quat.identity();
          _scale.setScalar(1);
          _mat4.compose(_pos, _quat, _scale);
          lampPoles.setMatrixAt(i, _mat4);

          _pos.set(lx - side * 0.42, 3.5, lz);
          _mat4.compose(_pos, _quat, _scale);
          lampBulbs.setMatrixAt(i, _mat4);
        }
        lampPoles.computeBoundingSphere();
        lampBulbs.computeBoundingSphere();
        scene.add(lampPoles, lampBulbs);

        // Sidewalk Planter Trees framing the avenues
        const urbanTreeCount = Math.round((isTvOrMobileGpu ? 26 : 40) * lengthRatio);
        const uTrunkGeo = new THREE.CylinderGeometry(0.14, 0.18, 1.5, 7);
        uTrunkGeo.translate(0, 0.75, 0);
        const uTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
        const uTrunkInst = new THREE.InstancedMesh(uTrunkGeo, uTrunkMat, urbanTreeCount);

        const uCrownGeo = new THREE.IcosahedronGeometry(0.92, 1);
        uCrownGeo.translate(0, 2.05, 0);
        const uCrownMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });
        const uCrownInst = new THREE.InstancedMesh(uCrownGeo, uCrownMat, urbanTreeCount);

        for (let i = 0; i < urbanTreeCount; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const ux = side * 5.65;
          const uz = -7 - i * (trailLength / urbanTreeCount);
          _pos.set(ux, 0, uz);
          _quat.setFromEuler(new THREE.Euler(0, rand() * Math.PI * 2, 0));
          _scale.setScalar(0.85 + rand() * 0.3);
          _mat4.compose(_pos, _quat, _scale);
          uTrunkInst.setMatrixAt(i, _mat4);
          uCrownInst.setMatrixAt(i, _mat4);
        }
        uTrunkInst.computeBoundingSphere();
        uCrownInst.computeBoundingSphere();
        scene.add(uTrunkInst, uCrownInst);

        disposableGeos.push(towerGeo, crownGeo, spireGeo, poleGeo, bulbGeo, uTrunkGeo, uCrownGeo);
        disposableMats.push(towerMat, crownMat, spireMat, poleMat, bulbMat, uTrunkMat, uCrownMat);
      } else {
        // Instanced Storybook Forest Trees (bark-textured gnarled trunks + layered rounded canopy crowns)
        const treeCount = Math.round((isTvOrMobileGpu ? 116 : 168) * lengthRatio);
        const barkTex = createBarkTexture();
        const trunkGeo = new THREE.CylinderGeometry(0.28, 0.52, 3.0, 7);
        trunkGeo.translate(0, 1.5, 0);
        const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92 });
        const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
        trunkInst.castShadow = !isSoftwareGl && !isTvOrMobileGpu;

        const foliageMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.02 });
        const lowerCanopyGeo = new THREE.IcosahedronGeometry(1.75, 1);
        lowerCanopyGeo.scale(1.15, 0.82, 1.15);
        lowerCanopyGeo.translate(0, 3.65, 0);
        const canopyLowInst = new THREE.InstancedMesh(lowerCanopyGeo, foliageMat, treeCount);
        canopyLowInst.castShadow = !isSoftwareGl && !isTvOrMobileGpu;

        const upperCanopyGeo = new THREE.IcosahedronGeometry(1.32, 1);
        upperCanopyGeo.scale(1.05, 0.88, 1.05);
        upperCanopyGeo.translate(0.25, 4.95, -0.15);
        const canopyHighInst = new THREE.InstancedMesh(upperCanopyGeo, foliageMat, treeCount);

        const treePalette = [0x15803d, 0x16a34a, 0x22c55e, 0x4d7c0f, 0x0f766e];
        for (let i = 0; i < treeCount; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const distFromTrail = 5.3 + rand() * 22;
          const tx = side * distFromTrail;
          const tz = 10 - rand() * (trailLength + 32);
          const s = 0.9 + rand() * 0.55;

          _pos.set(tx, 0, tz);
          _quat.setFromEuler(new THREE.Euler(0, rand() * Math.PI * 2, 0));
          _scale.set(s, s * (0.9 + rand() * 0.28), s);
          _mat4.compose(_pos, _quat, _scale);

          trunkInst.setMatrixAt(i, _mat4);
          canopyLowInst.setMatrixAt(i, _mat4);
          canopyHighInst.setMatrixAt(i, _mat4);

          _color.setHex(treePalette[Math.floor(rand() * treePalette.length)]);
          canopyLowInst.setColorAt(i, _color);
          _color.offsetHSL(-0.02, 0.06, 0.09);
          canopyHighInst.setColorAt(i, _color);
        }
        trunkInst.computeBoundingSphere();
        canopyLowInst.computeBoundingSphere();
        canopyHighInst.computeBoundingSphere();
        scene.add(trunkInst, canopyLowInst, canopyHighInst);

        // Instanced Trailside Ferns, Wildflowers & Cozy Hanging Lanterns (1 draw call per layer!)
        const fernCount = Math.round((isTvOrMobileGpu ? 68 : 112) * lengthRatio);
        const fernGeo = new THREE.ConeGeometry(0.45, 0.72, 5);
        fernGeo.translate(0, 0.36, 0);
        const fernMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });
        const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
        for (let i = 0; i < fernCount; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const fx = side * (4.15 + rand() * 3.8);
          const fz = 6 - rand() * (trailLength + 12);
          const fs = 0.75 + rand() * 0.75;
          _pos.set(fx, 0, fz);
          _quat.setFromEuler(new THREE.Euler((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25));
          _scale.set(fs * 1.2, fs, fs * 1.2);
          _mat4.compose(_pos, _quat, _scale);
          fernInst.setMatrixAt(i, _mat4);
          _color.setHex(i % 3 === 0 ? 0x4ade80 : i % 2 === 0 ? 0x16a34a : 0x15803d);
          fernInst.setColorAt(i, _color);
        }
        fernInst.computeBoundingSphere();
        scene.add(fernInst);

        const flowerCount = Math.round((isTvOrMobileGpu ? 58 : 88) * lengthRatio);
        const flowerGeo = new THREE.SphereGeometry(0.14, 6, 5);
        const flowerMat = new THREE.MeshStandardMaterial({
          roughness: 0.4,
          emissive: 0x3b82f6,
          emissiveIntensity: 0.22,
        });
        const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
        for (let i = 0; i < flowerCount; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const px = side * (3.9 + rand() * 3.0);
          const pz = 4 - rand() * (trailLength + 8);
          _pos.set(px, 0.22 + rand() * 0.14, pz);
          _quat.identity();
          _scale.setScalar(0.8 + rand() * 0.65);
          _mat4.compose(_pos, _quat, _scale);
          flowerInst.setMatrixAt(i, _mat4);
          _color.setHex(i % 3 === 0 ? 0xfde047 : i % 2 === 0 ? 0x93c5fd : 0xf472b6);
          flowerInst.setColorAt(i, _color);
        }
        flowerInst.computeBoundingSphere();
        scene.add(flowerInst);

        // Cozy Glowing Woodland Lantern Posts lining the path
        const lanternCount = Math.max(24, Math.round(22 * lengthRatio));
        const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.9, 6);
        postGeo.translate(0, 0.95, 0);
        const postMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
        const lanternPosts = new THREE.InstancedMesh(postGeo, postMat, lanternCount);
        const orbGeo = new THREE.SphereGeometry(0.17, 8, 8);
        const orbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        const lanternOrbs = new THREE.InstancedMesh(orbGeo, orbMat, lanternCount);
        for (let i = 0; i < lanternCount; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const lx = side * 4.35;
          const lz = -4 - i * (trailLength / lanternCount);
          _pos.set(lx, 0, lz);
          _quat.identity();
          _scale.setScalar(1);
          _mat4.compose(_pos, _quat, _scale);
          lanternPosts.setMatrixAt(i, _mat4);
          _pos.set(lx - side * 0.12, 1.82, lz);
          _mat4.compose(_pos, _quat, _scale);
          lanternOrbs.setMatrixAt(i, _mat4);
        }
        lanternPosts.computeBoundingSphere();
        lanternOrbs.computeBoundingSphere();
        scene.add(lanternPosts, lanternOrbs);

        disposableGeos.push(trunkGeo, lowerCanopyGeo, upperCanopyGeo, fernGeo, flowerGeo, postGeo, orbGeo);
        disposableMats.push(trunkMat, foliageMat, fernMat, flowerMat, postMat, orbMat);
      }

      // Soft Sunlit God-Ray Shafts slanting down over the path (dimmed automatically in misty/rainy weather)
      const sunbeamTex = createSunbeamTexture();
      const sunbeamsGroup = new THREE.Group();
      const baseBeamOpacity = biomeMod === 3 ? 0.14 : 0.28;
      const beamMat = new THREE.MeshBasicMaterial({
        map: sunbeamTex,
        transparent: true,
        opacity: baseBeamOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beamGeo = new THREE.PlaneGeometry(5.5, 16);
      for (let i = 0; i < 4; i++) {
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(1.5 + (i % 2) * 2.2, 6.2, -10 - i * 11);
        beam.rotation.set(0.12, 0.25, -0.34);
        sunbeamsGroup.add(beam);
      }
      scene.add(sunbeamsGroup);
      disposableGeos.push(beamGeo);
      disposableMats.push(beamMat);

      // Ambient Soft-Glow Firefly / City-Sparkle Fairy Lights
      const glowTex = createGlowSpriteTexture();
      const fireflyCount = Math.round((isTvOrMobileGpu ? 46 : 78) * lengthRatio);
      const fireflyGeo = new THREE.BufferGeometry();
      const fireflyPositions = new Float32Array(fireflyCount * 3);
      for (let i = 0; i < fireflyCount; i++) {
        fireflyPositions[i * 3] = (rand() - 0.5) * 18;
        fireflyPositions[i * 3 + 1] = 0.7 + rand() * 4.4;
        fireflyPositions[i * 3 + 2] = 4 - rand() * trailLength;
      }
      fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
      const fireflyMat = new THREE.PointsMaterial({
        map: glowTex,
        color: isCity ? 0xbae6fd : 0xfef08a,
        size: 0.42,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
      scene.add(fireflies);
      disposableGeos.push(fireflyGeo);
      disposableMats.push(fireflyMat);

      // Dynamic Weather Particles (1 draw call for rain streaks + 1 for rain splashes + 1 for drifting mist)
      const rainCount = isTvOrMobileGpu ? 220 : 340;
      const rainPositions = new Float32Array(rainCount * 6);
      const rainSeeds = new Float32Array(rainCount * 3);
      for (let i = 0; i < rainCount; i++) {
        const rx = (rand() - 0.5) * 28;
        const ry = rand() * 15;
        const rz = 6 - rand() * 42;
        rainSeeds[i * 3] = rx;
        rainSeeds[i * 3 + 1] = ry;
        rainSeeds[i * 3 + 2] = rz;
        rainPositions[i * 6] = rx;
        rainPositions[i * 6 + 1] = ry;
        rainPositions[i * 6 + 2] = rz;
        rainPositions[i * 6 + 3] = rx + 0.14;
        rainPositions[i * 6 + 4] = ry + 0.85;
        rainPositions[i * 6 + 5] = rz + 0.08;
      }
      const rainGeo = new THREE.BufferGeometry();
      const rainPosAttr = new THREE.BufferAttribute(rainPositions, 3);
      rainPosAttr.setUsage(THREE.DynamicDrawUsage);
      rainGeo.setAttribute('position', rainPosAttr);
      const rainMat = new THREE.LineBasicMaterial({
        color: 0xcbeafe,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const rainLines = new THREE.LineSegments(rainGeo, rainMat);
      rainLines.frustumCulled = false;
      rainLines.visible = false;
      scene.add(rainLines);

      const splashCount = isTvOrMobileGpu ? 45 : 70;
      const splashPositions = new Float32Array(splashCount * 3);
      const splashPhases = new Float32Array(splashCount);
      for (let i = 0; i < splashCount; i++) {
        splashPositions[i * 3] = (rand() - 0.5) * 16;
        splashPositions[i * 3 + 1] = 0.08;
        splashPositions[i * 3 + 2] = 4 - rand() * 34;
        splashPhases[i] = rand();
      }
      const splashGeo = new THREE.BufferGeometry();
      const splashPosAttr = new THREE.BufferAttribute(splashPositions, 3);
      splashPosAttr.setUsage(THREE.DynamicDrawUsage);
      splashGeo.setAttribute('position', splashPosAttr);
      const splashMat = new THREE.PointsMaterial({
        map: glowTex,
        color: 0xbae6fd,
        size: 0.28,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const splashPoints = new THREE.Points(splashGeo, splashMat);
      splashPoints.frustumCulled = false;
      splashPoints.visible = false;
      scene.add(splashPoints);

      const mistTex = createMistParticleTexture();
      const mistCount = isTvOrMobileGpu ? 58 : 88;
      const mistPositions = new Float32Array(mistCount * 3);
      const mistDrifts = new Float32Array(mistCount);
      for (let i = 0; i < mistCount; i++) {
        mistPositions[i * 3] = (rand() - 0.5) * 28;
        mistPositions[i * 3 + 1] = 1.1 + rand() * 3.8;
        mistPositions[i * 3 + 2] = 4 - rand() * 48;
        mistDrifts[i] = (i % 2 === 0 ? 1 : -1) * (0.45 + rand() * 0.75);
      }
      const mistGeo = new THREE.BufferGeometry();
      const mistPosAttr = new THREE.BufferAttribute(mistPositions, 3);
      mistPosAttr.setUsage(THREE.DynamicDrawUsage);
      mistGeo.setAttribute('position', mistPosAttr);
      const mistMat = new THREE.PointsMaterial({
        map: mistTex,
        color: 0xe2e8f0,
        size: 7.4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mistPoints = new THREE.Points(mistGeo, mistMat);
      mistPoints.frustumCulled = false;
      mistPoints.visible = false;
      scene.add(mistPoints);

      disposableGeos.push(rainGeo, splashGeo, mistGeo);
      disposableMats.push(rainMat, splashMat, mistMat);

      // Hero Explorer Rig
      const shadowTex = createContactShadowTexture();
      const hero: HeroRig = createHeroExplorer(shadowTex);
      scene.add(hero.root);

      // Build Star Gate Checkpoints along the extended trail (3 gates on early levels, 4 gates from Level 3+)
      const gateFractions = levelNumber >= 3 ? [0.26, 0.51, 0.76, 1.0] : [0.34, 0.68, 1.0];
      const categoryCycle: Array<'math' | 'words' | 'science'> = ['math', 'words', 'science'];
      const gates: GateCheckpoint[] = gateFractions.map((frac, idx) => {
        const isEnd = idx === gateFractions.length - 1;
        const gz = -(trailLength * frac);
        const group = isCity
          ? createCityPlazaGateAndCritter(critter)
          : createStarGateAndCritter(critter);
        if (!isEnd) {
          const bonusCritter = group.getObjectByName('waitingCritter');
          if (bonusCritter) bonusCritter.visible = false;
        }
        group.position.set(0, 0, gz);
        scene.add(group);
        return {
          id: isEnd ? `end-${levelNumber}` : `gate-${levelNumber}-${idx}`,
          z: gz,
          isEnd,
          group,
          triggered: false,
          open: false,
          categoryHint: categoryCycle[(levelNumber + idx + runEntropy) % 3],
        };
      });
      gatesRef.current = gates;

      // Populate Forest Trail Obstacles (Logs, Boulders, Bounce Mushrooms) & Collectibles (Star-Berries, Golden Acorns)
      const obstacles: ObstacleEntity[] = [];
      const collectibles: CollectibleEntity[] = [];

      const lanes = [-2.5, 0, 2.5];
      for (let z = -12; z >= -(trailLength - 14); z -= 11) {
        // Leave clear welcoming clearings around every Star Gate archway
        if (gates.some((g) => Math.abs(z - g.z) < 5.5)) {
          continue;
        }
        const laneIdx = Math.floor(rand() * 3);
        const laneX = lanes[laneIdx];
        const roll = rand();

        if (roll < 0.45) {
          const log = isCity ? createCityBarrierObstacle() : createFallenLogObstacle();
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

          // Floating Star-Berry right above the obstacle to reward hopping over!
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
          const boulder = isCity ? createCityCrateObstacle() : createBoulderObstacle();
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
          const mush = isCity ? createCityBouncePad() : createBounceMushroom();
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
        trailLength,
        hearts: MAX_HEARTS,
        score: initialScore,
        berriesCollected: 0,
        berriesTotal: collectibles.length,
        invulnTimer: 0,
        grabTimer: 0,
        hitstopTimer: 0,
        shakeTimer: 0,
        squashY: 1,
        finished: false,
        activeRunSeconds: 0,
        puzzleSpeedBonusTotal: 0,
        celebrationActive: false,
        celebrationElapsed: 0,
        celebrationBurstStep: 0,
        queuedJump: false,
        queuedGrab: false,
        actionBanner: '',
        actionBannerTimer: 0,
      };

      // Weather Cycle State Machine (smoothly alternates between Clear, Misty, and Rainy)
      const weatherPool: WeatherKind[] = ['clear', 'misty', 'rainy'];
      let currentWeather: WeatherKind = 'clear';
      let weatherTimer = 8 + rand() * 4;
      let mistBlend = 0;
      let rainBlend = 0;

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
        weather: currentWeather,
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
          sim.activeRunSeconds += dt;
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
                  sim.actionBanner = isCity ? 'SPRING BOOST +60!' : 'SUPER BOUNCE +60!';
                  sim.actionBannerTimer = 1.1;
                  soundEngine.playBounce();
                  spawnBurst3D(ob.x, 0.8, ob.z, isCity ? 0x38bdf8 : 0xfb7185, 12);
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

            // 8. Multi-Gate Star Gate Checkpoints (Bonus Star Gates + Final Rescue Gate)
            for (let gIdx = 0; gIdx < gates.length; gIdx++) {
              const gate = gates[gIdx];
              const triggerLead = gate.isEnd ? 2.4 : 2.1;
              if (!gate.triggered && sim.playerZ <= gate.z + triggerLead) {
                gate.triggered = true;
                const puzzle = drawGatePuzzle({
                  id: gate.id,
                  isBonusChest: !gate.isEnd,
                  ageTier: flagsRef.current.ageTier,
                  track: flagsRef.current.track,
                  seed: runEntropy + gIdx * 997 + levelNumber * 131,
                  levelNumber,
                  preferredCategory: gate.categoryHint,
                });
                callbacksRef.current.onOpenPuzzle(puzzle);
                break;
              }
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

        // Update Gate Portals when unlocked & animate swirling cosmic vortex
        for (const gate of gates) {
          const portal = gate.group.getObjectByName('gatePortal');
          if (portal) {
            portal.visible = !gate.open;
            if (portal.visible) portal.rotation.z -= dt * 0.85;
          }
          if (gate.isEnd) {
            const waitingCritter = gate.group.getObjectByName('waitingCritter');
            if (waitingCritter) {
              waitingCritter.position.y =
                0.36 +
                Math.abs(Math.sin(now * (sim.celebrationActive ? 0.013 : 0.004))) *
                  (sim.celebrationActive ? 0.68 : 0.25);
              if (sim.celebrationActive) {
                waitingCritter.rotation.y = Math.sin(sim.celebrationElapsed * 7) * 0.45;
              }
            }
          }
        }

        // Joyful 3D firework bursts during Stage Clear celebration
        if (sim.celebrationActive && !flagsRef.current.isPaused) {
          sim.celebrationElapsed += dt;
          const burstStep = Math.floor(sim.celebrationElapsed / 0.26);
          if (burstStep > sim.celebrationBurstStep) {
            sim.celebrationBurstStep = burstStep;
            const fireworkColors = [0xfde047, 0xf472b6, 0x38bdf8, 0x4ade80];
            const colorHex = fireworkColors[burstStep % fireworkColors.length];
            const offsetSide = burstStep % 2 === 0 ? -1.9 : 1.9;
            spawnBurst3D(sim.playerX + offsetSide, 2.2 + (burstStep % 3) * 0.7, sim.playerZ - 2.4, colorHex, 14);
          }
        }

        // Slide sunlit canopy god-ray window smoothly alongside the player
        sunbeamsGroup.position.z = Math.round(sim.playerZ / 10) * 10;

        // Update 3D Hero Rig transforms & running kinematics
        hero.root.position.set(sim.playerX, 0, sim.playerZ);
        if (sim.celebrationActive) {
          hero.bodyGroup.position.y = Math.abs(Math.sin(sim.celebrationElapsed * 8)) * 0.85;
          hero.bodyGroup.rotation.y = Math.sin(sim.celebrationElapsed * 6) * 0.48;
          hero.bodyGroup.scale.setScalar(1);
          hero.bodyGroup.visible = true;
          hero.leftLeg.rotation.x = Math.sin(sim.celebrationElapsed * 12) * 0.35;
          hero.rightLeg.rotation.x = -Math.sin(sim.celebrationElapsed * 12) * 0.35;
          hero.leftArm.rotation.x = -2.25 + Math.sin(sim.celebrationElapsed * 14) * 0.3;
          hero.rightArm.rotation.x = -2.25 - Math.sin(sim.celebrationElapsed * 14) * 0.3;
          (hero.grabAura.material as THREE.MeshBasicMaterial).opacity = 0.55;
        } else {
          hero.bodyGroup.position.y = sim.playerY;
          hero.bodyGroup.rotation.y = 0;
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

        // Dynamic Weather Cycle: randomly shifts between Clear, Misty, and Rainy
        if (!pausedOrModal) {
          weatherTimer -= dt;
          if (weatherTimer <= 0) {
            const others = weatherPool.filter((w) => w !== currentWeather);
            currentWeather = others[Math.floor(Math.random() * others.length)];
            weatherTimer = 12 + Math.random() * 7;
          }
        }
        mistBlend = THREE.MathUtils.damp(mistBlend, currentWeather === 'misty' ? 1 : 0, 1.4, dt);
        rainBlend = THREE.MathUtils.damp(rainBlend, currentWeather === 'rainy' ? 1 : 0, 1.4, dt);

        // Blend Fog, Sunlight, Hemisphere Ambient, God-Rays, and Exposure cleanly without allocations
        _workColor.copy(_clearFogColor).lerp(_mistFogColor, mistBlend).lerp(_rainFogColor, rainBlend);
        sceneFog.color.copy(_workColor);
        sceneFog.density =
          clearFogDensity +
          mistBlend * (mistFogDensity - clearFogDensity) +
          rainBlend * (rainFogDensity - clearFogDensity);

        sunLight.color.copy(_clearSunColor).lerp(_mistSunColor, mistBlend).lerp(_rainSunColor, rainBlend);
        sunLight.intensity =
          baseSunIntensity + mistBlend * (1.08 - baseSunIntensity) + rainBlend * (0.72 - baseSunIntensity);

        hemi.color.copy(_clearHemiSky).lerp(_mistHemiSky, mistBlend).lerp(_rainHemiSky, rainBlend);
        hemi.groundColor.copy(_clearHemiGround).lerp(_mistHemiGround, mistBlend).lerp(_rainHemiGround, rainBlend);
        hemi.intensity =
          baseHemiIntensity + mistBlend * (0.86 - baseHemiIntensity) + rainBlend * (0.68 - baseHemiIntensity);

        beamMat.opacity = Math.max(0, baseBeamOpacity * (1 - mistBlend * 0.72 - rainBlend));
        renderer.toneMappingExposure = 1.12 - mistBlend * 0.14 - rainBlend * 0.24;

        // Rain Particle Animation (streaks + ground splash droplets)
        const rainOpacity = rainBlend * 0.68;
        rainLines.visible = rainOpacity > 0.02;
        splashPoints.visible = rainOpacity > 0.05;
        if (rainLines.visible) {
          rainMat.opacity = rainOpacity;
          splashMat.opacity = rainBlend * 0.55;
          if (!pausedOrModal) {
            for (let i = 0; i < rainCount; i++) {
              let rx = rainSeeds[i * 3];
              let ry = rainSeeds[i * 3 + 1] - (18 + (i % 5) * 1.5) * dt;
              let rz = rainSeeds[i * 3 + 2];
              rx -= 2.2 * dt;

              if (ry < 0) {
                ry += 15;
                rx = sim.playerX + (((i * 73) % 280) / 10 - 14);
                rz = sim.playerZ + 6 - ((i * 41) % 42);
              } else {
                if (rz > sim.playerZ + 7) rz -= 42;
                else if (rz < sim.playerZ - 35) rz += 42;
                if (rx > sim.playerX + 14.5) rx -= 29;
                else if (rx < sim.playerX - 14.5) rx += 29;
              }
              rainSeeds[i * 3] = rx;
              rainSeeds[i * 3 + 1] = ry;
              rainSeeds[i * 3 + 2] = rz;

              const pIdx = i * 6;
              rainPositions[pIdx] = rx;
              rainPositions[pIdx + 1] = ry;
              rainPositions[pIdx + 2] = rz;
              rainPositions[pIdx + 3] = rx + 0.14;
              rainPositions[pIdx + 4] = ry + 0.88;
              rainPositions[pIdx + 5] = rz + 0.08;
            }
            rainPosAttr.needsUpdate = true;

            for (let i = 0; i < splashCount; i++) {
              splashPhases[i] += dt * (2.6 + (i % 4) * 0.5);
              if (splashPhases[i] >= 1) {
                splashPhases[i] -= 1;
                splashPositions[i * 3] = sim.playerX + (((i * 97) % 160) / 10 - 8);
                splashPositions[i * 3 + 2] = sim.playerZ + 4 - ((i * 53) % 34);
              }
              splashPositions[i * 3 + 1] = 0.04 + Math.sin(splashPhases[i] * Math.PI) * 0.22;
            }
            splashPosAttr.needsUpdate = true;
          }
        }

        // Misty Cloud Wisps drifting gently over trail
        const mistOpacity = mistBlend * 0.36;
        mistPoints.visible = mistOpacity > 0.02;
        if (mistPoints.visible) {
          mistMat.opacity = mistOpacity;
          if (!pausedOrModal) {
            for (let i = 0; i < mistCount; i++) {
              let mx = mistPositions[i * 3] + mistDrifts[i] * dt;
              let mz = mistPositions[i * 3 + 2];
              if (mx > sim.playerX + 15) mx -= 30;
              else if (mx < sim.playerX - 15) mx += 30;
              if (mz > sim.playerZ + 6) mz -= 48;
              else if (mz < sim.playerZ - 42) mz += 48;
              mistPositions[i * 3] = mx;
              mistPositions[i * 3 + 2] = mz;
            }
            mistPosAttr.needsUpdate = true;
          }
        }

        // Sync HUD every ~100ms ONLY when values actually change (avoids useless React re-renders on TV CPUs)
        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.1) {
          hudSyncAccum = 0;
          const pct = Math.min(100, Math.max(0, Math.round((-sim.playerZ / trailLength) * 100)));
          const isRunning = sim.forwardSpeed > 1.2;
          const isGrabbing = sim.grabTimer > 0;
          const sig = `${sim.hearts}|${sim.berriesCollected}|${sim.score}|${pct}|${isRunning}|${isGrabbing}|${sim.actionBanner}|${currentWeather}`;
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
              weather: currentWeather,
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
        for (const g of disposableGeos) g.dispose();
        for (const m of disposableMats) m.dispose();
        envTex.dispose();
        skyTex.dispose();
        groundTex.dispose();
        shadowTex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, [levelNumber, initialScore, scenario]);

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
