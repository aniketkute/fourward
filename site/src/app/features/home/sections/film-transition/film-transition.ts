import {
  Component, ChangeDetectionStrategy, AfterViewInit, OnDestroy,
  ElementRef, ViewChild, NgZone, inject
} from '@angular/core';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';
import {
  EffectComposer, RenderPass, EffectPass,
  BloomEffect, SMAAEffect, VignetteEffect,
} from 'postprocessing';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// ── helpers ──────────────────────────────────────────────────────
const ss = (e0: number, e1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const L = THREE.MathUtils.lerp;

// ── reel dimensions (wider, bigger) ──────────────────────────────
const R     = 2.6;   // outer flange radius (bigger)
const HUB_R = 0.38;  // hub radius
const WIN_R = 0.64;  // window radius (~25% of reel diameter — matches reference)
const WIN_D = 1.52;  // window center at ~58% from center — matches reference positioning
const F_T   = 0.10;  // flange thickness
const F_GAP = 0.44;  // wider gap between flanges

// ── strip constants ───────────────────────────────────────────────
const STRIP_W     = 0.52;   // wider strip
const STRIP_SEGS  = 100;
const N_FRAMES    = 8;
const FRAME_H     = 0.34;
const FRAME_GAP   = 0.06;
const STRIP_MAX_P = 0.55;   // strip only half unwinds (stays connected at top)

@Component({
  selector: 'app-film-transition',
  templateUrl: './film-transition.html',
  styleUrl:    './film-transition.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilmTransitionComponent implements AfterViewInit, OnDestroy {
  @ViewChild('section') sectionRef!: ElementRef<HTMLElement>;
  @ViewChild('canvas')  canvasRef!:  ElementRef<HTMLCanvasElement>;

  private zone  = inject(NgZone);
  private clock = new THREE.Clock();
  private rafId = 0;

  // ── three.js ─────────────────────────────────────────────────────
  private renderer!:   THREE.WebGLRenderer;
  private composer!:   EffectComposer;
  private scene!:      THREE.Scene;
  private camera!:     THREE.PerspectiveCamera;
  private reelGroup!:  THREE.Group;
  private hubGlowMat!: THREE.MeshPhysicalMaterial;

  // strip
  private stripGroup!:  THREE.Group;
  private stripCurve!:  THREE.CatmullRomCurve3;
  private stripTube!:   THREE.Mesh;
  private stripTubeMat!:THREE.MeshStandardMaterial;
  private edgeMesh!:    THREE.Mesh;
  private frameMeshes:  THREE.Mesh[] = [];
  private selectedMat!: THREE.MeshStandardMaterial;

  // flash
  private flashMat!: THREE.MeshBasicMaterial;

  // ── camera targets (smooth lerp in RAF) ──────────────────────────
  private camPos    = new THREE.Vector3(0, 10, 2.5);
  private camLook   = new THREE.Vector3(0, 0, 0);
  private camFOV    = 48;

  // ── scroll state ─────────────────────────────────────────────────
  private scrollP   = 0;
  private spinSpeed = 0;
  private stripProg = 0;
  private stripVisible = false;

  private st?: ScrollTrigger;
  private fallTL?: gsap.core.Timeline;
  private resizeBound = this.onResize.bind(this);

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.initRenderer();
      this.initEnvironment();
      this.buildReel();
      this.buildStrip();
      this.buildGroundImpact();
      this.buildFlash();
      this.buildLights();
      this.initScroll();
      this.startLoop();
      window.addEventListener('resize', this.resizeBound, { passive: true });
    });
  }

  ngOnDestroy(): void {
    this.st?.kill();
    this.fallTL?.kill();
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resizeBound);
    this.renderer?.dispose();
    this.scene?.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m: THREE.Material) => m.dispose());
      }
    });
  }

  // ── Renderer + Composer ───────────────────────────────────────────
  private initRenderer(): void {
    const w = window.innerWidth, h = window.innerHeight;
    const canvas = this.canvasRef.nativeElement;

    this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: false, alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace   = THREE.SRGBColorSpace;

    this.scene  = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0906);
    this.scene.fog = new THREE.FogExp2(0x0b0906, 0.028);

    this.camera = new THREE.PerspectiveCamera(this.camFOV, w / h, 0.01, 80);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType });
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new EffectPass(this.camera,
      new BloomEffect({ intensity: 1.2, luminanceThreshold: 0.55, luminanceSmoothing: 0.08, radius: 0.75 }),
      new SMAAEffect(),
      new VignetteEffect({ darkness: 0.55, offset: 0.42 }),
    ));
  }

  // ── Environment map (makes chrome look real) ──────────────────────
  private initEnvironment(): void {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }

  // ── Film Reel (CSG-based, wide format) ───────────────────────────
  private buildReel(): void {
    this.reelGroup = new THREE.Group();
    this.reelGroup.position.set(0, 10, 0);
    // Face (in +Z after disc.rotation.x=π/2) needs to point toward top-down camera.
    // rotation.x = -(π/2 - offset) → face tilts upward (+Y) so top camera sees it.
    this.reelGroup.rotation.set(-(Math.PI / 2 - 0.20), 0.28, 0.18);
    // Scale up so reel is large and imposing on screen
    this.reelGroup.scale.setScalar(1.3);

    // ── Materials ────────────────────────────────────────────────
    const chromeMat = new THREE.MeshPhysicalMaterial({
      color:              0xe8e8e8,
      metalness:          0.94,
      roughness:          0.06,
      clearcoat:          1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity:    1.5,
    });

    const filmCoreMat = new THREE.MeshStandardMaterial({
      color:     0x7a1c00,   // deep red-copper like wound 35mm film
      roughness: 0.78,
      metalness: 0.05,
    });

    this.hubGlowMat = new THREE.MeshPhysicalMaterial({
      color:              0x9c4c1e,
      metalness:          0.55,
      roughness:          0.22,
      clearcoat:          0.7,
      clearcoatRoughness: 0.08,
      iridescence:        0.8,
      iridescenceIOR:     1.9,
      emissive:           new THREE.Color(0xb8763e),
      emissiveIntensity:  0.3,
      envMapIntensity:    1.4,
    });

    const baseMat = new THREE.MeshPhysicalMaterial({
      color:     0x8b3a10,
      metalness: 0.45,
      roughness: 0.35,
      clearcoat: 0.5,
    });

    // ── Build ONE flange using CSG ────────────────────────────────
    const evalr = new Evaluator();

    const buildFlange = (): THREE.Mesh => {
      // Main disc
      let disc: Brush = new Brush(
        new THREE.CylinderGeometry(R, R, F_T, 128, 1),
        chromeMat
      );
      disc.rotation.x = Math.PI / 2;
      disc.updateMatrixWorld();

      // ── 5 round windows (matches real film reel reference) ──────
      // 360°/5 = 72° apart, starting at 90° (one window points up)
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2 + Math.PI / 2;
        const hole = new Brush(
          new THREE.CylinderGeometry(WIN_R, WIN_R, F_T + 0.07, 48, 1),
          chromeMat
        );
        hole.rotation.x = Math.PI / 2;
        hole.position.set(Math.cos(angle) * WIN_D, Math.sin(angle) * WIN_D, 0);
        hole.updateMatrixWorld();
        disc = evalr.evaluate(disc, hole, SUBTRACTION) as unknown as Brush;
        disc.updateMatrixWorld();
      }

      // Center hole (for hub)
      const centerHole = new Brush(
        new THREE.CylinderGeometry(HUB_R + 0.06, HUB_R + 0.06, F_T + 0.07, 48, 1),
        chromeMat
      );
      centerHole.rotation.x = Math.PI / 2;
      centerHole.updateMatrixWorld();
      disc = evalr.evaluate(disc, centerHole, SUBTRACTION) as unknown as Brush;

      return disc as unknown as THREE.Mesh;
    };

    // Front flange
    const frontFlange = buildFlange();
    frontFlange.position.z = F_GAP / 2 + F_T / 2;
    frontFlange.castShadow = true;
    this.reelGroup.add(frontFlange);

    // Back flange (same)
    const backFlange = buildFlange();
    backFlange.position.z = -(F_GAP / 2 + F_T / 2);
    backFlange.castShadow = true;
    this.reelGroup.add(backFlange);

    // ── Wound film spool (inner hub only — windows show dark bg + chrome arms) ──
    const filmCore = new THREE.Mesh(
      new THREE.CylinderGeometry(HUB_R + 0.32, HUB_R + 0.32, F_GAP, 64, 1, false),
      filmCoreMat
    );
    filmCore.rotation.x = Math.PI / 2;
    filmCore.castShadow = true;
    this.reelGroup.add(filmCore);

    // ── Rim perforations (rectangular holes on outer edge — visible from SIDE) ──
    // These are the holes visible when looking at the reel edge-on
    const perfMat = new THREE.MeshStandardMaterial({ color: 0x060402, roughness: 0.9 });
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      // Front face perforations
      const pf = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.065), perfMat);
      pf.position.set(Math.cos(angle) * (R - 0.06), Math.sin(angle) * (R - 0.06), F_GAP / 2 + 0.01);
      pf.rotation.z = angle;
      this.reelGroup.add(pf);
      // Back face perforations
      const pb = pf.clone();
      pb.position.z = -(F_GAP / 2 + 0.01);
      this.reelGroup.add(pb);
    }

    // ── Outer rim lip ─────────────────────────────────────────────
    const rimLip = new THREE.Mesh(
      new THREE.TorusGeometry(R, 0.052, 24, 128),
      chromeMat
    );
    this.reelGroup.add(rimLip);

    // ── Center hub ────────────────────────────────────────────────
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(HUB_R, HUB_R, F_GAP + F_T * 2 + 0.02, 48, 1, false),
      this.hubGlowMat
    );
    hub.rotation.x = Math.PI / 2;
    this.reelGroup.add(hub);

    // Hub face detail: small rectangular slots cut (visual, not CSG)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.12, F_T * 2.2),
        new THREE.MeshPhysicalMaterial({ color: 0x080604, metalness: 0.3, roughness: 0.8 })
      );
      slot.position.set(Math.cos(a) * (HUB_R * 0.72), Math.sin(a) * (HUB_R * 0.72), 0);
      slot.rotation.z = a;
      this.reelGroup.add(slot);
    }

    // ── Base mounting disc (red/copper, below reel — matches image) ──
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(R * 0.84, R * 0.90, 0.07, 96, 1, false),
      baseMat
    );
    base.rotation.x = Math.PI / 2;
    base.position.z = -(F_GAP / 2 + F_T + 0.04);
    this.reelGroup.add(base);

    // Perforations on base rim
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const hole = new THREE.Mesh(
        new THREE.TorusGeometry(0.055, 0.024, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0x200800, roughness: 0.9 })
      );
      hole.position.set(Math.cos(a) * (R * 0.78), Math.sin(a) * (R * 0.78), -(F_GAP / 2 + F_T + 0.04));
      this.reelGroup.add(hole);
    }

    this.reelGroup.traverse(o => {
      if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; }
    });

    this.scene.add(this.reelGroup);
  }

  // ── Film strip — realistic flat ribbon, HALF removed ──────────────
  private buildStrip(): void {
    this.stripGroup = new THREE.Group();
    this.stripGroup.visible = false;
    this.scene.add(this.stripGroup);

    // Realistic amber-brown film base (slightly translucent, DoubleSide)
    this.stripTubeMat = new THREE.MeshStandardMaterial({
      color:     0x1e1408,
      roughness: 0.42,
      metalness: 0.0,
      transparent: true,
      opacity:   0.90,
      side:      THREE.DoubleSide,
      emissive:  new THREE.Color(0x0a0600),
      emissiveIntensity: 0.18,
    });

    this.stripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -R * 1.3, 0),
      new THREE.Vector3(0.8, -R * 1.3 - 0.7, 0.25),
      new THREE.Vector3(1.9, -R * 1.3 - 1.5, -0.15),
      new THREE.Vector3(2.8, -R * 1.3 - 2.5, 0.40),
      new THREE.Vector3(3.2, -R * 1.3 - 3.6, -0.20),
    ]);

    // Flat ribbon (radialSegments:2 = genuinely flat strip)
    const tubeGeo = new THREE.TubeGeometry(this.stripCurve, STRIP_SEGS, STRIP_W * 0.42, 2, false);
    tubeGeo.setDrawRange(0, 0);
    this.stripTube = new THREE.Mesh(tubeGeo, this.stripTubeMat);
    this.stripGroup.add(this.stripTube);

    // Amber glow edge (slightly wider)
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0xb8763e, emissive: new THREE.Color(0xb8763e),
      emissiveIntensity: 1.2, roughness: 0.2,
      transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.edgeMesh = new THREE.Mesh(
      new THREE.TubeGeometry(this.stripCurve, STRIP_SEGS, STRIP_W * 0.47, 2, false),
      edgeMat
    );
    (this.edgeMesh.geometry as THREE.BufferGeometry).setDrawRange(0, 0);
    this.stripGroup.add(this.edgeMesh);

    // Film frames + sprocket holes
    const midFrame = Math.floor(N_FRAMES / 2);
    for (let i = 0; i < N_FRAMES; i++) {
      const isSelected = i === midFrame;
      const fMat = new THREE.MeshStandardMaterial({
        color:             isSelected ? 0x3a2010 : 0x181006,
        emissive:          new THREE.Color(isSelected ? 0xb8763e : 0x080400),
        emissiveIntensity: 0.0,
        roughness:         0.68,
        side:              THREE.DoubleSide,
        transparent:       true,
        opacity:           0.88,
      });
      if (isSelected) this.selectedMat = fMat;

      const frame = new THREE.Mesh(new THREE.PlaneGeometry(STRIP_W - 0.12, FRAME_H - 0.04), fMat);
      this.frameMeshes.push(frame);
      this.stripGroup.add(frame);

      // Sprocket holes on each frame (2 per side)
      const hMat = new THREE.MeshStandardMaterial({ color: 0x010100, roughness: 0.9, side: THREE.DoubleSide });
      for (let j = 0; j < 2; j++) {
        for (const x of [-(STRIP_W / 2 + 0.005), (STRIP_W / 2 + 0.005)]) {
          const h = new THREE.Mesh(new THREE.PlaneGeometry(0.048, 0.07), hMat);
          h.position.set(x, -FRAME_H / 4 + j * (FRAME_H / 2), 0.001);
          frame.add(h);
        }
      }
    }
  }

  // ── Ground impact FX (sparks + shock ring + debris) ───────────────
  private groundFx!:          THREE.Group;
  private shockRingMat!:      THREE.MeshBasicMaterial;
  private shockRing!:         THREE.Mesh;
  private sparkPts!:          THREE.Points;
  private sparkVelocities    = new Float32Array(0);
  private impactActive       = false;
  private impactTime         = 0;

  private buildGroundImpact(): void {
    this.groundFx = new THREE.Group();
    this.groundFx.position.y = -(R * 1.3 * 1.3 + 0.05); // below reel landing spot
    this.groundFx.visible = false;
    this.scene.add(this.groundFx);

    // Expanding amber shock ring on ground plane
    this.shockRingMat = new THREE.MeshBasicMaterial({
      color: 0xe8943e, transparent: true, opacity: 0,
      side: THREE.DoubleSide,
    });
    this.shockRing = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.22, 64), this.shockRingMat);
    this.shockRing.rotation.x = -Math.PI / 2;
    this.groundFx.add(this.shockRing);

    // Spark particles shooting outward
    const N = 150;
    const pos = new Float32Array(N * 3);
    this.sparkVelocities = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = pos[i * 3 + 1] = pos[i * 3 + 2] = 0;
      const angle = Math.random() * Math.PI * 2;
      const spd   = 0.05 + Math.random() * 0.14;
      this.sparkVelocities[i * 3]     = Math.cos(angle) * spd;
      this.sparkVelocities[i * 3 + 1] = 0.04 + Math.random() * 0.10;
      this.sparkVelocities[i * 3 + 2] = Math.sin(angle) * spd;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sparkPts = new THREE.Points(sGeo, new THREE.PointsMaterial({
      color: 0xf0a030, size: 0.07, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.groundFx.add(this.sparkPts);

    // Scattered debris pieces
    const dMat = new THREE.MeshStandardMaterial({ color: 0x2a1808, roughness: 0.85 });
    for (let i = 0; i < 14; i++) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.014, 0.10), dMat);
      const a = Math.random() * Math.PI * 2, dist = 0.3 + Math.random() * 1.8;
      d.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
      d.rotation.set(Math.random() * 0.5, Math.random() * Math.PI * 2, Math.random() * 0.5);
      this.groundFx.add(d);
    }
  }

  // ── Flash transition ──────────────────────────────────────────────
  private buildFlash(): void {
    this.flashMat = new THREE.MeshBasicMaterial({
      color: 0xd4884c, transparent: true, opacity: 0, depthTest: false,
    });
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), this.flashMat);
    flash.renderOrder = 999;
    flash.position.z  = 0.2;
    this.scene.add(flash);
  }

  // ── Lights ────────────────────────────────────────────────────────
  private buildLights(): void {
    this.scene.add(new THREE.AmbientLight(0x1a1408, 0.5));

    const key = new THREE.PointLight(0xffe8c0, 80, 28);
    key.position.set(4, 6, 7);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(2048);
    this.scene.add(key);

    const fill = new THREE.PointLight(0x1a2a50, 28, 22);
    fill.position.set(-5, 0, 6);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfff6e8, 0.55);
    rim.position.set(1, 9, -3);
    this.scene.add(rim);

    const underGlow = new THREE.PointLight(0x4a1800, 45, 15);
    underGlow.position.set(0, -5, 4);
    this.scene.add(underGlow);

    // Shadow catcher ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.ShadowMaterial({ opacity: 0.45 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -(R + 0.1);
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  // ── GSAP ScrollTrigger ────────────────────────────────────────────
  private initScroll(): void {
    // Fall + tip timeline — scrubbed by scroll
    this.fallTL = gsap.timeline({ paused: true });

    // PHASE 1 (0→0.33): Reel tumbles and falls — top-down camera sees face+windows
    this.fallTL.to(this.reelGroup.position, {
      y: -0.4, z: 0.3,
      ease: 'power2.in',
      duration: 1,
    }, 0);
    this.fallTL.to(this.reelGroup.rotation, {
      x: -(Math.PI / 2 - 0.1),  // face still facing mostly upward during fall
      y: 0, z: 0,
      ease: 'power1.in',
      duration: 1,
    }, 0);

    // PHASE 2 (0.33→0.55): Impact — squash + tip to one side
    // Scale squash on impact
    this.fallTL.to(this.reelGroup.scale, { y: 0.88, duration: 0.06, ease: 'none' }, 1);
    this.fallTL.to(this.reelGroup.scale, { y: 1, duration: 0.25, ease: 'elastic.out(1,0.5)' }, 1.06);

    // Tip over to right — face rotates from upward (+Y) to forward (+Z)
    // so eye-level camera then sees the face with oval windows
    this.fallTL.to(this.reelGroup.rotation, {
      x: -0.35,   // from -π/2 (face up) → -0.35 (face mostly forward)
      z: 0.45,    // tips to right side
      ease: 'elastic.out(0.9, 0.6)',
      duration: 0.8,
    }, 1.1);
    this.fallTL.to(this.reelGroup.position, {
      y: -(R + 0.05),
      x: 0.3,
      ease: 'power3.out',
      duration: 0.8,
    }, 1.1);

    // PHASE 3 (0.55→0.80): Camera swings to eye level + strip unwinds — driven in onScrollFrame

    // PHASE 4 (0.80→1.0): Reel drifts back slightly as camera zooms into strip
    this.fallTL.to(this.reelGroup.position, {
      z: -1.5, y: -(R + 0.3),
      ease: 'power2.inOut',
      duration: 0.8,
    }, 2.2);

    this.st = ScrollTrigger.create({
      trigger:  this.sectionRef.nativeElement,
      start:    'top top',
      end:      'bottom bottom',
      scrub:    2.0,
      onUpdate: (self) => {
        this.scrollP = self.progress;
        // Drive fall + tip timeline with first 65% of scroll
        this.fallTL!.progress(Math.min(self.progress / 0.65, 1));
        this.onScrollFrame(self.progress);
      },
    });
  }

  // ── Per-frame scroll updates ──────────────────────────────────────
  private onScrollFrame(p: number): void {
    // ── Camera: top-down → eye level transition (0 → 60%) ─────────
    const camSwing = ss(0.28, 0.62, p);
    // Top-down: (0, 10, 2.5) | Eye-level: (2.5, 2.0, 9)
    this.camPos.set(
      L(0,   2.5, camSwing),
      L(10,  2.0, camSwing),
      L(2.5, 9.0, camSwing)
    );
    this.camLook.set(
      L(0, 0.5, camSwing),
      L(0, -(R * 0.5), camSwing),
      0
    );
    this.camFOV = L(48, 42, camSwing);

    // Spin speed: fast during fall, slows on impact, stops when tipped
    if (p < 0.30) this.spinSpeed = L(0, 6.0, ss(0, 0.30, p));
    if (p >= 0.30 && p < 0.46) this.spinSpeed = L(6.0, 0.8, ss(0.30, 0.46, p));
    if (p >= 0.46) this.spinSpeed = L(0.8, 0, ss(0.46, 0.58, p));

    // ── Ground impact FX triggers at landing (38%) ─────────────────
    if (p > 0.38 && !this.impactActive) {
      this.impactActive = true;
      this.impactTime   = 0;
      this.groundFx.visible = true;
    }

    // ── Strip appears — HALF removed, max 55% draw (STRIP_MAX_P) ──
    if (p > 0.42) {
      this.stripVisible = true;
      this.stripProg = Math.min(ss(0.44, 0.76, p), STRIP_MAX_P);

      // Update the ribbon curve — it swings out and settles
      const swingT = Math.min(this.stripProg, 1);
      const swingArc = ss(0.44, 0.72, p);

      // Animate the curve control points to simulate ribbon swinging
      const pts = this.stripCurve.points;
      // Origin: bottom of the tipped reel
      pts[0].set(
        this.reelGroup.position.x + 0.3,
        this.reelGroup.position.y - R * 0.8,
        0.2
      );
      // The strip swings out like a ribbon in wind
      pts[1].set(
        L(0, 1.5, swingArc) + 0.4,
        pts[0].y - L(0.4, 1.0, swingT),
        L(0.3, -0.3, swingArc)
      );
      pts[2].set(
        L(0, 2.2, swingArc) + 0.2,
        pts[0].y - L(0.8, 2.0, swingT),
        L(-0.2, 0.4, swingArc)
      );
      pts[3].set(
        L(0, 2.8, swingArc) - 0.3,
        pts[0].y - L(1.4, 3.0, swingT),
        L(0.4, -0.2, swingArc)
      );
      pts[4].set(
        L(0, 2.0, swingArc) - 0.8,
        pts[0].y - L(2.0, 4.2, swingT),
        L(-0.1, 0.3, swingArc)
      );

      // Rebuild tube geometry with new curve
      const tubeGeo = new THREE.TubeGeometry(this.stripCurve, STRIP_SEGS, STRIP_W * 0.5, 4, false);
      const edgeGeo = new THREE.TubeGeometry(this.stripCurve, STRIP_SEGS, STRIP_W * 0.58, 4, false);

      const drawCount = Math.floor(this.stripProg * tubeGeo.index!.count);
      tubeGeo.setDrawRange(0, drawCount);
      edgeGeo.setDrawRange(0, drawCount);

      this.stripTube.geometry.dispose();
      this.stripTube.geometry = tubeGeo;
      this.edgeMesh.geometry.dispose();
      this.edgeMesh.geometry = edgeGeo;

      // Update frame positions along curve
      this.frameMeshes.forEach((f, i) => {
        const t = (i + 0.5) / N_FRAMES;
        if (t < this.stripProg) {
          const pos = this.stripCurve.getPoint(t);
          const tangent = this.stripCurve.getTangent(t);
          f.position.copy(pos);
          f.lookAt(pos.clone().add(tangent));
          f.visible = true;
        } else {
          f.visible = false;
        }
      });
    } else {
      this.stripVisible = false;
    }

    // ── Cinematic frame zoom (76% → 94%) ──────────────────────────
    if (p >= 0.74) {
      const zoomT = ss(0.74, 0.94, p);
      const mid   = this.frameMeshes[Math.floor(N_FRAMES / 2)];
      if (mid) {
        // Camera rushes aggressively through the frame — deep, dramatic zoom
        const target = mid.position.clone().add(new THREE.Vector3(0, 0, 0.06));
        this.camPos.lerpVectors(new THREE.Vector3(2.5, 2.0, 9.0), target, zoomT);
        this.camLook.lerp(mid.position, zoomT);
        // FOV narrows dramatically (telephoto → ultra-wide as we enter)
        this.camFOV = L(42, 18, zoomT * 0.7) + L(18, 80, Math.max(0, (zoomT - 0.85) / 0.15));
      }
      if (this.selectedMat) {
        // Frame blazes like a projector lamp shining through
        this.selectedMat.emissiveIntensity = L(0, 5.0, zoomT);
        this.selectedMat.color.lerpColors(
          new THREE.Color(0x3a2010), new THREE.Color(0xffd080), zoomT * 0.7
        );
        this.selectedMat.opacity = L(0.88, 1.0, zoomT);
      }
    }

    // ── Flash (93% → 100%) ────────────────────────────────────────
    this.flashMat.opacity = ss(0.93, 1.0, p);
  }

  // ── RAF loop ─────────────────────────────────────────────────────
  private startLoop(): void {
    const loop = () => {
      this.rafId = requestAnimationFrame(loop);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const t  = this.clock.elapsedTime;

      // Reel spinning during fall — spin on Y axis (top-view spin, shows face/windows)
      // plus slight Z wobble for realistic tumble
      if (this.spinSpeed > 0.005) {
        this.reelGroup.rotation.y += dt * this.spinSpeed;
        this.reelGroup.rotation.z += dt * this.spinSpeed * 0.18; // slight wobble
      }

      // Hub pulse
      if (this.hubGlowMat) {
        this.hubGlowMat.emissiveIntensity = 0.3 + Math.sin(t * 1.5) * 0.12;
      }

      // Ground impact FX — sparks fly out and fade
      if (this.impactActive && this.groundFx?.visible) {
        this.impactTime = (this.impactTime ?? 0) + dt;
        const it = Math.min(this.impactTime / 1.8, 1);
        this.shockRing.scale.setScalar(1 + it * 12);
        this.shockRingMat.opacity = Math.max(0, (1 - it) * 0.85);
        const sAttr = this.sparkPts.geometry.attributes['position'] as THREE.BufferAttribute;
        const fade  = Math.max(0, 1 - it * 1.3);
        (this.sparkPts.material as THREE.PointsMaterial).opacity = fade;
        for (let i = 0; i < 150; i++) {
          sAttr.array[i * 3]     = (sAttr.array[i * 3] as number)     + this.sparkVelocities[i * 3]     * dt * 55;
          sAttr.array[i * 3 + 1] = (sAttr.array[i * 3 + 1] as number) + this.sparkVelocities[i * 3 + 1] * dt * 55;
          sAttr.array[i * 3 + 2] = (sAttr.array[i * 3 + 2] as number) + this.sparkVelocities[i * 3 + 2] * dt * 55;
          this.sparkVelocities[i * 3 + 1] -= 0.002;
        }
        sAttr.needsUpdate = true;
      }

      // Strip visibility
      if (this.stripGroup) {
        this.stripGroup.visible = this.stripVisible;
      }

      // Smooth camera
      this.camera.position.lerp(this.camPos, 0.06);
      this.camera.lookAt(this.camLook);
      if (Math.abs(this.camera.fov - this.camFOV) > 0.1) {
        this.camera.fov = L(this.camera.fov, this.camFOV, 0.06);
        this.camera.updateProjectionMatrix();
      }

      this.composer.render(dt);
    };
    loop();
  }

  // ── Resize ────────────────────────────────────────────────────────
  private onResize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
  }
}
