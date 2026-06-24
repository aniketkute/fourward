import { Component, ChangeDetectionStrategy } from '@angular/core';
import { SectionLabelComponent } from '../../../../shared/components/section-label/section-label';

@Component({
  selector: 'app-why-fourward',
  imports: [SectionLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './why-fourward.html',
  styleUrl: './why-fourward.scss'
})
export class WhyFourwardComponent {
  pillars = [
    { stat: '100%', label: 'In-house production', body: 'No outsourcing. Every frame, every edit, every decision stays inside our studio.' },
    { stat: '0', label: 'Generic templates', body: 'Every project starts from a blank page. Your brand is not like anyone else\'s — your work shouldn\'t be either.' },
    { stat: '∞', label: 'Creative ambition', body: 'We attract clients who want to be remembered. If you want safe, you\'re in the wrong place.' },
  ];
}
