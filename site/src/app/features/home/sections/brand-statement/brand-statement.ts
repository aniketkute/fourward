import { Component, ChangeDetectionStrategy } from '@angular/core';
import { SectionLabelComponent } from '../../../../shared/components/section-label/section-label';

@Component({
  selector: 'app-brand-statement',
  imports: [SectionLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './brand-statement.html',
  styleUrl: './brand-statement.scss'
})
export class BrandStatementComponent {}
