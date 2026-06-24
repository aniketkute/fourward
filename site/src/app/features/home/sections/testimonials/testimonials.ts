import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { SectionLabelComponent } from '../../../../shared/components/section-label/section-label';

export interface Testimonial {
  quote: string;
  author: string;
  role: string;
  company: string;
}

@Component({
  selector: 'app-testimonials',
  imports: [SectionLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './testimonials.html',
  styleUrl: './testimonials.scss'
})
export class TestimonialsComponent {
  testimonials = input<Testimonial[]>([]);
}
