import { Component, inject, input } from '@angular/core';
import { BrandConfigService } from '../../core/services/brand-config.service';

@Component({
  selector: 'app-brand-logo',
  standalone: true,
  template: `
    <span class="group inline-flex items-center gap-2.5 select-none">
      <img
        src="/brand-icon.png"
        [alt]="brand.brandName + ' icon'"
        width="32"
        height="32"
        class="h-8 w-8 shrink-0 object-contain transition-transform duration-200 group-hover:scale-105"
      />
      @if (showWordmark()) {
        <span class="text-[15.5px] font-semibold tracking-tight text-[var(--fs-text)]">
          {{ brand.brandName }}
        </span>
      }
    </span>
  `,
})
export class BrandLogoComponent {
  readonly brand = inject(BrandConfigService);
  readonly showWordmark = input<boolean>(true);
}
