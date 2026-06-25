import {
  Component, ChangeDetectionStrategy, AfterViewInit, OnDestroy,
  ElementRef, ViewChild, NgZone, inject
} from '@angular/core';
import { BtnComponent } from '../../../../shared/components/btn/btn';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import gsap from 'gsap';

gsap.registerPlugin(ScrollTrigger);

@Component({
  selector: 'app-cta',
  imports: [BtnComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cta.html',
  styleUrl: './cta.scss',
})
export class CtaComponent implements AfterViewInit, OnDestroy {
  @ViewChild('ctaSection') sectionRef!: ElementRef<HTMLElement>;

  private zone = inject(NgZone);
  private st?: ScrollTrigger;

  readonly whatsappUrl = 'https://wa.me/1234567890?text=Hi%2C%20I%27d%20like%20to%20start%20a%20project%20with%20FOURWARD.';

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.st = ScrollTrigger.create({
        trigger:  this.sectionRef.nativeElement,
        start:    'top 75%',
        once:     true,
        onEnter:  () => {
          this.sectionRef.nativeElement.classList.add('cta--revealed');
        },
      });
    });
  }

  ngOnDestroy(): void {
    this.st?.kill();
  }
}
