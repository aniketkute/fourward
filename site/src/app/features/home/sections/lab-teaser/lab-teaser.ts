import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SectionLabelComponent } from '../../../../shared/components/section-label/section-label';
import { WORK_ITEMS, WorkItem } from '../../../../core/models/work-item';

@Component({
  selector: 'app-lab-teaser',
  imports: [RouterLink, SectionLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lab-teaser.html',
  styleUrl: './lab-teaser.scss'
})
export class LabTeaserComponent {
  featured: WorkItem[] = WORK_ITEMS.filter(w => w.featured).slice(0, 3);

  onCardMove(e: MouseEvent, card: HTMLElement): void {
    const r = card.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    card.style.transform = `perspective(800px) rotateY(${x * 8}deg) rotateX(${-y * 5}deg) translateZ(12px)`;
  }

  onCardLeave(card: HTMLElement): void {
    card.style.transform = '';
  }
}
