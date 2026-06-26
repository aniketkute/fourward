import { Injectable, OnDestroy, NgZone, inject } from '@angular/core';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

@Injectable({ providedIn: 'root' })
export class SmoothScrollService implements OnDestroy {
  private zone = inject(NgZone);
  private lenis!: Lenis;

  init(): void {
    this.zone.runOutsideAngular(() => {
      this.lenis = new Lenis({
        duration: 1.1,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });

      // Sync Lenis with GSAP ticker so ScrollTrigger works correctly
      this.lenis.on('scroll', () => ScrollTrigger.update());

      gsap.ticker.add((time) => {
        this.lenis.raf(time * 1000);
      });

      gsap.ticker.lagSmoothing(0);
    });
  }

  scrollTo(target: string | number | HTMLElement, options?: object): void {
    this.lenis?.scrollTo(target as any, options);
  }

  ngOnDestroy(): void {
    this.lenis?.destroy();
  }
}
