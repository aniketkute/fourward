import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { SectionLabelComponent } from '../../shared/components/section-label/section-label';
import { BtnComponent } from '../../shared/components/btn/btn';

@Component({
  selector: 'app-contact',
  imports: [SectionLabelComponent, BtnComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contact.html',
  styleUrl: './contact.scss'
})
export class ContactComponent {
  // TODO: Replace with real WhatsApp number before launch
  readonly whatsappUrl = 'https://wa.me/1234567890?text=Hi%2C%20I%27d%20like%20to%20start%20a%20project%20with%20FOURWARD.';

  name = signal('');
  email = signal('');
  message = signal('');
  submitted = signal(false);

  onSubmit(e: Event): void {
    e.preventDefault();
    // TODO: Wire up real form submission (Formspree, Netlify Forms, or backend API)
    this.submitted.set(true);
  }
}
