import {
  Component, ChangeDetectionStrategy, OnInit, OnDestroy, ElementRef, inject
} from '@angular/core';
import { ThreeSceneService } from '../../../../core/services/three-scene.service';
import { createHeroSceneConfig } from '../../../../core/services/hero-scene.config';
import { BtnComponent } from '../../../../shared/components/btn/btn';

@Component({
  selector: 'app-hero',
  imports: [BtnComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero.html',
  styleUrl: './hero.scss'
})
export class HeroComponent implements OnInit, OnDestroy {
  private three = inject(ThreeSceneService);
  private el = inject(ElementRef);
  private observer!: IntersectionObserver;
  readonly supports3d = this.three.supports3d;

  // TODO: Replace with real WhatsApp number before launch
  readonly whatsappUrl = 'https://wa.me/1234567890?text=Hi%2C%20I%27d%20like%20to%20start%20a%20project%20with%20FOURWARD.';

  ngOnInit(): void {
    if (this.supports3d) {
      this.three.register(createHeroSceneConfig());
      this.observer = new IntersectionObserver(
        ([entry]) => this.three.setActive(entry.isIntersecting ? 'hero' : null),
        { threshold: 0.1 }
      );
      this.observer.observe(this.el.nativeElement);
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.three.unregister('hero');
  }
}
