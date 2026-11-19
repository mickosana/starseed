import { FilesetResolver, PoseLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';

export type VisionEngineMode = 'off' | 'initializing' | 'ai-pose' | 'motion-cv' | 'error';

export interface DetectedActions {
  mode: VisionEngineMode;
  runIntensity: number; // 0..1 continuous active running/marching cadence
  jumpPulse: boolean; // edge-triggered jump event
  grabActive: boolean; // reaching / raising hand to grab collectibles
  steerX: number; // -1..1 leaning / stepping left or right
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
  [23, 25],
  [25, 27], // left leg
  [24, 26],
  [26, 28], // right leg
];

export class ActionVisionEngine {
  private landmarker: PoseLandmarker | null = null;
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private overlayCanvas: HTMLCanvasElement | null = null;
  private offscreenCanvas: HTMLCanvasElement;
  private offscreenCtx: CanvasRenderingContext2D | null;
  private prevLuma: Uint8Array | null = null;

  private mode: VisionEngineMode = 'off';
  private errorMessage: string | undefined;
  private running = false;
  private timerId = 0;

  // Pose kinematic tracking state
  private baselineHipY = 0.62;
  private prevHipY = 0.62;
  private prevLeftKneeY = 0.78;
  private prevRightKneeY = 0.78;
  private runEnergy = 0;
  private lastJumpAt = 0;
  private pendingJump = false;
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

    // Attempt to initialize MediaPipe PoseLandmarker AI model; fall back cleanly to optical CV if blocked
    try {
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN);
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
      this.mode = 'ai-pose';
    } catch {
      // Seamless local computer-vision fallback so action detection still works offline
      this.landmarker = null;
      this.mode = 'motion-cv';
    }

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
    this.mode = 'off';
    this.runEnergy = 0;
    this.steerSmoothed = 0;
  }

  private scheduleLoop(): void {
    if (!this.running) return;
    // Process at ~22 FPS to keep CPU/GPU crisp for the 60fps 3D Three.js forest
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
        if (landmarks && landmarks.length >= 29) {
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
    const nose = lm[0];
    const lShoulder = lm[11];
    const rShoulder = lm[12];
    const lWrist = lm[15];
    const rWrist = lm[16];
    const lHip = lm[23];
    const rHip = lm[24];
    const lKnee = lm[25];
    const rKnee = lm[26];

    const shoulderMidY = (lShoulder.y + rShoulder.y) * 0.5;
    const shoulderMidX = (lShoulder.x + rShoulder.x) * 0.5;
    const hipMidY =
      (lHip.visibility ?? 0.5) > 0.35 || (rHip.visibility ?? 0.5) > 0.35
        ? (lHip.y + rHip.y) * 0.5
        : shoulderMidY + 0.25;

    // Smoothly adapt standing baseline hip height
    this.baselineHipY += (hipMidY - this.baselineHipY) * Math.min(1, dt * 1.4);

    // 1. Detect JUMP: sharp upward hip/shoulder lift above baseline
    const liftAboveBase = this.baselineHipY - hipMidY;
    const upwardVel = (this.prevHipY - hipMidY) / dt;
    if (
      (liftAboveBase > 0.048 || upwardVel > 0.42) &&
      now - this.lastJumpAt > 520
    ) {
      this.pendingJump = true;
      this.lastJumpAt = now;
    }
    this.prevHipY = hipMidY;

    // 2. Detect RUNNING / ACTIVE STEPPING: knee cadence + vertical body bounce
    const lKneeVel = Math.abs(lKnee.y - this.prevLeftKneeY) / dt;
    const rKneeVel = Math.abs(rKnee.y - this.prevRightKneeY) / dt;
    this.prevLeftKneeY = lKnee.y;
    this.prevRightKneeY = rKnee.y;

    const bounceSignal = Math.min(1, (lKneeVel + rKneeVel) * 0.55 + Math.abs(upwardVel) * 0.7);
    if (bounceSignal > 0.24) {
      this.runEnergy = Math.min(1, this.runEnergy + dt * 3.4);
    } else {
      this.runEnergy = Math.max(0, this.runEnergy - dt * 1.65);
    }

    // 3. Detect GRAB / REACH: hand raised near/above shoulder OR arm reaching wide
    const leftHandUp = lWrist.y < lShoulder.y + 0.03;
    const rightHandUp = rWrist.y < rShoulder.y + 0.03;
    const wideReach =
      Math.abs(lWrist.x - lShoulder.x) > 0.22 || Math.abs(rWrist.x - rShoulder.x) > 0.22;
    if (leftHandUp || rightHandUp || wideReach) {
      this.grabTimer = 0.28;
    } else {
      this.grabTimer = Math.max(0, this.grabTimer - dt);
    }

    // 4. Detect STEER LEFT / RIGHT: mirrored webcam X so moving right in real life steers right on TV
    const bodyX = (shoulderMidX + nose.x) * 0.5;
    const mirroredOffset = (0.5 - bodyX) * 2.8; // mirrored!
    const deadzoned =
      Math.abs(mirroredOffset) < 0.14 ? 0 : Math.max(-1, Math.min(1, mirroredOffset));
    this.steerSmoothed += (deadzoned - this.steerSmoothed) * Math.min(1, dt * 8);

    this.emitState(0.92);
  }

  private analyzeMotionField(now: number, dt: number): void {
    if (!this.offscreenCtx || !this.videoEl) return;
    const w = this.offscreenCanvas.width;
    const h = this.offscreenCanvas.height;

    // Draw mirrored frame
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

    if (!this.prevLuma) {
      this.prevLuma = luma;
      return;
    }

    let totalMotion = 0;
    let upperMotion = 0;
    let weightedX = 0;
    let weightedY = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const diff = Math.abs(luma[i] - this.prevLuma[i]);
        if (diff > 22) {
          totalMotion += diff;
          weightedX += (x / w - 0.5) * diff;
          weightedY += (y / h) * diff;
          if (y < h * 0.34) {
            upperMotion += diff;
          }
        }
      }
    }

    this.prevLuma = luma;

    const avgMotion = totalMotion / (w * h);
    if (avgMotion > 1.8) {
      this.runEnergy = Math.min(1, this.runEnergy + dt * 3.2);
    } else {
      this.runEnergy = Math.max(0, this.runEnergy - dt * 1.5);
    }

    const upperRatio = totalMotion > 0 ? upperMotion / totalMotion : 0;
    if (upperMotion / (w * h * 0.34) > 3.6 && upperRatio > 0.38 && now - this.lastJumpAt > 560) {
      this.pendingJump = true;
      this.lastJumpAt = now;
      this.grabTimer = 0.25;
    } else if (upperMotion / (w * h * 0.34) > 2.4) {
      this.grabTimer = 0.25;
    } else {
      this.grabTimer = Math.max(0, this.grabTimer - dt);
    }

    if (totalMotion > 400) {
      const rawSteer = Math.max(-1, Math.min(1, (weightedX / totalMotion) * 4.5));
      const deadzoned = Math.abs(rawSteer) < 0.14 ? 0 : rawSteer;
      this.steerSmoothed += (deadzoned - this.steerSmoothed) * Math.min(1, dt * 6);
    } else {
      this.steerSmoothed += (0 - this.steerSmoothed) * Math.min(1, dt * 4);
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

    // Highlight hands in bright gold when grabbing
    const handIndices = [15, 16];
    for (const idx of handIndices) {
      const pt = landmarks[idx];
      if (!pt) continue;
      ctx.fillStyle = this.grabTimer > 0 ? '#FBBF24' : '#6EE7B7';
      ctx.beginPath();
      ctx.arc((1 - pt.x) * w, pt.y * h, this.grabTimer > 0 ? 5.5 : 3.5, 0, Math.PI * 2);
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
      grabActive: this.grabTimer > 0,
      steerX: this.steerSmoothed,
      confidence,
      errorMessage: this.errorMessage,
    });
  }
}
