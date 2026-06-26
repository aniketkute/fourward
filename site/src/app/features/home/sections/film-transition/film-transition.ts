import {
  Component, ChangeDetectionStrategy, AfterViewInit, OnDestroy,
  ElementRef, ViewChild, NgZone, inject, signal,
} from '@angular/core';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  EffectComposer, RenderPass, EffectPass,
  BloomEffect, SMAAEffect, VignetteEffect,
} from 'postprocessing';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const ss = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// ── Reel constants ─────────────────────────────────────────────
const R_OUTER      = 2.02;
const R_FLANGE_IN  = 1.86;
const R_GROOVE     = 1.74;
const R_SPOKE_TIP  = 1.70;
const R_SPOKE_ROOT = 0.54;
const R_HUB        = 0.52;
const R_BOSS       = 0.165;
const R_BOLT_RING  = 0.345;
const R_BOLT       = 0.026;
const N_BOLTS      = 8;
const N_SPOKES     = 6;
const D_HALF       = 0.195;
const D_TOTAL      = 0.44;
const GROUND_Y     = -2.60;

// ── Sprint 2 — Section data ────────────────────────────────────
export interface Section {
  id: string; num: string; name: string;
  headline: string; tagline: string; body: string;
  cta: string; ctaLink: string; accent: string;
  services?: string[];
}

const SECTIONS: Section[] = [
  {
    id: 'home', num: '01', name: 'HOME',
    headline: 'FOURWARD',
    tagline: 'Where vision becomes legacy.',
    body: 'We craft cinematic brand identities, campaigns, and experiences for those who refuse to be ordinary.',
    cta: 'Start a Project', ctaLink: '#contact', accent: '#c8902a',
  },
  {
    id: 'services', num: '02', name: 'SERVICES',
    headline: 'WHAT\nWE DO.',
    tagline: 'From concept to cut — every frame matters.',
    body: 'We handle brand films, campaign direction, editorial photography, identity systems, and social content.',
    services: ['Brand Films', 'Campaign Direction', 'Editorial Photography', 'Identity Systems', 'Social Content'],
    cta: 'See All Services', ctaLink: '#services', accent: '#c8902a',
  },
  {
    id: 'portfolio', num: '03', name: 'PORTFOLIO',
    headline: 'OUR\nWORK.',
    tagline: 'Cinematic stories for brands that demand excellence.',
    body: 'Fifty brand films. Two hundred campaigns. Twelve industries. One obsession — quality that cannot be faked.',
    cta: 'View Portfolio', ctaLink: '#portfolio', accent: '#c8902a',
  },
  {
    id: 'process', num: '04', name: 'PROCESS',
    headline: 'THE\nPROCESS.',
    tagline: 'A rigorous workflow that eliminates guesswork.',
    body: 'Every project moves through the same four stages — no shortcuts, no compromises.',
    services: ['01 — Discover', '02 — Strategise', '03 — Create', '04 — Deliver'],
    cta: 'Learn How', ctaLink: '#process', accent: '#c8902a',
  },
  {
    id: 'contact', num: '05', name: 'CONTACT',
    headline: "LET'S\nCREATE.",
    tagline: 'Something extraordinary together.',
    body: 'Ready to begin? We work with brands that have something important to say — and the courage to say it beautifully.',
    cta: 'hello@fourward.co', ctaLink: 'mailto:hello@fourward.co', accent: '#c8902a',
  },
];

