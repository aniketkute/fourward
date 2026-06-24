import * as THREE from 'three';
import { SceneConfig, SceneState } from './three-scene.service';

const PARTICLE_COUNT = 1200;

export function createHeroSceneConfig(): SceneConfig {
  return {
    id: 'hero',
    init(renderer, width, height) {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
      camera.position.z = 5;

      const positions = new Float32Array(PARTICLE_COUNT * 3);
      const colors = new Float32Array(PARTICLE_COUNT * 3);
      const sizes = new Float32Array(PARTICLE_COUNT);

      const palette = [
        new THREE.Color('#b8763e'),
        new THREE.Color('#9a6030'),
        new THREE.Color('#7a4f24'),
        new THREE.Color('#d4a060'),
        new THREE.Color('#6b5a42'),
      ];

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        positions[i * 3]     = (Math.random() - 0.5) * 14;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 8 - 2;
        const c = palette[Math.floor(Math.random() * palette.length)];
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
        sizes[i] = Math.random() * 3 + 1;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

      const mat = new THREE.PointsMaterial({
        size: 0.04,
        vertexColors: true,
        transparent: true,
        opacity: 0.75,
        sizeAttenuation: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const particles = new THREE.Points(geo, mat);
      scene.add(particles);

      const state: SceneState & { particles: THREE.Points; targetX: number; targetY: number } = {
        scene, camera, particles, targetX: 0, targetY: 0
      };
      return state;
    },

    update(state, time) {
      const s = state as SceneState & { particles: THREE.Points; targetX: number; targetY: number };
      s.particles.rotation.y = time * 0.04;
      s.particles.rotation.x = time * 0.018;
      s.particles.position.x += (s.targetX * 0.4 - s.particles.position.x) * 0.06;
      s.particles.position.y += (s.targetY * 0.25 - s.particles.position.y) * 0.06;
    },

    onMouseMove(state, nx, ny) {
      const s = state as SceneState & { targetX: number; targetY: number };
      s.targetX = nx;
      s.targetY = ny;
    },

    onResize(state, width, height) {
      const cam = state.camera as THREE.PerspectiveCamera;
      cam.aspect = width / height;
      cam.updateProjectionMatrix();
    },

    dispose(state) {
      const s = state as SceneState & { particles: THREE.Points };
      s.particles.geometry.dispose();
      (s.particles.material as THREE.Material).dispose();
    }
  };
}
