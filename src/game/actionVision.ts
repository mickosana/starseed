import { FilesetResolver, PoseLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';

export type VisionEngineMode = 'off' | 'initializing' | 'ai-pose' | 'motion-cv' | 'error';

export interface DetectedActions {
  mode: VisionEngineMode;
  runIntensity: number; // 0..1 continuous hand-running cadence (0 = stopped)
  jumpPulse: boolean; // edge-triggered jump when lifting hands
  jumpActive: boolean; // true briefly / while hands are lifted up
  grabActive: boolean; // auto-reach aura during jump or wide hand stretch
  steerX: number; // -1..1 stretching left hand (-1) or right hand (+1)
  confidence: number;
  errorMessage?: string;
}

const MEDIAPIPE_WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

const POSE_CONNECTIONS: Array<[number, number]> = [
  [11, 12], // shoulders
  [11, 13],
  [13, 15], // left arm
  [12, 14],
  [14, 16], // right arm
  [11, 23],
  [12, 24], // torso
  [23, 24], // hips
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class ActionVisionEngine {
  private landmarker: PoseLandmarker | null = null;
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private overlayCanvas: HTMLCanvasElement | null = null;
  private offscreenCanvas: HTMLCanvasElement;
  private offscreenCtx: CanvasRenderingContext2D | null;
  private prevLuma: Uint8Array | null = null;
  private bgLuma: Float32Array | null = null;

  private mode: VisionEngineMode = 'off';
  private errorMessage: string | undefined;
  private running = false;
  private timerId = 0;

  // Hand & upper-body tracking state
  private hasPrevArmSample = false;
  private prevLWristX = 0.5;
  private prevLWristY = 0.5;
  private prevRWristX = 0.5;
  private prevRWristY = 0.5;
  private prevLElbowX = 0.5;
  private prevLElbowY = 0.5;
  private prevRElbowX = 0.5;
  private prevRElbowY = 0.5;
  private prevShoulderY = 0.45;

  private smoothedArmSpeed = 0;
  private lastPumpActiveAt = 0;
  private runEnergy = 0;

  private handsWereUp = false;
  private handsUpHoldMs = 0;
  private lastJumpAt = 0;
  private pendingJump = false;
  private jumpDisplayTimer = 0;

  private grabTimer = 0;
  private steerSmoothed = 0;
  private lastSampleTs = 0;

  private onActionsCallback: ((actions: DetectedActions) => void) | null = null;

  constructor() {
    this.offscreenCanvas = document.createElement('canvas');
    this.offscreenCanvas.width = 64;
    this.offscreenCanvas.height = 48;
    this.offscreenCtx = this.offscreenCanvas.getContext('2d', { willReadFrequently: true });
  }

  public attachElements(video: HTMLVideoElement | null, overlay: HTMLCanvasElement | null): void {
    this.videoEl = video;
    this.overlayCanvas = overlay;
    if (this.videoEl && this.stream && this.videoEl.srcObject !== this.stream) {
      this.videoEl.srcObject = this.stream;
      this.videoEl.play().catch(() => {});
    }
  }

  public getMode(): VisionEngineMode {
    return this.mode;
  }

  public async start(onActions: (actions: DetectedActions) => void): Promise<void> {
    this.onActionsCallback = onActions;
    if (this.running) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.mode = 'error';
      this.errorMessage = 'Camera is unavailable on this device.';
      this.emitState(0);
      return;
    }

    this.mode = 'initializing';
    this.errorMessage = undefined;
    this.emitState(0);

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 480 },
          height: { ideal: 360 },
          facingMode: 'user',
        },
        audio: false,
      });
    } catch {
      this.mode = 'error';
      this.errorMessage = 'Camera permission denied. Use TV Remote, Joystick, or Touch!';
      this.emitState(0);
      return;
    }

    if (this.videoEl) {
      this.videoEl.srcObject = this.stream;
      await this.videoEl.play().catch(() => {});
    }

    // Attempt to initialize MediaPipe PoseLandmarker (GPU first, then CPU), falling back cleanly to local CV
    try {
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN);
      try {
        this.landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      } catch {
        this.landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      }
      this.mode = 'ai-pose';
    } catch {
      // Seamless local computer-vision fallback so action detection still works offline
      this.landmarker = null;
      this.mode = 'motion-cv';
    }

    this.resetTrackingState();
    this.running = true;
    this.lastSampleTs = performance.now();
    this.scheduleLoop();
  }

  public stop(): void {
    this.running = false;
    window.clearTimeout(this.timerId);
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
    if (this.landmarker) {
      try {
        this.landmarker.close();
      } catch {
        // Ignore close error
      }
      this.landmarker = null;
    }
    this.prevLuma = null;
    this.bgLuma = null;
    this.mode = 'off';
    this.resetTrackingState();
  }

  private resetTrackingState(): void {
    this.hasPrevArmSample = false;
    this.smoothedArmSpeed = 0;
    this.lastPumpActiveAt = 0;
    this.runEnergy = 0;
    this.handsWereUp = false;
    this.handsUpHoldMs = 0;
    this.pendingJump = false;
    this.jumpDisplayTimer = 0;
    this.grabTimer = 0;
    this.steerSmoothed = 0;
  }

  private scheduleLoop(): void {
    if (!this.running) return;
    // Process at ~22 FPS to keep CPU/GPU crisp for the 3D forest
    this.timerId = window.setTimeout(() => {
      this.processFrame();
      this.scheduleLoop();
    }, 45);
  }

  private processFrame(): void {
    if (!this.running || !this.videoEl || this.videoEl.readyState < 2) return;

    const now = performance.now();
    const dt = Math.min(0.15, Math.max(0.016, (now - this.lastSampleTs) / 1000));
    this.lastSampleTs = now;

    if (this.landmarker && this.mode === 'ai-pose') {
      try {
        const result = this.landmarker.detectForVideo(this.videoEl, now);
        const landmarks = result.landmarks?.[0];
        if (landmarks && landmarks.length >= 17) {
          this.analyzePoseLandmarks(landmarks, now, dt);
          this.drawOverlay(landmarks);
          return;
        }
      } catch {
        // Fall through to motion CV on transient inference error
      }
    }

    this.analyzeMotionField(now, dt);
    this.drawOverlay(null);
  }

  private analyzePoseLandmarks(lm: NormalizedLandmark[], now: number, dt: number): void {
    const lShoulder = lm[11];
    const rShoulder = lm[12];
    const lElbow = lm[13];
    const rElbow = lm[14];
    const lWrist = lm[15];
    const rWrist = lm[16];

    const shouldersVisible =
      (lShoulder.visibility ?? 0.6) > 0.2 || (rShoulder.visibility ?? 0.6) > 0.2;
    if (!shouldersVisible) {
      this.runEnergy = Math.max(0, this.runEnergy - dt * 5.0);
      this.steerSmoothed += (0 - this.steerSmoothed) * Math.min(1, dt * 8);
      this.jumpDisplayTimer = Math.max(0, this.jumpDisplayTimer - dt);
      this.grabTimer = Math.max(0, this.grabTimer - dt);
      this.emitState(0.35);
      return;
    }

    const shoulderMidY = (lShoulder.y + rShoulder.y) * 0.5;
    const shoulderMidX = (lShoulder.x + rShoulder.x) * 0.5;
    const shoulderSpan = Math.max(
      0.11,
      Math.hypot(lShoulder.x - rShoulder.x, lShoulder.y - rShoulder.y)
    );

    const lWristVis = lWrist.visibility ?? 0.6;
    const rWristVis = rWrist.visibility ?? 0.6;
    const lElbowVis = lElbow.visibility ?? 0.6;
    const rElbowVis = rElbow.visibility ?? 0.6;

    // 1. LIFT HANDS -> JUMP
    // Works whether raising both hands above shoulders or raising one hand high above shoulder/chin height
    const leftHandRaised =
      (lWristVis > 0.2 && lWrist.y < lShoulder.y - 0.14 * shoulderSpan) ||
      (lWristVis <= 0.2 && lElbowVis > 0.25 && lElbow.y < lShoulder.y - 0.02 * shoulderSpan);
    const rightHandRaised =
      (rWristVis > 0.2 && rWrist.y < rShoulder.y - 0.14 * shoulderSpan) ||
      (rWristVis <= 0.2 && rElbowVis > 0.25 && rElbow.y < rShoulder.y - 0.02 * shoulderSpan);
    const oneHandHigh =
      (lWristVis > 0.22 && lWrist.y < shoulderMidY - 0.32 * shoulderSpan) ||
      (rWristVis > 0.22 && rWrist.y < shoulderMidY - 0.32 * shoulderSpan);
    const shoulderJumpImpulse = (this.prevShoulderY - shoulderMidY) / dt > 0.62;
    this.prevShoulderY = shoulderMidY;

    const handsUp = (leftHandRaised && rightHandRaised) || oneHandHigh || shoulderJumpImpulse;
    if (handsUp) {
      this.handsUpHoldMs += dt * 1000;
      const edgeTriggered = !this.handsWereUp && now - this.lastJumpAt > 360;
      const sustainedRetrigger = this.handsUpHoldMs >= 780 && now - this.lastJumpAt > 780;
      if (edgeTriggered || sustainedRetrigger) {
        this.pendingJump = true;
        this.lastJumpAt = now;
        this.handsUpHoldMs = 0;
        this.jumpDisplayTimer = 0.42;
        this.grabTimer = 0.35;
      }
    } else {
      this.handsUpHoldMs = 0;
    }
    this.handsWereUp = handsUp;
    this.jumpDisplayTimer = Math.max(0, this.jumpDisplayTimer - dt);

    // 2. STRETCH LEFT HAND OR RIGHT HAND -> STEER LEFT / RIGHT (mirrored to match TV preview)
    const shoulderMidSX = 1 - shoulderMidX;
    const candidateSX: number[] = [];
    if (lWristVis > 0.22) candidateSX.push(1 - lWrist.x);
    if (rWristVis > 0.22) candidateSX.push(1 - rWrist.x);
    if (lElbowVis > 0.28) candidateSX.push(1 - lElbow.x);
    if (rElbowVis > 0.28) candidateSX.push(1 - rElbow.x);

    let leftmostSX = shoulderMidSX;
    let rightmostSX = shoulderMidSX;
    for (const sx of candidateSX) {
      if (sx < leftmostSX) leftmostSX = sx;
      if (sx > rightmostSX) rightmostSX = sx;
    }

    const leftOutward = (shoulderMidSX - leftmostSX) / shoulderSpan;
    const rightOutward = (rightmostSX - shoulderMidSX) / shoulderSpan;
    const leftStretch = clamp((leftOutward - 0.82) / 0.65, 0, 1);
    const rightStretch = clamp((rightOutward - 0.82) / 0.65, 0, 1);

    const rawSteer = rightStretch - leftStretch;
    const deadzonedSteer = Math.abs(rawSteer) < 0.12 ? 0 : clamp(rawSteer, -1, 1);
    this.steerSmoothed += (deadzonedSteer - this.steerSmoothed) * Math.min(1, dt * 11);

    if (Math.abs(deadzonedSteer) > 0.45) {
      this.grabTimer = Math.max(this.grabTimer, 0.22);
    } else {
      this.grabTimer = Math.max(0, this.grabTimer - dt);
    }

    // 3. RUNNING MOTIONS WITH HANDS -> RUN (AND STOP WHEN HANDS STOP!)
    if (!this.hasPrevArmSample) {
      this.prevLWristX = lWrist.x;
      this.prevLWristY = lWrist.y;
      this.prevRWristX = rWrist.x;
      this.prevRWristY = rWrist.y;
      this.prevLElbowX = lElbow.x;
      this.prevLElbowY = lElbow.y;
      this.prevRElbowX = rElbow.x;
      this.prevRElbowY = rElbow.y;
      this.hasPrevArmSample = true;
    } else {
      const lWristVel =
        lWristVis > 0.2
          ? Math.hypot(lWrist.x - this.prevLWristX, lWrist.y - this.prevLWristY) /
            (dt * shoulderSpan)
          : 0;
      const rWristVel =
        rWristVis > 0.2
          ? Math.hypot(rWrist.x - this.prevRWristX, rWrist.y - this.prevRWristY) /
            (dt * shoulderSpan)
          : 0;
      const lElbowVel =
        lElbowVis > 0.25
          ? Math.hypot(lElbow.x - this.prevLElbowX, lElbow.y - this.prevLElbowY) /
            (dt * shoulderSpan)
          : 0;
      const rElbowVel =
        rElbowVis > 0.25
          ? Math.hypot(rElbow.x - this.prevRElbowX, rElbow.y - this.prevRElbowY) /
            (dt * shoulderSpan)
          : 0;

      this.prevLWristX = lWrist.x;
      this.prevLWristY = lWrist.y;
      this.prevRWristX = rWrist.x;
      this.prevRWristY = rWrist.y;
      this.prevLElbowX = lElbow.x;
      this.prevLElbowY = lElbow.y;
      this.prevRElbowX = rElbow.x;
      this.prevRElbowY = rElbow.y;

      const combinedArmVel =
        Math.max(lWristVel, rWristVel) * 0.65 +
        (lWristVel + rWristVel) * 0.35 +
        (lElbowVel + rElbowVel) * 0.25;

      // Ignore tiny webcam landmark noise (< 0.78 shoulder-spans/s) and cap peak before smoothing for crisp stopping
      const effectiveSpeed = clamp(combinedArmVel - 0.78, 0, 3.6);
      this.smoothedArmSpeed +=
        (effectiveSpeed - this.smoothedArmSpeed) * Math.min(1, dt * 15);

      if (this.smoothedArmSpeed > 0.45) {
        this.lastPumpActiveAt = now;
        const targetEnergy = clamp(this.smoothedArmSpeed / 2.5, 0.35, 1);
        this.runEnergy += (targetEnergy - this.runEnergy) * Math.min(1, dt * 9);
      } else if (now - this.lastPumpActiveAt > 140) {
        // Hand pumping stopped: drop quickly so the character stops!
        this.runEnergy = Math.max(0, this.runEnergy - dt * 6.5);
        if (this.runEnergy < 0.06) this.runEnergy = 0;
      }
    }

    this.emitState(0.92);
  }

  private analyzeMotionField(now: number, dt: number): void {
    if (!this.offscreenCtx || !this.videoEl) return;
    const w = this.offscreenCanvas.width;
    const h = this.offscreenCanvas.height;

    // Draw mirrored frame so left/right zones align directly with TV preview
    this.offscreenCtx.save();
    this.offscreenCtx.scale(-1, 1);
    this.offscreenCtx.drawImage(this.videoEl, -w, 0, w, h);
    this.offscreenCtx.restore();

    const frame = this.offscreenCtx.getImageData(0, 0, w, h).data;
    const luma = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const idx = i * 4;
      luma[i] = (frame[idx] * 3 + frame[idx + 1] * 6 + frame[idx + 2]) / 10;
    }

    if (!this.prevLuma || !this.bgLuma) {
      this.prevLuma = luma;
      this.bgLuma = new Float32Array(luma);
      return;
    }

    let centerPumpMotion = 0;
    let centerPixels = 0;
    let upperLiftMotion = 0;
    let upperPixels = 0;
    let leftWingPresence = 0;
    let rightWingPresence = 0;
    let wingPixels = 0;

    for (let y = 0; y < h; y++) {
      const ny = y / h;
      for (let x = 0; x < w; x++) {
        const nx = x / w;
        const i = y * w + x;
        const diff = Math.abs(luma[i] - this.prevLuma[i]);

        // Slowly adapt static room background where pixels aren't moving
        if (diff < 12) {
          this.bgLuma[i] += (luma[i] - this.bgLuma[i]) * 0.025;
        }
        const fg = Math.abs(luma[i] - this.bgLuma[i]);

        // Center chest/arms running zone
        if (nx >= 0.22 && nx <= 0.78 && ny >= 0.28 && ny <= 0.9) {
          centerPixels++;
          if (diff > 18) centerPumpMotion += diff;
        }

        // Top overhead hand-lift zone for jumping
        if (nx >= 0.14 && nx <= 0.86 && ny < 0.28) {
          upperPixels++;
          if (diff > 20 || fg > 32) upperLiftMotion += Math.max(diff, fg * 0.65);
        }

        // Left / right stretched-hand steering wings
        if (ny >= 0.16 && ny <= 0.84) {
          if (nx < 0.24) {
            wingPixels++;
            if (diff > 18 || fg > 26) leftWingPresence += Math.max(diff, fg * 0.7);
          } else if (nx > 0.76) {
            if (diff > 18 || fg > 26) rightWingPresence += Math.max(diff, fg * 0.7);
          }
        }
      }
    }

    this.prevLuma = luma;

    // 1. Hand lift jump detection
    const upperScore = upperPixels > 0 ? upperLiftMotion / upperPixels : 0;
    const handsUpCv = upperScore > 4.2;
    if (handsUpCv) {
      this.handsUpHoldMs += dt * 1000;
      const edgeTriggered = !this.handsWereUp && now - this.lastJumpAt > 380;
      const sustainedRetrigger = this.handsUpHoldMs >= 800 && now - this.lastJumpAt > 800;
      if (edgeTriggered || sustainedRetrigger) {
        this.pendingJump = true;
        this.lastJumpAt = now;
        this.handsUpHoldMs = 0;
        this.jumpDisplayTimer = 0.42;
        this.grabTimer = 0.35;
      }
    } else {
      this.handsUpHoldMs = 0;
    }
    this.handsWereUp = handsUpCv;
    this.jumpDisplayTimer = Math.max(0, this.jumpDisplayTimer - dt);

    // 2. Left/Right hand wing steer
    const halfWing = Math.max(1, wingPixels);
    const leftScore = clamp((leftWingPresence / halfWing - 3.0) / 8.0, 0, 1);
    const rightScore = clamp((rightWingPresence / halfWing - 3.0) / 8.0, 0, 1);
    const rawSteer = rightScore - leftScore;
    const deadzonedSteer = Math.abs(rawSteer) < 0.14 ? 0 : rawSteer;
    this.steerSmoothed += (deadzonedSteer - this.steerSmoothed) * Math.min(1, dt * 9);

    if (Math.abs(deadzonedSteer) > 0.4) {
      this.grabTimer = Math.max(this.grabTimer, 0.22);
    } else {
      this.grabTimer = Math.max(0, this.grabTimer - dt);
    }

    // 3. Hand-pumping running cadence -> Stop immediately when hands stop
    const pumpScore = centerPixels > 0 ? centerPumpMotion / centerPixels : 0;
    if (pumpScore > 2.2) {
      this.lastPumpActiveAt = now;
      const targetEnergy = clamp((pumpScore - 1.8) / 7.5, 0.35, 1);
      this.runEnergy += (targetEnergy - this.runEnergy) * Math.min(1, dt * 8.5);
    } else if (now - this.lastPumpActiveAt > 170) {
      this.runEnergy = Math.max(0, this.runEnergy - dt * 5.6);
      if (this.runEnergy < 0.06) this.runEnergy = 0;
    }

    this.emitState(0.68);
  }

  private drawOverlay(landmarks: NormalizedLandmark[] | null): void {
    const canvas = this.overlayCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!landmarks) return;

    const w = canvas.width;
    const h = canvas.height;

    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';

    for (const [a, b] of POSE_CONNECTIONS) {
      const p1 = landmarks[a];
      const p2 = landmarks[b];
      if (!p1 || !p2) continue;
      // Mirror X to match selfie camera preview
      ctx.beginPath();
      ctx.moveTo((1 - p1.x) * w, p1.y * h);
      ctx.lineTo((1 - p2.x) * w, p2.y * h);
      ctx.stroke();
    }

    // Color-code wrists for clear visual feedback: Cyan=Jump, Gold=Steer, Green=Running
    const handColor =
      this.jumpDisplayTimer > 0
        ? '#38BDF8'
        : Math.abs(this.steerSmoothed) > 0.2
          ? '#FBBF24'
          : this.runEnergy > 0.2
            ? '#34D399'
            : '#A7F3D0';
    const handRadius = this.jumpDisplayTimer > 0 || Math.abs(this.steerSmoothed) > 0.2 ? 6 : 4;

    for (const idx of [15, 16]) {
      const pt = landmarks[idx];
      if (!pt) continue;
      ctx.fillStyle = handColor;
      ctx.beginPath();
      ctx.arc((1 - pt.x) * w, pt.y * h, handRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private emitState(confidence: number): void {
    const jumpPulse = this.pendingJump;
    this.pendingJump = false;

    this.onActionsCallback?.({
      mode: this.mode,
      runIntensity: this.runEnergy,
      jumpPulse,
      jumpActive: this.jumpDisplayTimer > 0 || this.handsWereUp,
      grabActive: this.grabTimer > 0,
      steerX: this.steerSmoothed,
      confidence,
      errorMessage: this.errorMessage,
    });
  }
}
