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

const ss = (e0: number, e1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const L = THREE.MathUtils.lerp;

const R     = 2.6;
const HUB_R = 0.38;
const WIN_R = 0.64;
const WIN_D = 1.52;
const F_T   = 0.10;
const F_GAP = 0.44;

// Scroll phase constants (0–1)
const FALL_END  = 0.14;   // Reel finishes falling & settling
const POST_START = 0.18;  // First post appears
const POST_END   = 0.88;  // Last post exits
const FLASH_END  = 1.0;

// Post data
export interface FilmPost {
  id: string;
  frame: string;
  industry: string;
  tag: string;
  brand: string;
  headline: string;
  body: string;
  features: string[];
  cta: string;
  accent: string;
  stats: string[];
}

export const FILM_POSTS: FilmPost[] = [
  {
    id: 'fitness', frame: '01', industry: 'Fitness Studio', tag: 'HEALTH & FITNESS',
    brand: 'BEASTMODE STUDIO',
    headline: 'NO EXCUSES.\nJUST\nRESULTS.',
    body: 'The discipline you build here follows you everywhere.',
    features: ['Personal Training', '45-Day Program', 'Nutrition Plan'],
    cta: "DM 'BEAST' FOR FREE TRIAL",
    accent: '#FFB800',
    stats: ['500+ Members', '4.9★ Rating', 'Free First Session'],
  },
  {
    id: 'carwash', frame: '02', industry: 'Auto Detailing', tag: 'AUTO CARE',
    brand: 'AUTOCURA CAR CARE',
    headline: 'DO MORE\nWITH\nYOUR CAR.',
    body: 'Premium detailing that makes your car turn heads.',
    features: ['Ceramic Coating', 'Interior Spa', 'Engine Wash'],
    cta: 'BOOK NOW — LIMITED SLOTS',
    accent: '#00C3FF',
    stats: ['1000+ Cars Detailed', 'Doorstep Service', '100% Satisfaction'],
  },
  {
    id: 'beauty', frame: '03', industry: 'Beauty Salon', tag: 'BEAUTY & GLOW',
    brand: 'LUMIERE BEAUTY',
    headline: 'YOUR GLOW\nERA\nSTARTS NOW.',
    body: "Expert artists. Premium products.\nResults you'll love.",
    features: ['Skin Treatments', 'Hair Styling', 'Bridal Packages'],
    cta: 'BOOK A SESSION TODAY',
    accent: '#FF6B9D',
    stats: ['2000+ Happy Clients', 'Certified Artists', 'Premium Products'],
  },
  {
    id: 'restaurant', frame: '04', industry: 'Restaurant', tag: 'FOOD & DINING',
    brand: 'THE GRAND TABLE',
    headline: 'TASTE THE\nDIFFERENCE\nEVERY BITE.',
    body: 'Crafted for those who refuse to settle for ordinary.',
    features: ['Live Music Fridays', "Chef's Table", 'Private Events'],
    cta: 'RESERVE YOUR TABLE NOW',
    accent: '#FF6B35',
    stats: ['Est. 2018', '50-Seat Dining', 'Open 7 Days'],
  },
  {
    id: 'realestate', frame: '05', industry: 'Real Estate', tag: 'REAL ESTATE',
    brand: 'PRESTIGE REALTY',
    headline: 'YOUR DREAM\nHOME\nAWAITS.',
    body: 'Premium properties. Exclusive locations.',
    features: ['Luxury Villas', 'Commercial Spaces', 'Investment Plots'],
    cta: 'SCHEDULE A SITE VISIT',
    accent: '#C9A84C',
    stats: ['500+ Properties', 'Prime Locations', 'EMI Starting Low'],
  },
  {
    id: 'cafe', frame: '06', industry: 'Cafe & Coffee', tag: 'CAFE & BREW',
    brand: 'BREW & STORY',
    headline: 'MORNINGS\nMADE\nBETTER.',
    body: 'Single-origin beans. Handcrafted with love.',
    features: ['Specialty Brews', 'All-Day Breakfast', 'Work-Friendly'],
    cta: 'FIND US NEAR YOU',
    accent: '#E8B87A',
    stats: ['Open 7AM–10PM', '15+ Brew Options', 'Free WiFi'],
  },
  {
    id: 'fashion', frame: '07', industry: 'Fashion Store', tag: 'FASHION & STYLE',
    brand: 'MUSE ATELIER',
    headline: 'WEAR YOUR\nSTORY\nLOUDLY.',
    body: 'Curated collections. Timeless pieces.',
    features: ['New Arrivals Weekly', 'Personal Styling', 'Loyalty Rewards'],
    cta: 'SHOP THE NEW COLLECTION',
    accent: '#E040FB',
    stats: ['500+ Styles', 'Free Delivery', 'Easy Returns'],
  },
  {
    id: 'interior', frame: '08', industry: 'Interior Design', tag: 'INTERIOR DESIGN',
    brand: 'VOGUE INTERIORS',
    headline: 'SPACES\nTHAT INSPIRE\nLIVING.',
    body: 'From concept to reality. We build environments that feel like home.',
    features: ['3D Visualization', 'Full Renovation', 'Budget Plans'],
    cta: 'GET A FREE DESIGN QUOTE',
    accent: '#D4AA40',
    stats: ['300+ Projects', '5★ Average', 'Pan-City Service'],
  },
  {
    id: 'textile', frame: '09', industry: 'Textile Brand', tag: 'TEXTILE & FABRIC',
    brand: 'WEFT & WARP CO.',
    headline: 'FABRIC OF\nEXCELLENCE.\nWORN DAILY.',
    body: 'Premium quality weaves. Ethically sourced.',
    features: ['100% Natural Fibers', 'Custom Orders', 'Bulk Pricing'],
    cta: 'VIEW OUR CATALOG',
    accent: '#CE93D8',
    stats: ['Since 1998', '200+ Fabric Types', 'Export Quality'],
  },
  {
    id: 'startup', frame: '10', industry: 'Startup Launch', tag: 'TECH & STARTUP',
    brand: 'NEXUS LAUNCH',
    headline: 'BUILD.\nLAUNCH.\nSCALE.',
    body: 'Your product deserves a campaign as ambitious as your vision.',
    features: ['Brand Identity', 'Launch Campaign', 'Growth Marketing'],
    cta: "LET'S BUILD TOGETHER",
    accent: '#7C4DFF',
    stats: ['50+ Startups', 'INR 10Cr+ Raised', 'Avg. 3X Growth'],
  },
  {
    id: 'local', frame: '11', industry: 'Local Business', tag: 'LOCAL BRAND',
    brand: 'NEIGHBOURHOOD CO.',
    headline: 'ROOTED IN\nYOUR CITY.\nLOVED BY ALL.',
    body: "Great brands don't have to be global to be great.",
    features: ['Social Media Growth', 'Local SEO', 'Community Campaigns'],
    cta: 'GROW YOUR LOCAL BRAND',
    accent: '#FF8A50',
    stats: ['100+ Local Brands', 'City-Wide Reach', 'Affordable Packages'],
  },
  {
    id: 'nonprofit', frame: '12', industry: 'Non-Profit / NGO', tag: 'SOCIAL IMPACT',
    brand: 'RISE FOUNDATION',
    headline: 'CHANGE\nSTARTS WITH\nA STORY.',
    body: 'We help organisations tell stories that move people to act.',
    features: ['Impact Campaigns', 'Donor Outreach', 'Event Coverage'],
    cta: 'AMPLIFY YOUR CAUSE',
    accent: '#69F0AE',
    stats: ['40+ NGOs Served', '2M+ Reach', 'CSR Compliant'],
  },
  {
    id: 'commercial', frame: '13', industry: 'Commercial Brand', tag: 'B2B COMMERCIAL',
    brand: 'APEX BRANDS',
    headline: 'SCALE YOUR\nBRAND\nFURTHER.',
    body: 'Enterprise-grade creative for brands ready to dominate.',
    features: ['TVC Production', 'Campaign Strategy', 'ROI Analytics'],
    cta: 'PARTNER WITH US',
    accent: '#00BCD4',
    stats: ['20+ Enterprise Clients', 'National Reach', 'Proven ROI'],
  },
];

@Component({
  selector: 'app-film-transition',
  templateUrl: './film-transition.html',
  styleUrl:    './film-transition.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilmTransitionComponent implements AfterViewInit, OnDestroy {
  @ViewChild('section')     sectionRef!:   ElementRef<HTMLElement>;
  @ViewChild('canvas')      canvasRef!:    ElementRef<HTMLCanvasElement>;
  @ViewChild('postStage')   stageRef?:     ElementRef<HTMLDivElement>;
  @ViewChild('postCounter') counterRef?:   ElementRef<HTMLDivElement>;

  private zone  = inject(NgZone);
  private clock = new THREE.Clock();
  private rafId = 0;

  private renderer!:   THREE.WebGLRenderer;
  private scene!:      THREE.Scene;
  private camera!:     THREE.PerspectiveCamera;
  private reelGroup!:  THREE.Group;
  private hubGlowMat!: THREE.MeshPhysicalMaterial;
  private flashMat!:   THREE.MeshBasicMaterial;

  private camPos  = new THREE.Vector3(0, 10, 2.5);
  private camLook = new THREE.Vector3(0, 0, 0);
  private camFOV  = 48;

  private scrollP        = 0;
  private spinSpeed      = 0;
  private lastScrollP    = 0;
  private scrollVel      = 0;
  private activePost     = -1;
  private postVisible    = false;

  // Wheel-driven CW / CCW rotation — physical momentum model
  private wheelVelocity  = 0;   // current angular velocity (rad/frame)
  private wheelTarget    = 0;   // desired velocity from input
  private wheelBound     = this.onWheel.bind(this);

  // Shock ring for impact FX
  private groundFx!:        THREE.Group;
  private shockRingMat!:    THREE.MeshBasicMaterial;
  private shockRing!:       THREE.Mesh;
  private sparkPts!:        THREE.Points;
  private sparkVels         = new Float32Array(0);
  private impactActive      = false;
  private impactTime        = 0;

  private st?: ScrollTrigger;
  private fallTL?: gsap.core.Timeline;
  private resizeBound = this.onResize.bind(this);

  readonly filmPosts = FILM_POSTS;

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.initRenderer();
      this.initEnvironment();
      this.buildReel();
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

  // ── Renderer — alpha:true so reel floats over HTML posts ──────────
  private initRenderer(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvasRef.nativeElement,
      antialias: false,
      alpha: true,                // Transparent — posts show behind reel
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setClearColor(0x000000, 0);   // Clear to fully transparent
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace   = THREE.SRGBColorSpace;

    // No scene background — CSS dark background shows through transparent canvas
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

  // ── Film Reel (symmetrical chrome, SMALLER than posts) ───────────
  private buildReel(): void {
    this.reelGroup = new THREE.Group();
    this.reelGroup.position.set(0, 10, 0);
    this.reelGroup.rotation.set(-(Math.PI / 2 - 0.20), 0.28, 0.18);
    this.reelGroup.scale.setScalar(0.58);   // Compact — right-side accent

    const chromeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe8e8e8, metalness: 0.94, roughness: 0.06,
      clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.8,
    });
    const filmCoreMat = new THREE.MeshStandardMaterial({
      color: 0x7a1c00, roughness: 0.78, metalness: 0.05,
    });
    this.hubGlowMat = new THREE.MeshPhysicalMaterial({
      color: 0x9c4c1e, metalness: 0.55, roughness: 0.22,
      clearcoat: 0.7, clearcoatRoughness: 0.08,
      iridescence: 0.9, iridescenceIOR: 1.9,
      emissive: new THREE.Color(0xb8763e), emissiveIntensity: 0.35,
      envMapIntensity: 1.6,
    });
    const slotMat = new THREE.MeshPhysicalMaterial({ color: 0x080604, metalness: 0.3, roughness: 0.8 });

    const evalr = new Evaluator();
    const buildFlange = (): THREE.Mesh => {
      let disc: Brush = new Brush(new THREE.CylinderGeometry(R, R, F_T, 128, 1), chromeMat);
      disc.rotation.x = Math.PI / 2; disc.updateMatrixWorld();
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2 + Math.PI / 2;
        const hole = new Brush(new THREE.CylinderGeometry(WIN_R, WIN_R, F_T + 0.07, 48, 1), chromeMat);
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

    const fc = new THREE.Mesh(new THREE.CylinderGeometry(HUB_R + 0.32, HUB_R + 0.32, F_GAP, 64, 1, false), filmCoreMat);
    fc.rotation.x = Math.PI / 2; fc.castShadow = true; this.reelGroup.add(fc);

    const pm = new THREE.MeshStandardMaterial({ color: 0x060402, roughness: 0.9 });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const pf = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.065), pm);
      pf.position.set(Math.cos(a) * (R - 0.06), Math.sin(a) * (R - 0.06), F_GAP / 2 + 0.01);
      pf.rotation.z = a; this.reelGroup.add(pf);
      const pb = pf.clone(); pb.position.z = -(F_GAP / 2 + 0.01); this.reelGroup.add(pb);
    }

    this.reelGroup.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.052, 24, 128), chromeMat));

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(HUB_R, HUB_R, F_GAP + F_T * 2 + 0.02, 48, 1, false), this.hubGlowMat);
    hub.rotation.x = Math.PI / 2; this.reelGroup.add(hub);

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const cx = Math.cos(a) * (HUB_R * 0.72), cy = Math.sin(a) * (HUB_R * 0.72);
      const sf = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, F_T * 2.2), slotMat);
      sf.position.set(cx, cy, F_GAP / 2 + F_T * 0.5); sf.rotation.z = a; this.reelGroup.add(sf);
      const sb = sf.clone(); sb.position.z = -(F_GAP / 2 + F_T * 0.5); this.reelGroup.add(sb);
    }

    const eb = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.84, R * 0.90, F_GAP * 0.8, 96, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0xd0d0d0, metalness: 0.90, roughness: 0.08, clearcoat: 0.8, side: THREE.BackSide, envMapIntensity: 1.4 }));
    eb.rotation.x = Math.PI / 2; this.reelGroup.add(eb);

    this.reelGroup.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.scene.add(this.reelGroup);
  }

  private buildGroundImpact(): void {
    this.groundFx = new THREE.Group();
    this.groundFx.position.y = -(R * 1.3 * 0.72 + 0.05);
    this.groundFx.visible = false;
    this.scene.add(this.groundFx);

    this.shockRingMat = new THREE.MeshBasicMaterial({ color: 0xe8943e, transparent: true, opacity: 0, side: THREE.DoubleSide });
    this.shockRing = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.22, 64), this.shockRingMat);
    this.shockRing.rotation.x = -Math.PI / 2;
    this.groundFx.add(this.shockRing);

    const N = 120; const pos = new Float32Array(N * 3);
    this.sparkVels = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i*3] = pos[i*3+1] = pos[i*3+2] = 0;
      const a = Math.random() * Math.PI * 2, sp = 0.04 + Math.random() * 0.12;
      this.sparkVels[i*3] = Math.cos(a)*sp; this.sparkVels[i*3+1] = 0.03+Math.random()*0.08; this.sparkVels[i*3+2] = Math.sin(a)*sp;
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
    this.scene.add(new THREE.AmbientLight(0x1a1408, 0.8));
    const key = new THREE.PointLight(0xffe8c0, 90, 28);
    key.position.set(4, 6, 7); key.castShadow = true; key.shadow.mapSize.setScalar(1024);
    this.scene.add(key);
    const fill = new THREE.PointLight(0x1a2a50, 30, 22);
    fill.position.set(-5, 0, 6); this.scene.add(fill);
    const rim = new THREE.DirectionalLight(0xfff6e8, 0.6);
    rim.position.set(1, 9, -3); this.scene.add(rim);
    const under = new THREE.PointLight(0x4a1800, 50, 15);
    under.position.set(0, -5, 4); this.scene.add(under);
  }

  // ── GSAP scroll ───────────────────────────────────────────────────
  private initScroll(): void {
    this.fallTL = gsap.timeline({ paused: true });

    // Fall + settle
    this.fallTL.to(this.reelGroup.position, { y: -0.3, z: 0.3, ease: 'power2.in', duration: 1 }, 0);
    this.fallTL.to(this.reelGroup.rotation, { x: -(Math.PI / 2 - 0.1), y: 0, z: 0, ease: 'power1.in', duration: 1 }, 0);
    this.fallTL.to(this.reelGroup.scale, { y: 0.85, duration: 0.06, ease: 'none' }, 1);
    this.fallTL.to(this.reelGroup.scale, { y: 1, duration: 0.25, ease: 'elastic.out(1,0.5)' }, 1.06);
    this.fallTL.to(this.reelGroup.rotation, { x: -0.35, z: 0.45, ease: 'elastic.out(0.9, 0.6)', duration: 0.8 }, 1.1);
    this.fallTL.to(this.reelGroup.position, { y: -(R * 0.58 + 0.05), x: 2.8, ease: 'power3.out', duration: 0.8 }, 1.1);

    this.st = ScrollTrigger.create({
      trigger: this.sectionRef.nativeElement,
      start: 'top top', end: 'bottom bottom', scrub: 1.5,
      onUpdate: (self) => {
        const delta = self.progress - this.lastScrollP;
        this.scrollVel = Math.max(-6, Math.min(6, this.scrollVel * 0.75 + delta * 18));
        this.lastScrollP = self.progress;
        this.scrollP = self.progress;
        // Drive fall timeline with first 14% of scroll
        this.fallTL!.progress(Math.min(self.progress / FALL_END, 1));
        this.onScrollFrame(self.progress);
      },
    });
  }

  private onScrollFrame(p: number): void {
    // ── Camera transition (0 → POST_START) ──────────────────────────
    const camT = ss(0.08, POST_START, p);
    // Camera ends slightly left of center so reel on right is balanced with post text on left
    this.camPos.set(L(0, 0.0, camT), L(10, 1.5, camT), L(2.5, 9.5, camT));
    this.camLook.set(L(0, 0.8, camT), L(0, -(R * 0.58 * 0.5), camT), 0);
    this.camFOV = L(48, 40, camT);

    // Spin speed during fall
    if (p < 0.08) this.spinSpeed = L(0, 5.0, ss(0, 0.08, p));
    else if (p < FALL_END) this.spinSpeed = L(5.0, 0, ss(0.08, FALL_END, p));
    else this.spinSpeed = 0;

    // Impact FX
    if (p > 0.06 && !this.impactActive) { this.impactActive = true; this.impactTime = 0; this.groundFx.visible = true; }

    // ── Post phase: show sequential posts ───────────────────────────
    const showPosts = p >= POST_START && p < POST_END;
    if (showPosts !== this.postVisible) {
      this.postVisible = showPosts;
      const stage = this.stageRef?.nativeElement;
      if (stage) stage.classList.toggle('ft-post-stage--visible', showPosts);
      const counter = this.counterRef?.nativeElement;
      if (counter) counter.classList.toggle('ft-post-counter--visible', showPosts);
    }

    if (showPosts) {
      const norm = (p - POST_START) / (POST_END - POST_START); // 0→1 across all posts
      const rawIdx = norm * FILM_POSTS.length;
      const idx = Math.min(Math.floor(rawIdx), FILM_POSTS.length - 1);
      const within = rawIdx - Math.floor(rawIdx);  // 0→1 within this post

      // Update active post if changed
      if (idx !== this.activePost) {
        this.activePost = idx;
        this.showPost(idx);
      }

      // Update counter
      const counter = this.counterRef?.nativeElement;
      if (counter) {
        const numEl = counter.querySelector<HTMLElement>('.ft-pc__num');
        const tagEl = counter.querySelector<HTMLElement>('.ft-pc__tag');
        const barEl = counter.querySelector<HTMLElement>('.ft-pc__bar-fill');
        if (numEl) numEl.textContent = FILM_POSTS[idx].frame;
        if (tagEl) tagEl.textContent = FILM_POSTS[idx].industry;
        if (barEl) barEl.style.width = `${((idx + Math.min(within, 0.99)) / FILM_POSTS.length * 100).toFixed(1)}%`;
      }
    }

    // ── Flash (90%–100%) ─────────────────────────────────────────────
    this.flashMat.opacity = ss(0.92, 1.0, p);
  }

  // Wheel input → set TARGET velocity (not instant velocity)
  // Real wheels have inertia: input builds up gradually, then coasts to a stop
  private onWheel(e: WheelEvent): void {
    if (!this.postVisible) return;
    const dir   = e.deltaY > 0 ? 1 : -1;           // +1 = down = CW, -1 = up = CCW
    // Target velocity proportional to scroll speed, clamped
    const mag   = Math.min(Math.abs(e.deltaY), 300) * 0.00022;
    this.wheelTarget = Math.max(-0.08, Math.min(0.08, this.wheelTarget + dir * mag));
  }

  // Show post at index — CSS crossfade handles the visual transition
  private showPost(idx: number): void {
    const stage = this.stageRef?.nativeElement;
    if (!stage) return;
    stage.querySelectorAll<HTMLElement>('.ft-post-card').forEach((card, i) => {
      card.classList.toggle('ft-post-card--active', i === idx);
      card.style.transform = '';  // Clear any old inline transforms
    });
  }

  // ── RAF loop ──────────────────────────────────────────────────────
  private startLoop(): void {
    const loop = () => {
      this.rafId = requestAnimationFrame(loop);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const t  = this.clock.elapsedTime;

      // Fall spin — tumbles on Y + rotates on local Z during fall
      if (this.spinSpeed > 0.005) {
        this.reelGroup.rotation.y += dt * this.spinSpeed;
        this.reelGroup.rotateZ(dt * this.spinSpeed * 0.12);
      }

      // ── Realistic CW / CCW wheel physics ─────────────────────────
      // 1. Accelerate current velocity toward target (inertia / spin-up)
      this.wheelVelocity += (this.wheelTarget - this.wheelVelocity) * 0.12;
      // 2. Friction — velocity bleeds off naturally (like a spinning wheel slowing)
      this.wheelVelocity *= 0.955;
      // 3. Target also decays — releasing scroll = input fades away
      this.wheelTarget   *= 0.82;

      if (this.postVisible && Math.abs(this.wheelVelocity) > 0.0002) {
        // rotateZ spins on the reel's OWN axle (local Z) — looks natural
        this.reelGroup.rotateZ(this.wheelVelocity);
        // Subtle bob & tilt breathe — adds life without fighting the spin
        this.reelGroup.position.y += Math.sin(t * 0.9) * 0.0008;
      }

      if (this.hubGlowMat) {
        this.hubGlowMat.emissiveIntensity = 0.35 + Math.sin(t * 1.5) * 0.12;
      }

      // Velocity decay
      this.scrollVel *= 0.92;

      // Ground impact FX
      if (this.impactActive && this.groundFx?.visible) {
        this.impactTime += dt;
        const it = Math.min(this.impactTime / 1.5, 1);
        this.shockRing.scale.setScalar(1 + it * 10);
        this.shockRingMat.opacity = Math.max(0, (1 - it) * 0.8);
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

      // Direct render (no EffectComposer) preserves alpha correctly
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