// Sprint 2 / Sprint 3 — per-section scroll phase boundaries
// Each section occupies ~6.5% of the total scroll.
// Sprint 1 ends by ~0.64; sections start at 0.66.
const SECTION_PHASES = SECTIONS.map((_, i) => ({
  approach: 0.660 + i * 0.065,   // portal begins glowing
  enter:    0.672 + i * 0.065,   // overlay fades in
  exit:     0.718 + i * 0.065,   // overlay fades out
}));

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
  private raf   = 0;
  private clock = new THREE.Clock();

  private renderer!: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private scene!:    THREE.Scene;
  private camera!:   THREE.PerspectiveCamera;
  private ro!:       ResizeObserver;

  // Reactive state (Sprint 2)
  activeSection = signal(-1);  // -1 = 3D scene, 0–4 = section overlay

  // Public data for template
  readonly sections = SECTIONS;
  readonly perfs    = Array(30).fill(0);

  // Reel
  private reelGroup!: THREE.Group;

  // Strip
  private stripMesh?:  THREE.Mesh;
  private stripGlow?:  THREE.Mesh;
  private stripMax     = 0;
  private stripCurve?: THREE.CatmullRomCurve3;

  // Sprint 2 — portal frames (5 glowing rectangles on the strip)
  private portalGroups: THREE.Group[] = [];
  private portalMats:   THREE.MeshStandardMaterial[] = [];

  // Impact FX
  private shockRings: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private dustPts!:   THREE.Points;
  private dustVels    = new Float32Array(0);
  // Glass FX
  private glassCrackMat?: THREE.MeshBasicMaterial;
  private glassShardPts?: THREE.Points;
  private shardVels       = new Float32Array(0);
  private shardLive       = false;
  private shardTime       = 0;

  private ambPts!:   THREE.Points;
  private flashMat!: THREE.MeshBasicMaterial;

  // Camera
  private camTgt   = new THREE.Vector3(-0.8, -0.3, 8.0);
  private lookTgt  = new THREE.Vector3(0, 0.3, 0);
  private camShake = new THREE.Vector3();

  private idleSpin    = true;
  private impactFired = false;
  private impactLive  = false;
  private impactTime  = 0;
  private scrollP     = 0;

  private st?: ScrollTrigger;

  // ── Lifecycle ──────────────────────────────────────────────────
  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.initRenderer();
      this.initEnv();
      this.buildReel();
      this.buildGlassGround();
      this.buildLights();
      this.buildImpactFX();
      this.buildStrip();
      this.buildPortalFrames();   // Sprint 2
      this.buildAmbient();
      this.buildFlash();
      this.initScroll();
      this.loop();
    });
  }

  ngOnDestroy(): void {
    this.st?.kill();
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.renderer?.dispose();
    this.scene?.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.isMesh || (o as THREE.Points).isPoints) {
        m.geometry?.dispose();
        const mat = m.material;
        (Array.isArray(mat) ? mat : [mat]).forEach((x: THREE.Material) => x?.dispose());
      }
    });
  }

  // ── Renderer ───────────────────────────────────────────────────
  private initRenderer(): void {
    const canvas = this.canvasRef.nativeElement;
    const w = canvas.clientWidth  || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: false, alpha: false, powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled   = true;
    this.renderer.shadowMap.type      = THREE.PCFShadowMap;
    this.renderer.outputColorSpace    = THREE.SRGBColorSpace;
    this.renderer.toneMapping         = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);
    this.scene.fog = new THREE.FogExp2(0x000000, 0.012);

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.01, 120);
    this.camera.position.copy(this.camTgt);
    this.camera.lookAt(this.lookTgt);

    this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType });
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new EffectPass(this.camera,
      new BloomEffect({ intensity: 0.60, luminanceThreshold: 0.65, luminanceSmoothing: 0.05, radius: 0.75 }),
      new SMAAEffect(),
      new VignetteEffect({ darkness: 0.80, offset: 0.30 }),
    ));
    this.composer.setSize(w, h);

    this.ro = new ResizeObserver(entries => {
      for (const e of entries) {
        const { width: rw, height: rh } = e.contentRect;
        if (rw < 1 || rh < 1) continue;
        this.camera.aspect = rw / rh;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(rw, rh, false);
        this.composer.setSize(rw, rh);
      }
    });
    this.ro.observe(canvas);
  }

  private initEnv(): void {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.02).texture;
    pmrem.dispose();
  }

  // ── Reel ──────────────────────────────────────────────────────
  private buildReel(): void {
    this.reelGroup = new THREE.Group();
    this.reelGroup.rotation.x = Math.PI / 2;
    this.scene.add(this.reelGroup);

    // Sprint 3: reduced clearcoat + higher roughness → dark gunmetal not chrome
    const metal = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x1a1a1e), metalness: 0.96, roughness: 0.18,
      clearcoat: 0.55, clearcoatRoughness: 0.14,
      normalMap: this.makeBrushedNormal(), normalScale: new THREE.Vector2(0.45, 0.45),
      envMapIntensity: 1.8,
    });
    const darkMetal = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x141418), metalness: 0.95, roughness: 0.18, envMapIntensity: 1.6,
    });

    // Rim
    const rimPts = [
      new THREE.Vector2(R_GROOVE,   -D_HALF - 0.025), new THREE.Vector2(R_GROOVE,   -D_HALF + 0.005),
      new THREE.Vector2(R_FLANGE_IN,-D_HALF + 0.005), new THREE.Vector2(R_FLANGE_IN,-D_HALF - 0.025),
      new THREE.Vector2(R_OUTER,    -D_HALF - 0.025), new THREE.Vector2(R_OUTER,     D_HALF + 0.025),
      new THREE.Vector2(R_FLANGE_IN, D_HALF + 0.025), new THREE.Vector2(R_FLANGE_IN, D_HALF - 0.005),
      new THREE.Vector2(R_GROOVE,    D_HALF - 0.005), new THREE.Vector2(R_GROOVE,    D_HALF + 0.025),
    ];
    this.reelGroup.add(new THREE.Mesh(new THREE.LatheGeometry(rimPts, 128), metal));

    // 6 spokes
    const spokeGeo = this.buildSpokeGeo();
    for (let i = 0; i < N_SPOKES; i++) {
      const s = new THREE.Mesh(spokeGeo, metal);
      s.rotation.y = (i / N_SPOKES) * Math.PI * 2;
      s.castShadow = true;
      this.reelGroup.add(s);
    }

    // Hub
    this.reelGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(R_HUB, R_HUB, D_TOTAL, 64), darkMetal));
    for (const y of [-D_HALF, D_HALF]) {
      const hr = new THREE.Mesh(new THREE.RingGeometry(R_BOSS + 0.04, R_HUB, 64), metal);
      hr.rotation.x = -Math.PI / 2; hr.position.y = y; this.reelGroup.add(hr);
    }
    this.reelGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(R_BOSS, R_BOSS, D_TOTAL + 0.02, 32), darkMetal));
    for (const y of [-D_HALF - 0.01, D_HALF + 0.01]) {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(R_BOSS, 32), darkMetal);
      cap.rotation.x = y > 0 ? -Math.PI / 2 : Math.PI / 2; cap.position.y = y; this.reelGroup.add(cap);
    }
    const boltMat = new THREE.MeshStandardMaterial({ color: 0x060608, roughness: 0.9 });
    const boltGeo = new THREE.CylinderGeometry(R_BOLT, R_BOLT, D_TOTAL + 0.06, 8);
    for (let i = 0; i < N_BOLTS; i++) {
      const a = (i / N_BOLTS) * Math.PI * 2;
      const b = new THREE.Mesh(boltGeo, boltMat);
      b.position.set(Math.cos(a) * R_BOLT_RING, 0, Math.sin(a) * R_BOLT_RING); this.reelGroup.add(b);
    }

    // Wound film — concentric ring face + edge layers
    const woundFaceMat = new THREE.MeshStandardMaterial({ map: this.makeWoundFilmFaceTex(), roughness: 0.55 });
    const woundEdgeMat = new THREE.MeshStandardMaterial({ map: this.makeWoundFilmEdgeTex(), roughness: 0.60 });
    this.reelGroup.add(new THREE.Mesh(
      new THREE.CylinderGeometry(R_GROOVE - 0.016, R_GROOVE - 0.016, D_HALF * 2 - 0.02, 128, 1, false),
      [woundEdgeMat, woundFaceMat, woundFaceMat],
    ));
    for (let layer = 1; layer <= 3; layer++) {
      const rO = (R_GROOVE - 0.016) - layer * 0.18;
      if (rO < R_HUB + 0.06) break;
      this.reelGroup.add(new THREE.Mesh(
        new THREE.CylinderGeometry(rO, rO, D_HALF * 2 - 0.02 - layer * 0.01, 64, 1, true),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x0e0b08), roughness: 0.7 }),
      ));
    }

    // Leader tail
    const leaderMat = new THREE.MeshStandardMaterial({
      map: this.makeLeaderStripTex(), roughness: 0.28, side: THREE.DoubleSide,
    });
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.6, 1, 12), leaderMat);
    const la = (220 * Math.PI) / 180;
    seg.position.set(Math.cos(la) * (R_GROOVE - 0.02), -(D_HALF + 0.82), Math.sin(la) * 0.12);
    seg.rotation.z = la + Math.PI / 2; seg.rotation.x = 0.28;
    this.reelGroup.add(seg);

    this.reelGroup.add(new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, D_TOTAL + 0.06, 6),
      new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.9 }),
    ));
    this.reelGroup.traverse(o => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
  }

  private buildSpokeGeo(): THREE.BufferGeometry {
    const R0 = R_SPOKE_ROOT + 0.01, R1 = R_SPOKE_TIP;
    const a0 = 0.215, a1 = 0.115, d = D_HALF;
    const P = (r: number, a: number, y: number) => [r * Math.cos(a), y, r * Math.sin(a)];
    const pos = new Float32Array([
      ...P(R0,-a0,+d),...P(R0,+a0,+d),...P(R1,+a1,+d),...P(R1,-a1,+d),
      ...P(R0,-a0,-d),...P(R0,+a0,-d),...P(R1,+a1,-d),...P(R1,-a1,-d),
    ]);
    const idx = [0,1,2,0,2,3, 4,6,5,4,7,6, 0,4,7,0,7,3, 1,2,6,1,6,5, 0,5,4,0,1,5, 3,2,6,3,6,7];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }

  // ── Glass ground ───────────────────────────────────────────────
  private buildGlassGround(): void {
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x0a1418), metalness: 0.0, roughness: 0.02,
      transmission: 0.78, thickness: 0.18, ior: 1.52,
      clearcoat: 1.0, clearcoatRoughness: 0.01, envMapIntensity: 2.5,
      transparent: true, reflectivity: 0.95,
    });
    const glass = new THREE.Mesh(new THREE.BoxGeometry(40, 0.06, 40), glassMat);
    glass.position.y = GROUND_Y - 0.03; glass.receiveShadow = true;
    this.scene.add(glass);

    const depthMesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(0x050708), roughness: 0.9 }));
    depthMesh.rotation.x = -Math.PI / 2; depthMesh.position.y = GROUND_Y - 0.20;
    this.scene.add(depthMesh);

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.45 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = GROUND_Y; shadow.receiveShadow = true;
    this.scene.add(shadow);

    this.glassCrackMat = new THREE.MeshBasicMaterial({
      map: this.makeGlassCrackTex(), transparent: true, opacity: 0, depthWrite: false,
    });
    const crackMesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), this.glassCrackMat);
    crackMesh.rotation.x = -Math.PI / 2; crackMesh.position.y = GROUND_Y + 0.01;
    this.scene.add(crackMesh);
  }

  // ── Lights ─────────────────────────────────────────────────────
  private buildLights(): void {
    const key = new THREE.SpotLight(0xfff5e4, 2.0);
    key.position.set(-4, 6, 4); key.target.position.set(0, 0, 0);
    key.angle = 0.36; key.penumbra = 0.45; key.decay = 1.5;
    key.castShadow = true; key.shadow.mapSize.setScalar(2048); key.shadow.radius = 3;
    this.scene.add(key, key.target);

    const rim = new THREE.SpotLight(0x3a5caa, 2.0);
    rim.position.set(3, 0.5, -5); rim.target.position.set(0, 0, 0);
    rim.angle = 0.55; rim.penumbra = 0.5; rim.decay = 1.4;
    this.scene.add(rim, rim.target);

    const fill = new THREE.DirectionalLight(0xa0a8b0, 0.14);
    fill.position.set(3, 2, 3);
    this.scene.add(fill);

    const bounce = new THREE.PointLight(0xb06820, 0.35, 8);
    bounce.position.set(0, -2.0, 0.8); this.scene.add(bounce);

    const underGlow = new THREE.PointLight(0x203040, 0.0, 6);
    underGlow.position.set(0, GROUND_Y - 0.3, 0);
    (underGlow as any).__isUnderGlow = true;
    this.scene.add(underGlow);
  }

  // ── Impact FX ──────────────────────────────────────────────────
  private buildImpactFX(): void {
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xc07828, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
      const m = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.20, 64), mat);
      m.rotation.x = -Math.PI / 2; m.position.y = GROUND_Y + 0.01; m.visible = false;
      this.scene.add(m); this.shockRings.push({ m, mat });
    }
    const N = 500; const pos = new Float32Array(N * 3); this.dustVels = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, spd = 0.02 + Math.random() * 0.07;
      this.dustVels[i*3] = Math.cos(a)*spd; this.dustVels[i*3+1] = 0.02+Math.random()*0.09; this.dustVels[i*3+2] = Math.sin(a)*spd;
    }
    const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustPts = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0x9a8a6a, size: 0.028, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.dustPts.position.y = GROUND_Y + 0.01; this.dustPts.visible = false; this.scene.add(this.dustPts);

    const SN = 300; const sPos = new Float32Array(SN * 3); this.shardVels = new Float32Array(SN * 3);
    for (let i = 0; i < SN; i++) {
      const a = Math.random()*Math.PI*2, spd = 0.03+Math.random()*0.12;
      this.shardVels[i*3] = Math.cos(a)*spd; this.shardVels[i*3+1] = 0.04+Math.random()*0.15; this.shardVels[i*3+2] = Math.sin(a)*spd;
    }
    const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    this.glassShardPts = new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xb8dde8, size: 0.035, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.glassShardPts.position.y = GROUND_Y + 0.01; this.glassShardPts.visible = false; this.scene.add(this.glassShardPts);
  }

  // ── Film strip ─────────────────────────────────────────────────
  private buildStrip(): void {
    // Longer strip curve — accommodates 5 portal frames for Sprint 2
    this.stripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3( 0.0, GROUND_Y + 0.18,  0.3),
      new THREE.Vector3( 0.8, GROUND_Y + 0.35,  0.6),
      new THREE.Vector3( 1.6, GROUND_Y + 0.22,  0.2),
      new THREE.Vector3( 2.4, GROUND_Y + 0.08,  0.5),
      new THREE.Vector3( 3.2, GROUND_Y + 0.04, -0.1),
      new THREE.Vector3( 4.2, GROUND_Y + 0.03,  0.4),
      new THREE.Vector3( 5.4, GROUND_Y + 0.03, -0.1),
      new THREE.Vector3( 6.6, GROUND_Y + 0.03,  0.3),
      new THREE.Vector3( 7.8, GROUND_Y + 0.03, -0.1),
      new THREE.Vector3( 9.2, GROUND_Y + 0.03,  0.2),
      new THREE.Vector3(10.8, GROUND_Y + 0.03,  0.0),
    ]);

    const geo = this.buildRibbon(this.stripCurve, 0.42, 420);
    this.stripMax = geo.index!.count; geo.setDrawRange(0, 0);

    this.stripMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      map: this.makeStripTex(), roughness: 0.30, transparent: true, opacity: 0.96, side: THREE.DoubleSide,
    }));
    this.stripMesh.visible = false; this.scene.add(this.stripMesh);

    const gGeo = this.buildRibbon(this.stripCurve, 0.46, 420); gGeo.setDrawRange(0, 0);
    this.stripGlow = new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({
      color: 0xc88830, emissive: new THREE.Color(0xc88830), emissiveIntensity: 0.55,
      transparent: true, opacity: 0.20, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.stripGlow.visible = false; this.scene.add(this.stripGlow);
  }

  // ── Sprint 2 — Portal frames (5 glowing rectangular borders) ──
  private buildPortalFrames(): void {
    if (!this.stripCurve) return;

    // Portal frame t-values along the strip curve — 5 evenly spaced portals
    const tValues = [0.14, 0.30, 0.47, 0.63, 0.80];

    tValues.forEach((t, i) => {
      const pos = this.stripCurve!.getPoint(t);
      const tangent = this.stripCurve!.getTangent(t).normalize();

      const group = new THREE.Group();
      group.position.copy(pos).setY(GROUND_Y + 0.24); // above strip surface

      // Frame width/height matching strip dimensions
      const FW = 0.42, FH = 0.34, TH = 0.012;

      const mat = new THREE.MeshStandardMaterial({
        color: 0xc88820, emissive: new THREE.Color(0xc88820),
        emissiveIntensity: 0.0, transparent: true, opacity: 0.0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      this.portalMats.push(mat);

      // Build rectangular frame from 4 thin boxes
      const edges = [
        { pos: [0, FH/2, 0],  size: [FW + TH*2, TH, TH] },   // top
        { pos: [0, -FH/2, 0], size: [FW + TH*2, TH, TH] },   // bottom
        { pos: [-FW/2, 0, 0], size: [TH, FH, TH] },           // left
        { pos: [FW/2, 0, 0],  size: [TH, FH, TH] },           // right
      ];
      for (const edge of edges) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(...(edge.size as [number,number,number])), mat);
        mesh.position.set(...(edge.pos as [number,number,number]));
        group.add(mesh);
      }

      // Corner accent glows
      const cornerMat = mat.clone();
      cornerMat.opacity = 0.0;
      [[FW/2, FH/2],[-FW/2,FH/2],[FW/2,-FH/2],[-FW/2,-FH/2]].forEach(([cx, cy]) => {
        const corner = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), cornerMat);
        corner.position.set(cx, cy, 0);
        group.add(corner);
      });

      // Orient frame: align to strip direction but keep vertical
      const forward = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
      if (forward.lengthSq() > 0.001) {
        group.lookAt(group.position.clone().add(forward));
      }

      group.visible = false;
      this.scene.add(group);
      this.portalGroups.push(group);
    });
  }

  // ── Ambient particles ──────────────────────────────────────────
  private buildAmbient(): void {
    const N = 600; const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i*3]=(Math.random()-0.5)*16; pos[i*3+1]=(Math.random()-0.5)*10; pos[i*3+2]=(Math.random()-0.5)*10-2;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.ambPts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xc8902a, size: 0.016, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.ambPts);
  }

  private buildFlash(): void {
    this.flashMat = new THREE.MeshBasicMaterial({ color: 0xd09050, transparent: true, opacity: 0, depthTest: false });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), this.flashMat);
    fl.renderOrder = 999; fl.position.z = 0.5; this.scene.add(fl);
  }

  // ── Master scroll timeline (Sprint 1 + Sprint 2) ───────────────
  private initScroll(): void {
    const tl = gsap.timeline({ paused: true });

    // ── Sprint 1 phases (compressed to end by ~0.64) ──────────────
    tl.to(this.reelGroup.rotation, {
      z: 0.32, ease: 'power1.inOut', duration: 0.09,
      onStart: () => { this.idleSpin = false; },
    }, 0.18);
    tl.to(this.camTgt, { z: 8.5, ease: 'power1.inOut', duration: 0.09 }, 0.18);

    // Free fall
    tl.to(this.reelGroup.rotation, { x: 0.08, z: 0.20, ease: 'power3.in', duration: 0.16 }, 0.27);
    tl.to(this.reelGroup.position, { y: -0.8, ease: 'power3.in', duration: 0.16 }, 0.27);
    tl.to(this.camTgt, { y: 0.8, z: 9.5, ease: 'power2.inOut', duration: 0.16 }, 0.27);

    // Impact
    tl.to(this.reelGroup.position, { y: GROUND_Y + 0.26, x: 0.2, ease: 'power4.in', duration: 0.07 }, 0.43);
    tl.to(this.reelGroup.rotation, { x: 0.14, ease: 'power4.in', duration: 0.07 }, 0.43);
    tl.to(this.reelGroup.rotation, {
      x: -0.04, ease: 'elastic.out(1,0.38)', duration: 0.22,
      onStart: () => this.fireImpact(),
    }, 0.50);
    tl.to(this.reelGroup.position, { y: GROUND_Y + 0.22, ease: 'bounce.out', duration: 0.15 }, 0.50);

    // Camera follows strip as it unwinds
    tl.to(this.camTgt,  { x: 2.0, y: 1.8, z: 10.5, ease: 'power2.inOut', duration: 0.10 }, 0.54);
    tl.to(this.lookTgt, { x: 2.0, y: GROUND_Y + 0.4, ease: 'power2.inOut', duration: 0.10 }, 0.54);
    tl.to(this.camTgt,  { x: 5.5, y: 0.8, z: 8.5, ease: 'power2.inOut', duration: 0.08 }, 0.60);
    tl.to(this.lookTgt, { x: 5.5, y: GROUND_Y + 0.15, ease: 'power2.inOut', duration: 0.08 }, 0.60);

    // ── Sprint 2 / Sprint 3 — Portal camera choreography ──────────
    // Each portal is approached from a slightly elevated angle, then
    // the camera moves close to the strip level for a cinematic portal entry.
    const portalCamPos = [
      { x: 1.6, y: 0.55, z: 2.6, lx: 1.6, ly: GROUND_Y+0.24 },   // HOME
      { x: 3.4, y: 0.55, z: 2.6, lx: 3.4, ly: GROUND_Y+0.24 },   // SERVICES
      { x: 5.3, y: 0.55, z: 2.6, lx: 5.3, ly: GROUND_Y+0.24 },   // PORTFOLIO
      { x: 7.1, y: 0.55, z: 2.6, lx: 7.1, ly: GROUND_Y+0.24 },   // PROCESS
      { x: 9.0, y: 0.55, z: 2.6, lx: 9.0, ly: GROUND_Y+0.24 },   // CONTACT
    ];

    SECTION_PHASES.forEach((ph, i) => {
      const cp = portalCamPos[i];
      const dur = ph.enter - ph.approach;
      tl.to(this.camTgt,  { x: cp.x, y: cp.y, z: cp.z, ease: 'power2.inOut', duration: dur }, ph.approach);
      tl.to(this.lookTgt, { x: cp.lx, y: cp.ly, ease: 'power2.inOut', duration: dur }, ph.approach);
    });

    // ── Sprint 3 — Journey Complete (per AI Studio Manual §17) ────
    // Camera slowly pulls back to reveal the full cracked glass floor,
    // the reel lying at one end, and the entire film strip laid out.
    tl.to(this.camTgt, {
      x: 4.5, y: 9.0, z: 16.0, ease: 'power2.inOut', duration: 0.018,
    }, 0.982);
    tl.to(this.lookTgt, {
      x: 3.5, y: GROUND_Y + 0.5, z: 0, ease: 'power2.inOut', duration: 0.018,
    }, 0.982);

    this.st = ScrollTrigger.create({
      trigger: this.sectionRef.nativeElement,
      start: 'top top', end: 'bottom bottom', scrub: 2.0,
      onUpdate: ({ progress: p }) => {
        this.scrollP = p;
        tl.progress(Math.min(p, 1));
        this.onScrollUpdate(p);
      },
    });
  }

  // ── Per-frame scroll reactions ─────────────────────────────────
  private onScrollUpdate(p: number): void {
    // Strip unwind (Sprint 3: adjusted timing range)
    if (this.stripMesh) {
      const vis = p > 0.38;
      this.stripMesh.visible = vis;
      if (this.stripGlow) this.stripGlow.visible = vis;
      if (vis) {
        const cnt = Math.floor(ss(0.38, 0.64, p) * this.stripMax);
        this.stripMesh.geometry.setDrawRange(0, cnt);
        if (this.stripGlow) this.stripGlow.geometry.setDrawRange(0, cnt);
      }
    }

    // Flash on impact (Sprint 3: adjusted to new impact timing ~0.43)
    if (p > 0.43 && p < 0.54) {
      this.flashMat.opacity = ss(0.43, 0.46, p) * 0.32 * (1 - ss(0.46, 0.54, p));
    } else {
      this.flashMat.opacity = Math.max(0, this.flashMat.opacity - 0.05);
    }

    // Glass crack — Sprint 3: more visible (opacity up to 0.96)
    if (this.glassCrackMat) {
      this.glassCrackMat.opacity = Math.min(0.96, ss(0.43, 0.56, p) * 0.96);
    }

    // Under-glass glow
    this.scene.traverse(o => {
      if ((o as any).__isUnderGlow) (o as THREE.PointLight).intensity = ss(0.43, 0.62, p) * 0.7;
    });

    // ── Sprint 2 — Portal frame animations ───────────────────────
    SECTION_PHASES.forEach((ph, i) => {
      const group = this.portalGroups[i];
      const mat   = this.portalMats[i];
      if (!group || !mat) return;

      const glow = ss(ph.approach, ph.enter, p);
      const fade = 1 - ss(ph.exit - 0.008, ph.exit, p);
      const intensity = glow * fade;

      group.visible = intensity > 0.005;
      mat.opacity   = intensity * 0.92;
      mat.emissiveIntensity = intensity * 3.5 * (1 + Math.sin(this.clock.elapsedTime * 4) * 0.08);
    });

    // ── Sprint 2 — Active section detection ───────────────────────
    let newActive = -1;
    SECTION_PHASES.forEach((ph, i) => {
      if (p >= ph.enter && p < ph.exit) newActive = i;
    });

    if (newActive !== this.activeSection()) {
      this.zone.run(() => this.activeSection.set(newActive));
      // Flash when entering a new section
      if (newActive >= 0) {
        this.flashMat.opacity = 0.45;
      }
    }
  }

  private fireImpact(): void {
    if (this.impactFired) return;
    this.impactFired = this.impactLive = true; this.impactTime = 0;
    this.dustPts.visible = true;

    const s = 0.10;
    gsap.timeline()
      .to(this.camShake, { x: s, duration: 0.05 })
      .to(this.camShake, { x: -s*1.5, y: s*0.4, duration: 0.07 })
      .to(this.camShake, { x: s*0.3, y: -s*0.2, duration: 0.06 })
      .to(this.camShake, { x: 0, y: 0, duration: 0.14, ease: 'power2.out' });

    this.shockRings.forEach(({ m, mat }, i) => {
      setTimeout(() => {
        m.visible = true; m.scale.setScalar(0.1); mat.opacity = 0.88;
        gsap.to(m.scale, { x: 9, y: 9, z: 9, duration: 1.1, ease: 'power2.out' });
        gsap.to(mat, { opacity: 0, duration: 1.1, ease: 'power2.in', onComplete: () => { m.visible = false; } });
      }, i * 150);
    });

    if (this.glassShardPts) { this.glassShardPts.visible = true; this.shardLive = true; this.shardTime = 0; }
    if (this.glassCrackMat) gsap.to(this.glassCrackMat, { opacity: 0.88, duration: 0.25, ease: 'power2.out' });
  }

  // ── Render loop ────────────────────────────────────────────────
  private loop(): void {
    const tick = () => {
      this.raf = requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const t  = this.clock.elapsedTime;

      if (this.idleSpin) {
        this.reelGroup.rotation.z += dt * 0.22;
        this.reelGroup.position.y = Math.sin(t * 0.44) * 0.07;
      }

      // Ambient drift
      const aArr = this.ambPts.geometry.attributes['position'].array as Float32Array;
      for (let i = 0; i < 600; i++) {
        aArr[i*3+1] += Math.sin(t*0.28+i*0.4)*0.00015;
        aArr[i*3]   += Math.cos(t*0.19+i*0.6)*0.00008;
      }
      this.ambPts.geometry.attributes['position'].needsUpdate = true;

      // Dust
      if (this.impactLive && this.dustPts.visible) {
        this.impactTime += dt;
        const pr = Math.min(this.impactTime/2.5,1);
        const dMat = this.dustPts.material as THREE.PointsMaterial;
        dMat.opacity = pr<0.12?pr*7:Math.max(0,1-(pr-0.12)/0.88);
        if (dMat.opacity<0.001){this.dustPts.visible=false;this.impactLive=false;}
        const dArr = this.dustPts.geometry.attributes['position'].array as Float32Array;
        for(let i=0;i<500;i++){dArr[i*3]+=this.dustVels[i*3]*dt*36;dArr[i*3+1]+=this.dustVels[i*3+1]*dt*36;dArr[i*3+2]+=this.dustVels[i*3+2]*dt*36;this.dustVels[i*3+1]-=0.0011;}
        this.dustPts.geometry.attributes['position'].needsUpdate=true;
      }

      // Glass shards
      if(this.shardLive&&this.glassShardPts?.visible){
        this.shardTime+=dt;
        const sr=Math.min(this.shardTime/1.8,1);
        const sMat=this.glassShardPts.material as THREE.PointsMaterial;
        sMat.opacity=sr<0.08?sr*10:Math.max(0,1-(sr-0.08)/0.92);
        if(sMat.opacity<0.001){this.glassShardPts.visible=false;this.shardLive=false;}
        const sArr=this.glassShardPts.geometry.attributes['position'].array as Float32Array;
        for(let i=0;i<300;i++){sArr[i*3]+=this.shardVels[i*3]*dt*28;sArr[i*3+1]+=this.shardVels[i*3+1]*dt*28;sArr[i*3+2]+=this.shardVels[i*3+2]*dt*28;this.shardVels[i*3+1]-=0.0022;}
        this.glassShardPts.geometry.attributes['position'].needsUpdate=true;
      }

      this.camera.position.lerp(this.camTgt.clone().add(this.camShake), 0.07);
      this.camera.lookAt(this.lookTgt);
      this.composer.render(dt);
    };
    tick();
  }

  // ── Texture helpers ────────────────────────────────────────────
  private makeBrushedNormal(): THREE.CanvasTexture {
    const c=document.createElement('canvas');c.width=512;c.height=512;
    const ctx=c.getContext('2d')!;ctx.fillStyle='#8080ff';ctx.fillRect(0,0,512,512);
    for(let y=0;y<512;y++){const v=122+Math.floor(Math.random()*14);ctx.fillStyle=`rgb(${v},${v},255)`;ctx.fillRect(0,y,512,1);}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,2);return t;
  }
  private makeWoundFilmFaceTex(): THREE.CanvasTexture {
    const S=512;const c=document.createElement('canvas');c.width=S;c.height=S;
    const ctx=c.getContext('2d')!;ctx.fillStyle='#0e0c09';ctx.fillRect(0,0,S,S);
    const cx=S/2,cy=S/2;
    for(let r=10;r<S/2;r+=4){const b=10+Math.floor(Math.random()*8);ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.strokeStyle=`rgb(${b+2},${b},${b-3})`;ctx.lineWidth=2.2;ctx.stroke();}
    for(let r=24;r<S/2;r+=18+Math.floor(Math.random()*10)){ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.strokeStyle='rgba(40,32,20,0.8)';ctx.lineWidth=1.0;ctx.stroke();}
    return new THREE.CanvasTexture(c);
  }
  private makeWoundFilmEdgeTex(): THREE.CanvasTexture {
    const W=512,H=128;const c=document.createElement('canvas');c.width=W;c.height=H;
    const ctx=c.getContext('2d')!;ctx.fillStyle='#0d0b08';ctx.fillRect(0,0,W,H);
    for(let y=0;y<H;y+=3){const v=10+Math.floor(Math.random()*10);ctx.fillStyle=`rgb(${v+2},${v},${v-2})`;ctx.fillRect(0,y,W,2);}
    for(let x=8;x<W-8;x+=16){ctx.fillStyle='#060402';ctx.fillRect(x-2,8+Math.floor(Math.random()*4),5,4);ctx.fillRect(x-2,H-12+Math.floor(Math.random()*4),5,4);}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
  }
  private makeLeaderStripTex(): THREE.CanvasTexture {
    const W=256,H=512;const c=document.createElement('canvas');c.width=W;c.height=H;
    const ctx=c.getContext('2d')!;ctx.fillStyle='#1c1208';ctx.fillRect(0,0,W,H);
    const fW=W-60,fH=68;
    for(let y=12;y<H;y+=fH+10){ctx.fillStyle='#0a0806';ctx.fillRect(30,y,fW,fH);ctx.strokeStyle='#2a1e0a';ctx.lineWidth=0.8;ctx.strokeRect(30,y,fW,fH);}
    for(let y=8;y<H-6;y+=18){ctx.fillStyle='#040300';ctx.fillRect(6,y,14,9);ctx.fillRect(W-20,y,14,9);ctx.strokeStyle='#1a1206';ctx.lineWidth=0.6;ctx.strokeRect(6,y,14,9);ctx.strokeRect(W-20,y,14,9);}
    ctx.fillStyle='#c8902a';ctx.font='8px monospace';ctx.textAlign='center';
    for(let f=0;f<8;f++){ctx.fillText(`${15+f}`,W/2,12+f*(fH+10));}
    return new THREE.CanvasTexture(c);
  }
  private makeStripTex(): THREE.CanvasTexture {
    const W=512,H=2048;const c=document.createElement('canvas');c.width=W;c.height=H;
    const ctx=c.getContext('2d')!;ctx.fillStyle='#1f1508';ctx.fillRect(0,0,W,H);
    const fH=H/5;
    for(let f=0;f<5;f++){
      const fy=f*fH;ctx.fillStyle='#050402';ctx.fillRect(0,fy,W,2);
      ctx.fillStyle='#251808';ctx.fillRect(42,fy+3,W-84,fH-6);
      ctx.fillStyle='#c8902a';ctx.font='bold 17px monospace';ctx.textAlign='center';ctx.fillText(`0${f+1}`,W/2,fy+fH-10);
      for(let sy=fy+8;sy<fy+fH-6;sy+=34){ctx.fillStyle='#030201';ctx.fillRect(8,sy,26,18);ctx.fillRect(W-34,sy,26,18);ctx.strokeStyle='#2c1e08';ctx.lineWidth=0.8;ctx.strokeRect(8,sy,26,18);ctx.strokeRect(W-34,sy,26,18);}
    }
    return new THREE.CanvasTexture(c);
  }
  private makeGlassCrackTex(): THREE.CanvasTexture {
    const S=2048;const c=document.createElement('canvas');c.width=S;c.height=S;
    const ctx=c.getContext('2d')!;const cx=S/2,cy=S/2;
    for(let r=5;r<50;r+=6){ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.strokeStyle=`rgba(210,235,240,${1.0-r/55})`;ctx.lineWidth=2;ctx.stroke();}
    ctx.beginPath();ctx.arc(cx,cy,22,0,Math.PI*2);ctx.fillStyle='rgba(220,240,245,0.92)';ctx.fill();
    // Sprint 3: brighter, more dramatic cracks
    for(let i=0;i<9;i++){const angle=(i/9)*Math.PI*2+(Math.random()-0.5)*0.18;this.drawGlassCrack(ctx,cx,cy,angle,560+Math.random()*240,0,4,S);}
    for(let i=0;i<18;i++){const angle=Math.random()*Math.PI*2,startR=50+Math.random()*130;this.drawGlassCrack(ctx,cx+Math.cos(angle)*startR,cy+Math.sin(angle)*startR,angle+(Math.random()-0.5)*0.9,140+Math.random()*200,1,3,S);}
    for(let r=80;r<520;r+=55+Math.random()*35){const as=Math.random()*Math.PI*2;ctx.beginPath();ctx.arc(cx,cy,r+(Math.random()-0.5)*12,as,as+0.6+Math.random()*1.4);ctx.strokeStyle=`rgba(220,242,248,${0.70-r/1100})`;ctx.lineWidth=1.5-r/1400;ctx.stroke();}
    return new THREE.CanvasTexture(c);
  }
  private drawGlassCrack(ctx:CanvasRenderingContext2D,x:number,y:number,angle:number,length:number,depth:number,maxDepth:number,S:number):void{
    if(length<18||depth>maxDepth)return;
    const a=angle+(Math.random()-0.5)*0.18;
    const ex=Math.max(5,Math.min(S-5,x+Math.cos(a)*length));
    const ey=Math.max(5,Math.min(S-5,y+Math.sin(a)*length));
    const mx=(x+ex)/2+(Math.random()-0.5)*22,my=(y+ey)/2+(Math.random()-0.5)*22;
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(mx,my,ex,ey);
    ctx.strokeStyle=`rgba(200,230,238,${Math.max(0.3,0.95-depth*0.22)})`;ctx.lineWidth=Math.max(0.4,2.8-depth*0.65);ctx.stroke();
    const branches=depth===0?3:depth===1?2:1;
    for(let b=0;b<branches;b++){const t=0.28+Math.random()*0.48;const bx=x+Math.cos(a)*length*t;const by=y+Math.sin(a)*length*t;this.drawGlassCrack(ctx,bx,by,a+(Math.random()>0.5?1:-1)*(0.35+Math.random()*0.55),length*(0.3+Math.random()*0.32),depth+1,maxDepth,S);}
  }
  private makeGroundNormal(): THREE.CanvasTexture {
    const c=document.createElement('canvas');c.width=256;c.height=256;
    const ctx=c.getContext('2d')!;ctx.fillStyle='#8080ff';ctx.fillRect(0,0,256,256);
    for(let i=0;i<2500;i++){const x=Math.random()*256,y=Math.random()*256,v=108+Math.floor(Math.random()*32);ctx.fillStyle=`rgb(${v},${v},255)`;ctx.fillRect(x,y,1+Math.random()*4,1);}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(10,10);return t;
  }
  private buildRibbon(curve:THREE.CatmullRomCurve3,w:number,segs:number):THREE.BufferGeometry{
    const pts=curve.getPoints(segs);const verts:number[]=[],uvs:number[]=[],norms:number[]=[],idx:number[]=[];
    const up=new THREE.Vector3(0,1,0);
    for(let i=0;i<pts.length;i++){
      const uv=i/(pts.length-1),pt=pts[i];
      const tg=i<pts.length-1?pts[i+1].clone().sub(pt).normalize():pt.clone().sub(pts[i-1]).normalize();
      const bn=new THREE.Vector3().crossVectors(tg,up).normalize();
      if(bn.lengthSq()<0.0001)bn.set(1,0,0);
      const L=pt.clone().addScaledVector(bn,-w/2),R=pt.clone().addScaledVector(bn,w/2);
      verts.push(L.x,L.y,L.z,R.x,R.y,R.z);uvs.push(0,uv,1,uv);norms.push(0,1,0,0,1,0);
      if(i>0){const b=(i-1)*2;idx.push(b,b+2,b+1,b+1,b+2,b+3);}
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(norms,3));
    g.setIndex(idx);return g;
  }
}
