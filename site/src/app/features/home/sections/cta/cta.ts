import { Component, ChangeDetectionStrategy } from '@angular/core';
import { BtnComponent } from '../../../../shared/components/btn/btn';

@Component({
  selector: 'app-cta',
  imports: [BtnComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cta.html',
  styleUrl: './cta.scss'
})
export class CtaComponent {
  // TODO: Replace with real WhatsApp number before launch
  readonly whatsappUrl = 'https://wa.me/1234567890?text=Hi%2C%20I%27d%20like%20to%20start%20a%20project%20with%20FOURWARD.';
}
