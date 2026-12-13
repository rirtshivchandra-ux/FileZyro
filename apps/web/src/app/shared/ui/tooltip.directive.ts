import { Directive, ElementRef, HostListener, Renderer2, inject, input } from '@angular/core';

@Directive({
  selector: '[fsTooltip]',
  standalone: true,
})
export class FsTooltipDirective {
  readonly fsTooltip = input<string>('');
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);
  private tipEl: HTMLElement | null = null;

  @HostListener('mouseenter')
  @HostListener('focusin')
  show(): void {
    const text = this.fsTooltip().trim();
    if (!text || this.tipEl) return;

    const tip = this.renderer.createElement('span') as HTMLElement;
    this.renderer.setProperty(tip, 'textContent', text);
    this.renderer.setAttribute(tip, 'role', 'tooltip');
    this.renderer.setStyle(tip, 'position', 'fixed');
    this.renderer.setStyle(tip, 'z-index', '60');
    this.renderer.setStyle(tip, 'pointer-events', 'none');
    this.renderer.setStyle(tip, 'padding', '4px 8px');
    this.renderer.setStyle(tip, 'font-size', '11px');
    this.renderer.setStyle(tip, 'font-weight', '500');
    this.renderer.setStyle(tip, 'border-radius', '6px');
    this.renderer.setStyle(tip, 'background', 'var(--fs-text)');
    this.renderer.setStyle(tip, 'color', 'var(--fs-surface)');
    this.renderer.setStyle(tip, 'box-shadow', '0 4px 12px rgba(0,0,0,0.16)');
    this.renderer.setStyle(tip, 'white-space', 'nowrap');
    this.renderer.addClass(tip, 'animate-fs-pop');

    this.renderer.appendChild(document.body, tip);
    const rect = this.el.nativeElement.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - tipRect.width - 8, rect.left + rect.width / 2 - tipRect.width / 2));
    const top = Math.max(8, rect.top - tipRect.height - 6);
    this.renderer.setStyle(tip, 'left', `${left}px`);
    this.renderer.setStyle(tip, 'top', `${top}px`);
    this.tipEl = tip;
  }

  @HostListener('mouseleave')
  @HostListener('focusout')
  @HostListener('click')
  hide(): void {
    if (this.tipEl) {
      this.renderer.removeChild(document.body, this.tipEl);
      this.tipEl = null;
    }
  }
}
