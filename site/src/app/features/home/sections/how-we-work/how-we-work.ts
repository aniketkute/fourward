import { Component, ChangeDetectionStrategy } from '@angular/core';
import { SectionLabelComponent } from '../../../../shared/components/section-label/section-label';

@Component({
  selector: 'app-how-we-work',
  imports: [SectionLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './how-we-work.html',
  styleUrl: './how-we-work.scss'
})
export class HowWeWorkComponent {
  steps = [
    { num: '01', title: 'Discovery', desc: 'We begin with a focused intake — your brand, your audience, and the outcome you need. No templates, no assumptions.' },
    { num: '02', title: 'Creative Direction', desc: 'A bespoke creative brief and moodboard ground every project before a single camera rolls or pixel moves.' },
    { num: '03', title: 'Production', desc: 'Cinematic execution with full in-house control over direction, lighting, post, and delivery.' },
    { num: '04', title: 'Refinement', desc: 'Two structured revision rounds. We listen carefully, refine precisely, and deliver work you\'re proud to own.' },
  ];
}
