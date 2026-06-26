import { Component, ChangeDetectionStrategy } from '@angular/core';
import { HeroComponent } from './sections/hero/hero';
import { FilmTransitionComponent } from './sections/film-transition/film-transition';

@Component({
  selector: 'app-home',
  imports: [HeroComponent, FilmTransitionComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-hero />
    <app-film-transition />
  `
})
export class HomeComponent {}
