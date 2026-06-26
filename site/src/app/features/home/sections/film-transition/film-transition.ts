import {
  Component, ChangeDetectionStrategy, AfterViewInit, OnDestroy,
  ElementRef, ViewChild, NgZone, inject
} from '@angular/core';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// ── Helpers ──────────────────────────────────────────────────────
const ss = (e0: number, e1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const L = THREE.MathUtils.lerp;

// ── Reel constants ────────────────────────────────────────────────
const R     = 2.6;
const HUB_R = 0.38;
const WIN_R = 0.64;
const WIN_D = 1.52;
const F_T   = 0.10;
const F_GAP = 0.44;
const SCALE = 0.58;

// ── Scroll phase breakpoints ──────────────────────────────────────
const PH2 = 0.14;   // reel settles
const PH3 = 0.25;   // orbit cards phase 1 + rotation begins
const PH4 = 0.40;   // orbit cards phase 2
const PH5 = 0.58;   // all 14 cards + orbit
const PH6 = 0.72;   // reel slows
const PH7 = 0.82;   // reel stops
const PH8 = 0.92;   // flash begins

// ── Post card data (horizontal scrolling strip) ───────────────────
export interface PostCard {
  id: string;
  tag: string;         // category tag
  username: string;    // mock handle
  badge: string;       // offer badge on image
  headline: string;    // main text on image
  caption: string;     // post caption
  cta: string;         // call to action
  likes: string;
  accent: string;      // hex accent color
}

export const POST_CARDS: PostCard[] = [
  {
    id:'fitness',     tag:'FITNESS & HEALTH', username:'@apextraining',
    badge:'FREE TRIAL',       headline:'45-DAY\nTRANSFORMATION',
    caption:'Push your limits. Build your legacy.',
    cta:'Join Now →', likes:'4.2K', accent:'#FFB800',
  },
  {
    id:'cafe',        tag:'CAFÉ & BREW',      username:'@brewandstory',
    badge:'NEW BLEND',        headline:'ARTISAN\nMORNING\nRITUAL',
    caption:'Single origin. Double the joy.',
    cta:'Order Online →', likes:'3.1K', accent:'#E8B87A',
  },
  {
    id:'restaurant',  tag:'FINE DINING',      username:'@grandtableofficial',
    badge:"CHEF'S TABLE",     headline:'AN EXPERIENCE\nBEYOND\nTASTE',
    caption:'Reserve your table. Create the memory.',
    cta:'Book a Table →', likes:'5.8K', accent:'#FF6B35',
  },
  {
    id:'realestate',  tag:'REAL ESTATE',      username:'@prestigerealty',
    badge:'NEW LAUNCH',       headline:'YOUR DREAM\nHOME\nAWAITS',
    caption:'Premium living. Priceless moments.',
    cta:'Schedule Visit →', likes:'2.9K', accent:'#C9A84C',
  },
  {
    id:'carwash',     tag:'AUTO CARE',        username:'@autocura',
    badge:'30% OFF TODAY',    headline:'SHOWROOM\nFINISH\nGUARANTEED',
    caption:'Your car deserves the best.',
    cta:'Book Now →', likes:'1.8K', accent:'#00C3FF',
  },
  {
    id:'fashion',     tag:'FASHION & STYLE',  username:'@museatelier',
    badge:'NEW DROP',         headline:'WEAR YOUR\nSTORY\nLOUDLY',
    caption:'SS25 Collection — Limited Edition.',
    cta:'Shop Now →', likes:'7.4K', accent:'#E040FB',
  },
  {
    id:'interior',    tag:'INTERIOR DESIGN',  username:'@vogueinteriors',
    badge:'FREE CONSULT',     headline:'SPACES THAT\nBREATHE\nLUXURY',
    caption:'From vision to extraordinary spaces.',
    cta:'Get a Quote →', likes:'3.6K', accent:'#D4AA40',
  },
  {
    id:'textile',     tag:'TEXTILE & FABRIC', username:'@weftandwarp',
    badge:'COLLECTION',       headline:'WOVEN WITH\nHERITAGE\n& CRAFT',
    caption:'Premium fabrics for premium brands.',
    cta:'View Catalog →', likes:'2.2K', accent:'#CE93D8',
  },
  {
    id:'jewellery',   tag:'FINE JEWELLERY',   username:'@aureliajewels',
    badge:'EXCLUSIVE',        headline:'TIMELESS\nFINE\nJEWELLERY',
    caption:'Crafted to outlast every trend.',
    cta:'Explore →', likes:'6.1K', accent:'#FFD700',
  },
  {
    id:'salon',       tag:'BEAUTY & SALON',   username:'@lumierestudio',
    badge:'BOOK NOW',         headline:'YOUR GLOW\nERA\nSTARTS HERE',
    caption:'Expert hands. Transformative results.',
    cta:'Book Session →', likes:'4.5K', accent:'#FF6B9D',
  },
  {
    id:'education',   tag:'EDUCATION',        username:'@horizonacademy',
    badge:'ENROLL NOW',       headline:'LEARN.\nGROW.\nLEAD.',
    caption:'Future-ready education for driven minds.',
    cta:'Apply Today →', likes:'2.7K', accent:'#4DB6E6',
  },
  {
    id:'healthcare',  tag:'HEALTHCARE',       username:'@vitalisclinic',
    badge:'WELLNESS',         headline:'YOUR HEALTH.\nOUR\nPRIORITY.',
    caption:'Expert care for a healthier tomorrow.',
    cta:'Book Consult →', likes:'3.3K', accent:'#69F0AE',
  },
  {
    id:'local',       tag:'LOCAL BUSINESS',   username:'@neighbourhoodco',
    badge:'SUPPORT LOCAL',    headline:'ROOTED IN\nYOUR\nCITY',
    caption:'Local pride. Global quality.',
    cta:'Discover More →', likes:'1.9K', accent:'#FF8A50',
  },
  {
    id:'commercial',  tag:'COMMERCIAL',       username:'@apexbrands',
    badge:'PARTNER',          headline:'SCALE YOUR\nBRAND\nFURTHER',
    caption:'Enterprise creative that drives results.',
    cta:"Let's Talk →", likes:'2.4K', accent:'#00BCD4',
  },
];

// Keep alias for orbit ring (future use)
export type OrbitCard = PostCard;
export const ORBIT_CARDS = POST_CARDS;

@Component({
  selector: 'app-film-transition',
  templateUrl: './film-transition.html',
  styleUrl:    './film-transition.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilmTransitionComponent implements AfterViewInit, OnDestroy {
  @ViewChild('section')      sectionRef!:     ElementRef<HTMLElement>;
  @ViewChild('canvas')       canvasRef!:      ElementRef<HTMLCanvasElement>;
  @ViewChild('cardSection')  cardSectionRef?: ElementRef<HTMLDivElement>;
  @ViewChild('cardTrack')    cardTrackRef?:   ElementRef<HTMLDivElement>;
  @ViewChild('ftHeader')     headerRef?:      ElementRef<HTMLDivElement>;

  private zone  = inject(NgZone);
  private clock = new THREE.Clock();
  private rafId = 0;

  // Three.js core
  private renderer!:    THREE.WebGLRenderer;
  private scene!:       THREE.Scene;
  private camera!:      THREE.PerspectiveCamera;
  private reelGroup!:   THREE.Group;
  private hubGlowMat!:  THREE.MeshPhysicalMaterial;
  private flashMat!:    THREE.MeshBasicMaterial;

  // Floor & shadow
  private contactShadow?: THREE.Mesh;
  private ambientBlob?:   THREE.Mesh;

  // Impact FX
  private groundFx!:         THREE.Group;
  private shockRingMat!:     THREE.MeshBasicMaterial;
  private shockRing!:        THREE.Mesh;
  private sparkPts!:         THREE.Points;
  private sparkVels          = new Float32Array(0);
  private impactActive       = false;
  private impactTime         = 0;

  // Camera targets
  private camPos  = new THREE.Vector3(0, 10, 2.5);
  private camLook = new THREE.Vector3(0, 0, 0);
  private camFOV  = 48;

  // Scroll state
  private scrollP     = 0;
  private lastScrollP = 0;
  private spinSpeed   = 0;

  // Coin-spin physics
  private coinAngle          = 0;     // current Y rotation (coin spin)
  private coinSpinVel        = 0;     // angular velocity (rad/frame)
  private coinSpinInitialized = false; // avoid jump on first entry to phase 3
  private cardTargetOffset   = 0;     // smooth target for card strip
  private wheelVelocity      = 0;
  private wheelTarget        = 0;
  private wheelBound         = this.onWheel.bind(this);

  // Card strip (horizontal scroll)
  private cardOffset = 0;
  private readonly CARD_STEP = 364;  // 340px card + 24px gap
  private readonly LOOP_W    = POST_CARDS.length * 364;

  // Orbit / phase (kept for potential future use)
  orbitPhase = 0;

  // GSAP
  private st?: ScrollTrigger;
  private fallTL?: gsap.core.Timeline;
  private resizeBound = this.onResize.bind(this);

  readonly postCards  = POST_CARDS;
  readonly orbitCards = ORBIT_CARDS;  // alias

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.initRenderer();
      this.initEnvironment();
      this.buildReel();
      this.buildFloor();
      this.buildGroundImpact();
      this.buildFlash();
      this.buildLights();
      this.initScroll();
      this.startLoop();
      window.addEventListener('resize', this.resizeBound, { passive: true });
      window.addEventListener('wheel',  this.wheelBound,  { passive: true });
    });
  }

  ngOnDestroy(): void {
    this.st?.kill();
    this.fallTL?.kill();
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resizeBound);
    window.removeEventListener('wheel',  this.wheelBound);
    this.renderer?.dispose();
    this.scene?.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m: THREE.Material) => m.dispose());
      }
    });
  }

  // ── Renderer (alpha:true — HTML orbit ring shows behind 3D reel) ─
  private initRenderer(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvasRef.nativeElement,
      antialias: false, alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace   = THREE.SRGBColorSpace;

    this.scene  = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.camFOV, w / h, 0.01, 80);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private initEnvironment(): void {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }

  // ── Dark matte floor + contact shadow blobs ───────────────────────
  private buildFloor(): void {
    // No floor mesh — CSS background provides dark atmosphere,
    // contact shadow blob below handles the grounding effect.

    // Contact shadow — radial gradient canvas texture
    const blob = this.makeShadowTexture('rgba(0,0,0,0.88)', 'rgba(0,0,0,0)');
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 6),
      new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: 0, depthWrite: false })
    );
    this.contactShadow.rotation.x  = -Math.PI / 2;
    // Placed well below the reel geometry so it never shows through windows
    // Reel bottom edge ≈ -2.2 world units; shadow at -2.5
    this.contactShadow.position.set(5.2, -2.5, 0);
    this.scene.add(this.contactShadow);

    // Ambient glow blob — even lower, wider spread
    const glow = this.makeShadowTexture('rgba(184,118,62,0.40)', 'rgba(184,118,62,0)');
    this.ambientBlob = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 10),
      new THREE.MeshBasicMaterial({
        map: glow, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.ambientBlob.rotation.x  = -Math.PI / 2;
    this.ambientBlob.position.set(5.2, -2.65, 0);
    this.scene.add(this.ambientBlob);
  }

  private makeShadowTexture(inner: string, outer: string): THREE.CanvasTexture {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    const g   = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0,    inner);
    g.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.4)'));
    g.addColorStop(1,    outer);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  // ── Film Reel (both flanges identical chrome) ─────────────────────
  private buildReel(): void {
    this.reelGroup = new THREE.Group();
    this.reelGroup.position.set(0, 10, 0);
    this.reelGroup.rotation.set(-(Math.PI / 2 - 0.20), 0.28, 0.18);
    this.reelGroup.scale.setScalar(SCALE);

    const chromeMat = new THREE.MeshPhysicalMaterial({
      color:              0xe8e8e8,
      metalness:          0.94,
      roughness:          0.06,
      clearcoat:          1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity:    1.6,
    });
    const filmCoreMat = new THREE.MeshStandardMaterial({
      color: 0x7a1c00, roughness: 0.78, metalness: 0.05,
    });
    this.hubGlowMat = new THREE.MeshPhysicalMaterial({
      color:              0x9c4c1e,
      metalness:          0.55,
      roughness:          0.22,
      clearcoat:          0.7,
      clearcoatRoughness: 0.08,
      iridescence:        0.95,
      iridescenceIOR:     2.0,
      emissive:           new THREE.Color(0xb8763e),
      emissiveIntensity:  0.4,
      envMapIntensity:    1.8,
    });
    const slotMat = new THREE.MeshPhysicalMaterial({ color: 0x080604, metalness: 0.3, roughness: 0.8 });
    const perfMat = new THREE.MeshStandardMaterial({ color: 0x060402, roughness: 0.9 });

    // CSG build — identical front and back flange
    const evalr = new Evaluator();
    const buildFlange = (): THREE.Mesh => {
      let disc: Brush = new Brush(new THREE.CylinderGeometry(R, R, F_T, 128, 1), chromeMat);
      disc.rotation.x = Math.PI / 2; disc.updateMatrixWorld();
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2 + Math.PI / 2;
        const hole  = new Brush(new THREE.CylinderGeometry(WIN_R, WIN_R, F_T + 0.07, 48, 1), chromeMat);
        hole.rotation.x = Math.PI / 2;
        hole.position.set(Math.cos(angle) * WIN_D, Math.sin(angle) * WIN_D, 0);
        hole.updateMatrixWorld();
        disc = evalr.evaluate(disc, hole, SUBTRACTION) as unknown as Brush;
        disc.updateMatrixWorld();
      }
      const ch = new Brush(new THREE.CylinderGeometry(HUB_R + 0.06, HUB_R + 0.06, F_T + 0.07, 48, 1), chromeMat);
      ch.rotation.x = Math.PI / 2; ch.updateMatrixWorld();
      disc = evalr.evaluate(disc, ch, SUBTRACTION) as unknown as Brush;
      return disc as unknown as THREE.Mesh;
    };

    const ff = buildFlange(); ff.position.z =  F_GAP / 2 + F_T / 2; ff.castShadow = true; this.reelGroup.add(ff);
    const bf = buildFlange(); bf.position.z = -(F_GAP / 2 + F_T / 2); bf.castShadow = true; this.reelGroup.add(bf);

    // Film core (amber spool)
    const fc = new THREE.Mesh(new THREE.CylinderGeometry(HUB_R + 0.32, HUB_R + 0.32, F_GAP, 64, 1, false), filmCoreMat);
    fc.rotation.x = Math.PI / 2; fc.castShadow = true; this.reelGroup.add(fc);

    // Edge perforations — both faces
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const pf = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.065), perfMat);
      pf.position.set(Math.cos(a) * (R - 0.06), Math.sin(a) * (R - 0.06), F_GAP / 2 + 0.01);
      pf.rotation.z = a; this.reelGroup.add(pf);
      const pb = pf.clone(); pb.position.z = -(F_GAP / 2 + 0.01); this.reelGroup.add(pb);
    }

    // Outer rim lip
    this.reelGroup.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.052, 24, 128), chromeMat));

    // Hub
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(HUB_R, HUB_R, F_GAP + F_T * 2 + 0.02, 48, 1, false),
      this.hubGlowMat
    );
    hub.rotation.x = Math.PI / 2; this.reelGroup.add(hub);

    // Hub face slots — both sides
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const cx = Math.cos(a) * (HUB_R * 0.72), cy = Math.sin(a) * (HUB_R * 0.72);
      const sf = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, F_T * 2.2), slotMat);
      sf.position.set(cx, cy, F_GAP / 2 + F_T * 0.5); sf.rotation.z = a; this.reelGroup.add(sf);
      const sb = sf.clone(); sb.position.z = -(F_GAP / 2 + F_T * 0.5); this.reelGroup.add(sb);
    }

    // Chrome edge band (both sides chrome — no orange)
    const eb = new THREE.Mesh(
      new THREE.CylinderGeometry(R * 0.84, R * 0.90, F_GAP * 0.8, 96, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0xd0d0d0, metalness: 0.90, roughness: 0.08, clearcoat: 0.9, side: THREE.BackSide, envMapIntensity: 1.5 })
    );
    eb.rotation.x = Math.PI / 2; this.reelGroup.add(eb);

    this.reelGroup.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.scene.add(this.reelGroup);
  }

  // ── Ground impact FX ──────────────────────────────────────────────
  private buildGroundImpact(): void {
    this.groundFx = new THREE.Group();
    this.groundFx.position.y = -(R * SCALE + 0.05);
    this.groundFx.visible = false;
    this.scene.add(this.groundFx);

    this.shockRingMat = new THREE.MeshBasicMaterial({ color: 0xe8943e, transparent: true, opacity: 0, side: THREE.DoubleSide });
    this.shockRing    = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.22, 64), this.shockRingMat);
    this.shockRing.rotation.x = -Math.PI / 2;
    this.groundFx.add(this.shockRing);

    const N = 120; const pos = new Float32Array(N * 3);
    this.sparkVels = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i*3] = pos[i*3+1] = pos[i*3+2] = 0;
      const a = Math.random() * Math.PI * 2, sp = 0.04 + Math.random() * 0.12;
      this.sparkVels[i*3] = Math.cos(a)*sp; this.sparkVels[i*3+1] = 0.03+Math.random()*0.09; this.sparkVels[i*3+2] = Math.sin(a)*sp;
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sparkPts = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xf0a030, size: 0.06, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.groundFx.add(this.sparkPts);
  }

  private buildFlash(): void {
    this.flashMat = new THREE.MeshBasicMaterial({ color: 0xffeedd, transparent: true, opacity: 0, depthTest: false });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), this.flashMat);
    fl.renderOrder = 999; fl.position.z = 0.2; this.scene.add(fl);
  }

  private buildLights(): void {
    this.scene.add(new THREE.AmbientLight(0x1a1408, 0.9));
    const key = new THREE.PointLight(0xffe8c0, 95, 30);
    key.position.set(4, 6, 7); key.castShadow = true; key.shadow.mapSize.setScalar(2048);
    this.scene.add(key);
    const fill = new THREE.PointLight(0x1a2a50, 32, 24); fill.position.set(-5, 0, 6); this.scene.add(fill);
    const rim  = new THREE.DirectionalLight(0xfff6e8, 0.65); rim.position.set(1, 9, -3); this.scene.add(rim);
    const under = new THREE.PointLight(0x4a1800, 55, 16); under.position.set(0, -5, 4); this.scene.add(under);
  }

  // ── GSAP ScrollTrigger ────────────────────────────────────────────
  private initScroll(): void {
    this.fallTL = gsap.timeline({ paused: true });

    // Phase 1: reel falls
    this.fallTL.to(this.reelGroup.position, { y: -(R * SCALE * 0.12), z: 0.3, ease: 'power2.in', duration: 1 }, 0);
    this.fallTL.to(this.reelGroup.rotation, { x: -(Math.PI / 2 - 0.1), y: 0, z: 0, ease: 'power1.in', duration: 1 }, 0);

    // Phase 2: landing bounce + settle to right
    this.fallTL.to(this.reelGroup.scale, { y: 0.85, duration: 0.05, ease: 'none' }, 1.0);
    this.fallTL.to(this.reelGroup.scale, { y: 1,    duration: 0.35, ease: 'elastic.out(0.8, 0.55)' }, 1.05);
    this.fallTL.to(this.reelGroup.rotation, { x: -0.30, z: 0.42, ease: 'elastic.out(0.7, 0.6)', duration: 1.0 }, 1.1);
    this.fallTL.to(this.reelGroup.position, { y: -(R * SCALE + 0.05), x: 5.2, ease: 'power3.out', duration: 0.85 }, 1.1);

    this.st = ScrollTrigger.create({
      trigger: this.sectionRef.nativeElement,
      start: 'top top', end: 'bottom bottom', scrub: 1.5,
      onUpdate: (self) => {
        const delta = self.progress - this.lastScrollP;
        this.lastScrollP = self.progress;
        this.scrollP     = self.progress;

        // Drive fall + settle (phase 1-2)
        this.fallTL!.progress(Math.min(self.progress / PH2, 1));

        // Coin spin: scroll adds to wheel velocity
        if (Math.abs(delta) > 0.0001)
          this.wheelTarget = Math.max(-0.12, Math.min(0.12, this.wheelTarget + delta * 8));

        this.onScrollFrame(self.progress);
      },
    });
  }

  // ── Per-frame scroll logic ────────────────────────────────────────
  private onScrollFrame(p: number): void {
    // Camera swing — top-down to eye-level
    const camT = ss(0.08, PH3, p);
    // Camera shifted left — reel at x=5.2 appears at right 25% of screen
    this.camPos.set(L(0, -1.0, camT), L(10, 1.5, camT), L(2.5, 9.5, camT));
    this.camLook.set(L(0, 1.5, camT), L(0, -(R * SCALE * 0.5), camT), 0);
    this.camFOV = L(48, 40, camT);

    // Fall spin speed
    if (p < 0.08) this.spinSpeed = L(0, 5.0, ss(0, 0.08, p));
    else if (p < PH2) this.spinSpeed = L(5.0, 0, ss(0.08, PH2, p));
    else this.spinSpeed = 0;

    // Impact FX — triggers when reel hits ground (~10% of fall complete)
    if (p > 0.10 && !this.impactActive) { this.impactActive = true; this.impactTime = 0; this.groundFx.visible = true; }

    // Shadow fades in ONLY after reel has landed — no shadow during fall
    // ss(0.12, 0.20) means shadow starts at 12% scroll (impact) and peaks at 20%
    const shadowT = ss(0.12, 0.22, p);
    if (this.contactShadow) {
      const mat = this.contactShadow.material as THREE.MeshBasicMaterial;
      mat.opacity = shadowT * 0.70;
      // Shadow scales up as reel settles (starts small, expands to full size)
      const sc = shadowT * 0.6 + 0.4;
      this.contactShadow.scale.set(sc, 1, sc * 0.60);
    }
    if (this.ambientBlob) {
      (this.ambientBlob.material as THREE.MeshBasicMaterial).opacity = shadowT * 0.18;
    }

    // Card strip + header visibility (spin hint removed)
    const showCards = p >= PH3 && p < PH8;
    const cardSec   = this.cardSectionRef?.nativeElement;
    const hdrEl     = this.headerRef?.nativeElement || this.sectionRef?.nativeElement?.querySelector('.ft-header');
    if (cardSec) cardSec.classList.toggle('ft-card-section--visible', showCards);
    if (hdrEl)  (hdrEl as HTMLElement).classList.toggle('ft-header--visible', showCards);

    // Phase tracking
    const newPhase = this.getPhase(p);
    if (newPhase !== this.orbitPhase) { this.orbitPhase = newPhase; }

    // Flash (phase 8)
    this.flashMat.opacity = ss(PH8, 1.0, p);
  }

  private getPhase(p: number): number {
    if (p < PH2) return 1;
    if (p < PH3) return 2;
    if (p < PH4) return 3;
    if (p < PH5) return 4;
    if (p < PH6) return 5;
    if (p < PH7) return 6;
    if (p < PH8) return 7;
    return 8;
  }

  // Wheel input → adds fine-grained control on top of scroll rotation
  private onWheel(e: WheelEvent): void {
    if (this.scrollP < PH3 || this.scrollP >= PH8) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    // Small input increments so wheel feels gradual and heavy, not jerky
    const mag = Math.min(Math.abs(e.deltaY), 200) * 0.00012;
    this.wheelTarget = Math.max(-0.08, Math.min(0.08, this.wheelTarget + dir * mag));
  }

  // ── RAF loop ──────────────────────────────────────────────────────
  private startLoop(): void {
    const loop = () => {
      this.rafId = requestAnimationFrame(loop);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const t  = this.clock.elapsedTime;

      // Fall tumble — smooth Y spin only, no Z wobble during fall (prevents flicker)
      if (this.spinSpeed > 0.005 && this.scrollP < PH2) {
        this.reelGroup.rotation.y += dt * this.spinSpeed;
      }

      // ── Wheel physics — high inertia, slow response ────────────────
      // lerp slowly toward target so input feels heavy and premium
      this.wheelVelocity += (this.wheelTarget - this.wheelVelocity) * 0.04;
      this.wheelVelocity *= 0.988;   // very slow friction — keeps moving
      this.wheelTarget   *= 0.88;    // target fades gently

      // ── Coin-spin: reel rotates like a coin resting on a surface ──
      if (this.scrollP >= PH3 && this.scrollP < PH8) {
        // On first entry: sync coinAngle to reel's current Y so no jump
        if (!this.coinSpinInitialized) {
          this.coinAngle = this.reelGroup.rotation.y;
          this.coinSpinInitialized = true;
        }

        const frictionMult = this.scrollP >= PH6
          ? Math.max(0, L(1.0, 0.0, ss(PH6, PH7, this.scrollP)))
          : 1.0;

        // Spin velocity: wheel/scroll input feeds in gently, very low friction
        this.coinSpinVel += this.wheelVelocity * 1.2 * frictionMult;
        this.coinSpinVel += 0.0025 * frictionMult;  // tiny constant drift
        this.coinSpinVel *= 0.9985;                  // near-zero friction — coin keeps spinning
        this.coinSpinVel  = Math.max(-0.12, Math.min(0.12, this.coinSpinVel));

        // Apply smooth Y-axis coin spin
        this.coinAngle += this.coinSpinVel;
        this.reelGroup.rotation.y = this.coinAngle;

        // Subtle precession wobble — very slow frequency, tiny amplitude
        const wobble = frictionMult * 0.028;
        this.reelGroup.rotation.x = -0.30 + Math.sin(t * 0.65) * wobble;
        this.reelGroup.rotation.z =  0.42 + Math.cos(t * 0.50) * wobble * 0.55;

        // Barely-perceptible vertical breathe
        this.reelGroup.position.y += Math.sin(t * 0.7) * 0.0005;

        // Card strip: lerp-based smooth movement (always silky)
        this.cardTargetOffset += this.wheelVelocity * 200 * frictionMult;
        this.cardTargetOffset  = ((this.cardTargetOffset % this.LOOP_W) + this.LOOP_W) % this.LOOP_W;
        // Lerp current offset toward target — avoids snapping
        const diff = this.cardTargetOffset - this.cardOffset;
        // Handle wrap-around
        const wrappedDiff = diff > this.LOOP_W / 2 ? diff - this.LOOP_W
                          : diff < -this.LOOP_W / 2 ? diff + this.LOOP_W : diff;
        this.cardOffset += wrappedDiff * 0.08;
        this.cardOffset  = ((this.cardOffset % this.LOOP_W) + this.LOOP_W) % this.LOOP_W;
        const track = this.cardTrackRef?.nativeElement;
        if (track) track.style.transform = `translateX(${(-this.cardOffset).toFixed(2)}px)`;
      }

      // Shadow tracks reel X/Z position (follows it during fall + settled)
      if (this.contactShadow && this.scrollP < PH8) {
        this.contactShadow.position.x = this.reelGroup.position.x;
        this.contactShadow.position.z = this.reelGroup.position.z * 0.5;
        if (this.ambientBlob) {
          this.ambientBlob.position.x = this.reelGroup.position.x;
          this.ambientBlob.position.z = this.reelGroup.position.z * 0.5;
        }
      }

      if (this.hubGlowMat) {
        this.hubGlowMat.emissiveIntensity = 0.40 + Math.sin(t * 1.5) * 0.14;
      }

      // Ground impact FX
      if (this.impactActive && this.groundFx?.visible) {
        this.impactTime += dt;
        const it = Math.min(this.impactTime / 1.5, 1);
        this.shockRing.scale.setScalar(1 + it * 11);
        this.shockRingMat.opacity = Math.max(0, (1 - it) * 0.82);
        const sa = this.sparkPts.geometry.attributes['position'] as THREE.BufferAttribute;
        (this.sparkPts.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - it * 1.4);
        for (let i = 0; i < 120; i++) {
          sa.array[i*3]   = (sa.array[i*3]   as number) + this.sparkVels[i*3]   * dt * 50;
          sa.array[i*3+1] = (sa.array[i*3+1] as number) + this.sparkVels[i*3+1] * dt * 50;
          sa.array[i*3+2] = (sa.array[i*3+2] as number) + this.sparkVels[i*3+2] * dt * 50;
          this.sparkVels[i*3+1] -= 0.002;
        }
        sa.needsUpdate = true;
      }

      // Smooth camera
      this.camera.position.lerp(this.camPos, 0.06);
      this.camera.lookAt(this.camLook);
      if (Math.abs(this.camera.fov - this.camFOV) > 0.1) {
        this.camera.fov = L(this.camera.fov, this.camFOV, 0.06);
        this.camera.updateProjectionMatrix();
      }

      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  private onResize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }
}
