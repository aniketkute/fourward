import { Component, ChangeDetectionStrategy } from '@angular/core';
import { HeroComponent } from './sections/hero/hero';
import { FilmTransitionComponent } from './sections/film-transition/film-transition';
import { BrandStatementComponent } from './sections/brand-statement/brand-statement';
import { ServicesOverviewComponent } from './sections/services-overview/services-overview';
import { HowWeWorkComponent } from './sections/how-we-work/how-we-work';
import { WhyFourwardComponent } from './sections/why-fourward/why-fourward';
import { LabTeaserComponent } from './sections/lab-teaser/lab-teaser';
import { TeamComponent } from './sections/team/team';
import { TestimonialsComponent } from './sections/testimonials/testimonials';
import { CtaComponent } from './sections/cta/cta';

@Component({
  selector: 'app-home',
  imports: [
    HeroComponent,
    FilmTransitionComponent,
    CtaComponent,          // ← CTA immediately after reel
    BrandStatementComponent,
    ServicesOverviewComponent,
    HowWeWorkComponent,
    WhyFourwardComponent,
    LabTeaserComponent,
    TeamComponent,
    TestimonialsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-hero />
    <app-film-transition />
    <app-cta />
    <app-brand-statement />
    <app-services-overview />
    <app-how-we-work />
    <app-why-fourward />
    <app-lab-teaser />
    <app-team />
    <app-testimonials [testimonials]="[]" />
  `
})
export class HomeComponent {}
