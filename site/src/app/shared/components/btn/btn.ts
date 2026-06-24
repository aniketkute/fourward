import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';

@Component({
  selector: 'app-btn',
  imports: [RouterLink, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #label><ng-content /></ng-template>

    @if (href()) {
      <a [href]="href()" [target]="external() ? '_blank' : '_self'" rel="noopener"
         [class]="cls()">
        <ng-container *ngTemplateOutlet="label" />
      </a>
    } @else if (routerPath()) {
      <a [routerLink]="routerPath()" [class]="cls()">
        <ng-container *ngTemplateOutlet="label" />
      </a>
    } @else {
      <button [class]="cls()" [type]="type()">
        <ng-container *ngTemplateOutlet="label" />
      </button>
    }
  `,
  styleUrl: './btn.scss'
})
export class BtnComponent {
  variant = input<'primary' | 'ghost'>('primary');
  href = input('');
  routerPath = input('');
  external = input(false);
  type = input<'button' | 'submit'>('button');

  cls = computed(() => `btn btn--${this.variant()}`);
}
