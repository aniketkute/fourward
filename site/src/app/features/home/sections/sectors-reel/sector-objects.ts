import * as THREE from 'three';

export interface SectorDef {
  id: string;
  label: string;
  sub: string;
  accentHex: number;
  buildScene: () => THREE.Group;
}

// ─── shared materials ────────────────────────────────────────────
const dark  = (c = 0x1a1510) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.85, roughness: 0.15 });
const matte = (c: number)    => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0.05 });
const glow  = (c: number)    => new THREE.MeshStandardMaterial({ color: c, emissive: new THREE.Color(c), emissiveIntensity: 0.6, roughness: 0.4 });

// ─── 01  GYM & FITNESS ──────────────────────────────────────────
function buildGym(): THREE.Group {
  const g = new THREE.Group();
  const barMat = dark(0x222222);
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.95, roughness: 0.05 });

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 12), barMat);
  bar.rotation.z = Math.PI / 2;
  g.add(bar);

  [-0.42, 0.42].forEach(x => {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.10, 24), plateMat);
    plate.rotation.z = Math.PI / 2;
    plate.position.x = x;
    g.add(plate);

    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.11, 12), glow(0xe85d04));
    inner.rotation.z = Math.PI / 2;
    inner.position.x = x;
    g.add(inner);
  });
  return g;
}

// ─── 02  FASHION & APPAREL ──────────────────────────────────────
function buildFashion(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = matte(0xd4b896);
  const metalMat = dark(0x2a2520);

  // Mannequin torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.55, 20), bodyMat);
  torso.position.y = 0.1;

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.12, 12), bodyMat);
  neck.position.y = 0.42;

  // Shoulder bar
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), bodyMat);
  shoulder.rotation.z = Math.PI / 2;
  shoulder.position.y = 0.35;

  // Stand stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 8), metalMat);
  stem.position.y = -0.37;

  // Base disc
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 20), metalMat);
  base.position.y = -0.60;

  g.add(torso, neck, shoulder, stem, base);
  return g;
}

// ─── 03  INTERIOR DESIGN ────────────────────────────────────────
function buildInterior(): THREE.Group {
  const g = new THREE.Group();
  const wood  = matte(0x6b4f35);
  const fabric = matte(0xc8b99a);

  // Seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.44), wood);
  seat.position.y = 0.0;

  // Back rest
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.06), fabric);
  back.position.set(0, 0.29, -0.19);

  // Cushion
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.38), fabric);
  cushion.position.y = 0.06;

  // 4 legs
  [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.17], [0.19, 0.17]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.38, 8), wood);
    leg.position.set(x, -0.19, z);
    g.add(leg);
  });
  g.add(seat, back, cushion);
  return g;
}

// ─── 04  LUXURY REAL ESTATE ─────────────────────────────────────
function buildRealEstate(): THREE.Group {
  const g = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({ color: 0xd8ccbd, roughness: 0.55, metalness: 0.1 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xaaccdd, roughness: 0.0, metalness: 0.4, transparent: true, opacity: 0.55 });
  const winGlow  = glow(0xb8763e);

  // Tower body
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.80, 0.22), concrete);
  tower.position.y = 0.05;

  // Glass facade panels
  const facade = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.76, 0.01), glassMat);
  facade.position.set(0, 0.05, 0.115);

  // Lit windows (3 columns × 4 rows)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.01), winGlow);
      win.position.set(-0.08 + col * 0.08, 0.22 - row * 0.16, 0.12);
      g.add(win);
    }
  }

  // Rooftop detail
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.1), concrete);
  roof.position.set(0.1, 0.49, 0);
  g.add(tower, facade, roof);
  return g;
}

// ─── 05  HOSPITALITY ────────────────────────────────────────────
function buildHospitality(): THREE.Group {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xddeeff,
    transmission: 0.88,
    roughness: 0.05,
    metalness: 0.0,
    ior: 1.5,
    thickness: 0.5,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
  });
  const liquidMat = new THREE.MeshStandardMaterial({ color: 0xb8532e, roughness: 0.6, metalness: 0, transparent: true, opacity: 0.7 });

  // Bowl (half-sphere via sphere with clipping)
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
  bowl.rotation.x = Math.PI;
  bowl.position.y = 0.24;

  // Rim ring
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.015, 8, 32), glassMat);
  rim.position.y = 0.24;

  // Liquid inside
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.0, 0.14, 20), liquidMat);
  liquid.position.y = 0.13;

  // Stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 10), glassMat);
  stem.position.y = -0.12;

  // Foot
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.022, 24), glassMat);
  foot.position.y = -0.31;

  g.add(bowl, rim, liquid, stem, foot);
  return g;
}

// ─── 06  JEWELLERY & LUXURY ─────────────────────────────────────
function buildJewellery(): THREE.Group {
  const g = new THREE.Group();
  const gemMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8d5a0,
    transmission: 0.75,
    roughness: 0.0,
    metalness: 0.0,
    ior: 2.42,
    reflectivity: 1.0,
    thickness: 1.0,
    transparent: true,
    opacity: 0.92,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9941a, metalness: 1.0, roughness: 0.15 });

  // Main diamond (octahedron, elongated)
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), gemMat);
  gem.scale.y = 1.55;
  gem.position.y = 0.05;

  // Gold band (ring)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 12, 48), goldMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.22;

  // Prong settings (4 small)
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), goldMat);
    prong.position.set(Math.cos(angle) * 0.12, -0.10, Math.sin(angle) * 0.12);
    prong.rotation.z = Math.cos(angle) * 0.25;
    prong.rotation.x = Math.sin(angle) * 0.25;
    g.add(prong);
  }

  // Sparkle points (small octahedra)
  [[0.35, 0.3, 0], [-0.38, 0.15, 0], [0.1, 0.5, 0]].forEach(([x, y, z]) => {
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), gemMat);
    spark.position.set(x, y, z);
    g.add(spark);
  });

  g.add(gem, ring);
  return g;
}

// ─── EXPORTED SECTOR DEFINITIONS ────────────────────────────────
export const SECTORS: SectorDef[] = [
  { id: 'gym',        label: 'Gym & Fitness',       sub: 'Power, performance & brand energy',   accentHex: 0xe85d04, buildScene: buildGym        },
  { id: 'fashion',    label: 'Fashion & Apparel',    sub: 'Aesthetic that stops the scroll',      accentHex: 0xd4a06a, buildScene: buildFashion    },
  { id: 'interior',   label: 'Interior Design',      sub: 'Space that speaks before you do',      accentHex: 0x7a9e9f, buildScene: buildInterior   },
  { id: 'realestate', label: 'Luxury Real Estate',   sub: 'Prestige, visualised with precision',  accentHex: 0xc9a84c, buildScene: buildRealEstate },
  { id: 'hospitality',label: 'Hospitality',          sub: 'The art of welcome, filmed',           accentHex: 0x9b6b8a, buildScene: buildHospitality},
  { id: 'jewellery',  label: 'Jewellery & Luxury',   sub: 'Every facet, every angle — perfect',   accentHex: 0xe2c98a, buildScene: buildJewellery  },
];
