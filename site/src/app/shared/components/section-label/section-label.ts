import { Component, ChangeDetectionStrategy, input } from '@angular/core';

@Component({
  selector: 'app-section-label',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="section-label">{{ number() }} — {{ text() }}</span>`,
  styles: [`
    .section-label {
      font-family: var(--font-mono);
      font-size: var(--fs-label);
      font-weight: 500;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: var(--color-accent);
      display: block;
      margin-bottom: 1.5rem;
    }
  `]
})
export class SectionLabelComponent {
  number = input('01');
  text = input('Section');
}
