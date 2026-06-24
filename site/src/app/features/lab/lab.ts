import { Component, ChangeDetectionStrategy } from '@angular/core';
import { SectionLabelComponent } from '../../shared/components/section-label/section-label';
import { WORK_ITEMS, WorkItem } from '../../core/models/work-item';

@Component({
  selector: 'app-lab',
  imports: [SectionLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lab.html',
  styleUrl: './lab.scss'
})
export class LabComponent {
  items: WorkItem[] = WORK_ITEMS;
  activeFilter = 'all';

  get filtered(): WorkItem[] {
    if (this.activeFilter === 'all') return this.items;
    return this.items.filter(w => w.type === this.activeFilter);
  }

  setFilter(f: string): void { this.activeFilter = f; }

  onCardMove(e: MouseEvent, card: HTMLElement): void {
    const r = card.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    const depth = Number(card.dataset['depth'] ?? 0);
    card.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 6}deg) translateZ(${10 + depth * 8}px)`;
  }

  onCardLeave(card: HTMLElement): void { card.style.transform = ''; }
}
