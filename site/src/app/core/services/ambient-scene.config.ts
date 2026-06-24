import * as THREE from 'three';
import { SceneConfig, SceneState } from './three-scene.service';

export function createAmbientSceneConfig(id: string, density = 0.4): SceneConfig {
  return {
    id,
    init(_, width, height) {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
      camera.position.z = 5;

      const count = Math.floor(500 * density);
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3]     = (Math.random() - 0.5) * 16;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 12;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 6 - 2;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        size: 0.025,
        color: new THREE.Color('#7a6a52'),
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const pts = new THREE.Points(geo, mat);
      scene.add(pts);
      return { scene, camera, pts } as SceneState;
    },

    update(state, time) {
      const s = state as SceneState & { pts: THREE.Points };
      s.pts.rotation.y = time * 0.02;
      s.pts.rotation.x = time * 0.01;
    },

    onResize(state, width, height) {
      const cam = state.camera as THREE.PerspectiveCamera;
      cam.aspect = width / height;
      cam.updateProjectionMatrix();
    },

    dispose(state) {
      const s = state as SceneState & { pts: THREE.Points };
      s.pts.geometry.dispose();
      (s.pts.material as THREE.Material).dispose();
    }
  };
}
