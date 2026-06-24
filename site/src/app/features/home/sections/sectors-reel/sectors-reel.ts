import {
  Component, ChangeDetectionStrategy, AfterViewInit, OnDestroy,
  ElementRef, QueryList, ViewChildren, NgZone, inject, signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export interface SectorDef {
  id: string; num: string; headline: string[];
  label: string; tagline: string;
  services: string[]; accentHex: string;
}

export const SECTORS: SectorDef[] = [
  { id: 'gym',        num: '01', headline: ['TRAIN', 'BRANDS', 'HARDER.'],        label: 'Gym & Fitness',      tagline: 'High-voltage energy that converts.',          services: ['Brand Films','Campaign Production','Social Content','Identity Systems'], accentHex: '#e85d04' },
  { id: 'fashion',    num: '02', headline: ['WEAR YOUR', 'STORY.'],               label: 'Fashion & Apparel',  tagline: 'Aesthetic that earns its price tag.',          services: ['Editorial Photography','Lookbook Production','Campaign Direction','Brand Identity'], accentHex: '#c4956a' },
  { id: 'interior',   num: '03', headline: ['SPACE,', 'DEFINED.'],                label: 'Interior Design',    tagline: 'Your best rooms, seen at their best.',         services: ['Architectural Photography','Space Films','Portfolio Production','Walkthrough Video'], accentHex: '#7a9e9f' },
  { id: 'realestate', num: '04', headline: ['SELL THE', 'VISION.'],               label: 'Luxury Real Estate', tagline: 'Prestige visualised before possession.',       services: ['Property Films','Aerial Cinematography','Developer Branding','Virtual Tours'], accentHex: '#c9a84c' },
  { id: 'hospitality',num: '05', headline: ['THE ART OF', 'ARRIVAL.'],            label: 'Hospitality',        tagline: 'The welcome starts on screen.',                services: ['Restaurant Films','Hotel Production','Menu Photography','Brand Identity'], accentHex: '#c46b3a' },
  { id: 'jewellery',  num: '06', headline: ['EVERY', 'FACET.', 'PERFECT.'],      label: 'Jewellery & Luxury', tagline: 'Zero compromise on the precious.',             services: ['Macro Photography','Campaign Direction','Lookbook Production','Product Films'], accentHex: '#e2c98a' },
];

@Component({
  selector: 'app-sectors-reel',
  imports: [RouterLink],
  templateUrl: './sectors-reel.html',
  styleUrl:    './sectors-reel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectorsReelComponent implements AfterViewInit, OnDestroy {
  @ViewChildren('panel') panelRefs!: QueryList<ElementRef<HTMLElement>>;

  private zone = inject(NgZone);
  readonly sectors = SECTORS;
  activeSector = signal(0);
  private triggers: ScrollTrigger[] = [];

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      requestAnimationFrame(() => this.initAnimations());
    });
  }

  ngOnDestroy(): void {
    this.triggers.forEach(t => t.kill());
  }

  private initAnimations(): void {
    this.panelRefs.forEach((ref, i) => {
      const el       = ref.nativeElement;
      const content  = el.querySelector('.sp-content');
      const visual   = el.querySelector('.sp-visual');
      const num      = el.querySelector('.sp-num');
      const headline = el.querySelectorAll('.sp-headline__line');
      const tagline  = el.querySelector('.sp-tagline');
      const services = el.querySelector('.sp-services');
      const cta      = el.querySelector('.sp-cta');

      // Entrance: content side fades + rises
      gsap.fromTo([num, headline, tagline, services, cta],
        { y: 36, opacity: 0 },
        {
          y: 0, opacity: 1, stagger: 0.07, duration: 0.85,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 72%',
            toggleActions: 'play none none reverse',
            onEnter: () => this.zone.run(() => this.activeSector.set(i)),
          },
        }
      );

      // Visual: scale + fade in
      gsap.fromTo(visual,
        { scale: 1.06, opacity: 0 },
        {
          scale: 1, opacity: 1, duration: 1.1,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 80%', toggleActions: 'play none none reverse' },
        }
      );

      this.triggers.push(
        ScrollTrigger.create({ trigger: el, start: 'top 72%', toggleActions: 'play none none reverse' })
      );
    });

    ScrollTrigger.refresh();
  }
}
