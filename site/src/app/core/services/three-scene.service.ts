import { Injectable, OnDestroy } from '@angular/core';
import * as THREE from 'three';

export interface SceneState {
  scene: THREE.Scene;
  camera: THREE.Camera;
  [key: string]: unknown;
}

export interface SceneConfig {
  id: string;
  init: (renderer: THREE.WebGLRenderer, width: number, height: number) => SceneState;
  update?: (state: SceneState, time: number, delta: number) => void;
  onMouseMove?: (state: SceneState, nx: number, ny: number) => void;
  onResize?: (state: SceneState, width: number, height: number) => void;
  dispose?: (state: SceneState) => void;
}

const USE_3D = (() => {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (typeof navigator !== 'undefined' && navigator.hardwareConcurrency < 4) return false;
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2'));
  } catch {
    return false;
  }
})();

@Injectable({ providedIn: 'root' })
export class ThreeSceneService implements OnDestroy {
  readonly supports3d = USE_3D;

  private renderer: THREE.WebGLRenderer | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private configs = new Map<string, SceneConfig>();
  private states = new Map<string, SceneState>();
  private activeId: string | null = null;
  private rafId = 0;
  private lastTime = 0;
  private mouseNX = 0;
  private mouseNY = 0;
  private width = 0;
  private height = 0;

  private mouseBound = this.onMouseMove.bind(this);
  private resizeBound = this.onResize.bind(this);

  constructor() {
    if (USE_3D) this.initRenderer();
  }

  private initRenderer(): void {
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = `
      position:fixed;inset:0;width:100%;height:100%;
      pointer-events:none;z-index:0;
    `;
    document.body.prepend(this.canvas);

    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'low-power'
    });
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setClearColor(0x000000, 0);

    window.addEventListener('mousemove', this.mouseBound, { passive: true });
    window.addEventListener('resize', this.resizeBound, { passive: true });
  }

  register(config: SceneConfig): void {
    if (!USE_3D || !this.renderer) return;
    const state = config.init(this.renderer, this.width, this.height);
    this.configs.set(config.id, config);
    this.states.set(config.id, state);
  }

  unregister(id: string): void {
    const config = this.configs.get(id);
    const state = this.states.get(id);
    if (config?.dispose && state) config.dispose(state);
    this.configs.delete(id);
    this.states.delete(id);
    if (this.activeId === id) this.setActive(null);
  }

  setActive(id: string | null): void {
    this.activeId = id;
    if (id && !this.rafId) this.startLoop();
    else if (!id) this.stopLoop();
  }

  private startLoop(): void {
    const loop = (time: number) => {
      const delta = Math.min((time - this.lastTime) / 1000, 0.1);
      this.lastTime = time;
      this.tick(time / 1000, delta);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private stopLoop(): void {
    if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = 0; }
    this.renderer?.clear();
  }

  private tick(time: number, delta: number): void {
    if (!this.renderer || !this.activeId) return;
    const config = this.configs.get(this.activeId);
    const state = this.states.get(this.activeId);
    if (!config || !state) return;
    config.update?.(state, time, delta);
    this.renderer.render(state.scene, state.camera as THREE.Camera);
  }

  private onMouseMove(e: MouseEvent): void {
    this.mouseNX = (e.clientX / this.width) * 2 - 1;
    this.mouseNY = -((e.clientY / this.height) * 2 - 1);
    if (!this.activeId) return;
    const config = this.configs.get(this.activeId);
    const state = this.states.get(this.activeId);
    if (config?.onMouseMove && state) config.onMouseMove(state, this.mouseNX, this.mouseNY);
  }

  private onResize(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    if (!this.renderer) return;
    this.renderer.setSize(this.width, this.height, false);
    if (!this.activeId) return;
    const config = this.configs.get(this.activeId);
    const state = this.states.get(this.activeId);
    if (config?.onResize && state) config.onResize(state, this.width, this.height);
  }

  ngOnDestroy(): void {
    this.stopLoop();
    this.configs.forEach((cfg, id) => {
      const state = this.states.get(id);
      if (cfg.dispose && state) cfg.dispose(state);
    });
    this.configs.clear();
    this.states.clear();
    this.renderer?.dispose();
    this.canvas?.remove();
    window.removeEventListener('mousemove', this.mouseBound);
    window.removeEventListener('resize', this.resizeBound);
  }
}
