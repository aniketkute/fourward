import { Component, ChangeDetectionStrategy } from '@angular/core';
import { SectionLabelComponent } from '../../../../shared/components/section-label/section-label';

@Component({
  selector: 'app-team',
  imports: [SectionLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './team.html',
  styleUrl: './team.scss'
})
export class TeamComponent {
  // TODO: Replace with real team members before launch
  members = [
    { name: 'Founder Name', role: 'Creative Director', bio: 'Placeholder — replace with real founder bio before launch.' },
    { name: 'Founder Name', role: 'Executive Producer', bio: 'Placeholder — replace with real founder bio before launch.' },
  ];
}
