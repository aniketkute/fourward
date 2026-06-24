import { Component, ChangeDetectionStrategy, OnInit, OnDestroy, inject } from '@angular/core';
import { SectionLabelComponent } from '../../shared/components/section-label/section-label';
import { BtnComponent } from '../../shared/components/btn/btn';
import { ThreeSceneService } from '../../core/services/three-scene.service';
import { createAmbientSceneConfig } from '../../core/services/ambient-scene.config';

@Component({
  selector: 'app-about',
  imports: [SectionLabelComponent, BtnComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './about.html',
  styleUrl: './about.scss'
})
export class AboutComponent implements OnInit, OnDestroy {
  private three = inject(ThreeSceneService);
  readonly supports3d = this.three.supports3d;

  ngOnInit(): void {
    if (this.supports3d) {
      this.three.register(createAmbientSceneConfig('about', 0.5));
      this.three.setActive('about');
    }
  }

  ngOnDestroy(): void {
    this.three.unregister('about');
  }
}
