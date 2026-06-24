import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavComponent } from './shared/components/nav/nav';
import { FooterComponent } from './shared/components/footer/footer';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NavComponent, FooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grain-overlay" aria-hidden="true"></div>
    <app-nav />
    <main>
      <router-outlet />
    </main>
    <app-footer />
  `,
  styles: [`
    main { position: relative; z-index: 1; }
  `]
})
export class App {}
