import { Component, ChangeDetectionStrategy, signal, HostListener } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-nav',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './nav.html',
  styleUrl: './nav.scss'
})
export class NavComponent {
  scrolled = signal(false);
  menuOpen = signal(false);

  // TODO: Replace with real WhatsApp number before launch
  readonly whatsappUrl = 'https://wa.me/1234567890?text=Hi%2C%20I%27d%20like%20to%20start%20a%20project%20with%20FOURWARD.';

  @HostListener('window:scroll')
  onScroll() {
    this.scrolled.set(window.scrollY > 60);
  }

  toggleMenu() { this.menuOpen.update(v => !v); }
  closeMenu() { this.menuOpen.set(false); }
}
