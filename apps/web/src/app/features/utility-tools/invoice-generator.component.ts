import { Component, afterNextRender, computed, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { amountInWordsInr, calculateInvoice, type InvoiceTotals } from '@filesetu/processing-core';
import { UtilityShellComponent, parseNumber } from '../../shared/components/utility-shell.component';

interface Line { description: string; hsn: string; qty: string; rate: string; gst: string }
interface Draft {
  number: string; date: string; due: string;
  seller: string; sellerGstin: string; buyer: string; buyerGstin: string;
  lines: Line[]; interState: boolean; discountType: 'none' | 'percent' | 'flat'; discount: string; round: boolean; notes: string;
}
const KEY = 'filezyro-invoice-draft-v1';
const newLine = (): Line => ({ description: '', hsn: '', qty: '1', rate: '', gst: '18' });
const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

@Component({
  selector: 'app-invoice-generator',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent],
  template: `
    <app-utility-shell slug="invoice-generator" note="Your invoice details stay in this browser. A draft is saved locally on this device only; use “Clear” to remove it.">
      <div class="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <div class="fs-panel space-y-4 p-4 print:hidden">
          <div class="grid gap-3 sm:grid-cols-3">
            <div><label class="fs-label" for="iv-no">Invoice no.</label><input id="iv-no" class="fs-input" type="text" [ngModel]="d().number" (ngModelChange)="set('number', $event)" /></div>
            <div><label class="fs-label" for="iv-date">Date</label><input id="iv-date" class="fs-input" type="date" [ngModel]="d().date" (ngModelChange)="set('date', $event)" /></div>
            <div><label class="fs-label" for="iv-due">Due date</label><input id="iv-due" class="fs-input" type="date" [ngModel]="d().due" (ngModelChange)="set('due', $event)" /></div>
          </div>
          <div class="grid gap-3 sm:grid-cols-2">
            <div><label class="fs-label" for="iv-seller">From (your business, address)</label><textarea id="iv-seller" class="fs-input !h-20" [ngModel]="d().seller" (ngModelChange)="set('seller', $event)"></textarea>
              <input class="fs-input mt-2" type="text" placeholder="Your GSTIN (optional)" aria-label="Your GSTIN" [ngModel]="d().sellerGstin" (ngModelChange)="set('sellerGstin', $event.toUpperCase())" /></div>
            <div><label class="fs-label" for="iv-buyer">Bill to (customer, address)</label><textarea id="iv-buyer" class="fs-input !h-20" [ngModel]="d().buyer" (ngModelChange)="set('buyer', $event)"></textarea>
              <input class="fs-input mt-2" type="text" placeholder="Customer GSTIN (optional)" aria-label="Customer GSTIN" [ngModel]="d().buyerGstin" (ngModelChange)="set('buyerGstin', $event.toUpperCase())" /></div>
          </div>
          @if (gstinWarning()) { <p class="text-[12px] text-amber-700" role="status">{{ gstinWarning() }}</p> }

          <fieldset class="space-y-2">
            <legend class="text-[13px] font-semibold">Items</legend>
            @for (l of d().lines; track $index; let i = $index) {
              <div class="grid grid-cols-6 gap-2 rounded-[10px] border border-[var(--fs-border)] p-2">
                <input class="fs-input col-span-6 sm:col-span-3" type="text" placeholder="Description" aria-label="Description" [ngModel]="l.description" (ngModelChange)="setLine(i, 'description', $event)" />
                <input class="fs-input col-span-3 sm:col-span-3" type="text" placeholder="HSN/SAC" aria-label="HSN or SAC" [ngModel]="l.hsn" (ngModelChange)="setLine(i, 'hsn', $event)" />
                <input class="fs-input col-span-2" type="text" inputmode="decimal" placeholder="Qty" aria-label="Quantity" [ngModel]="l.qty" (ngModelChange)="setLine(i, 'qty', $event)" />
                <input class="fs-input col-span-2" type="text" inputmode="decimal" placeholder="Rate ₹" aria-label="Rate" [ngModel]="l.rate" (ngModelChange)="setLine(i, 'rate', $event)" />
                <input class="fs-input col-span-1" type="text" inputmode="decimal" placeholder="GST %" aria-label="GST percent" [ngModel]="l.gst" (ngModelChange)="setLine(i, 'gst', $event)" />
                <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm col-span-1" (click)="removeLine(i)" [disabled]="d().lines.length === 1" aria-label="Remove item">✕</button>
              </div>
            }
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" (click)="addLine()">+ Add item</button>
          </fieldset>

          <div class="grid gap-3 sm:grid-cols-3">
            <div><label class="fs-label" for="iv-dt">Discount</label>
              <select id="iv-dt" class="fs-select" [ngModel]="d().discountType" (ngModelChange)="set('discountType', $event)"><option value="none">None</option><option value="percent">Percent (%)</option><option value="flat">Flat (₹)</option></select></div>
            @if (d().discountType !== 'none') {
              <div><label class="fs-label" for="iv-dv">Discount value</label><input id="iv-dv" class="fs-input" type="text" inputmode="decimal" [ngModel]="d().discount" (ngModelChange)="set('discount', $event)" /></div>
            }
          </div>
          <div class="flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
            <label class="flex items-center gap-1.5"><input type="checkbox" [ngModel]="d().interState" (ngModelChange)="set('interState', $event)" /> Inter-state supply (IGST instead of CGST + SGST)</label>
            <label class="flex items-center gap-1.5"><input type="checkbox" [ngModel]="d().round" (ngModelChange)="set('round', $event)" /> Round off to the nearest rupee</label>
          </div>
          <div><label class="fs-label" for="iv-notes">Notes / payment details</label><textarea id="iv-notes" class="fs-input !h-16" [ngModel]="d().notes" (ngModelChange)="set('notes', $event)"></textarea></div>
          @if (error()) { <p class="text-[13px] text-[var(--fs-danger,#dc2626)]" role="alert">{{ error() }}</p> }
          <p class="text-[12px] text-[var(--fs-text-muted)]">This tool does arithmetic only. Check GST rates, place of supply and invoice rules with your accountant.</p>
          <div class="flex gap-2">
            <button type="button" class="fs-btn fs-btn-primary flex-1" [disabled]="!!error() || !totals()" (click)="print()">Download as PDF (Print → Save as PDF)</button>
            <button type="button" class="fs-btn fs-btn-ghost" (click)="clear()">Clear</button>
          </div>
        </div>

        <div>
          <p class="mb-2 text-[12px] text-[var(--fs-text-muted)] print:hidden">Live preview</p>
          <div class="fs-print-area rounded-[10px] border border-[var(--fs-border)] bg-white p-6 text-[12.5px] leading-relaxed text-gray-900 shadow-sm" data-testid="invoice-preview">
            <div class="flex justify-between gap-4">
              <div><h2 class="text-xl font-bold">{{ d().sellerGstin ? 'Tax Invoice' : 'Invoice' }}</h2><p class="text-gray-600">No. {{ d().number || '–' }}</p></div>
              <div class="text-right text-gray-600"><p>Date: {{ d().date || '–' }}</p>@if (d().due) { <p>Due: {{ d().due }}</p> }</div>
            </div>
            <div class="mt-4 grid grid-cols-2 gap-4">
              <div><p class="text-[11px] font-semibold uppercase text-gray-500">From</p><p class="whitespace-pre-line">{{ d().seller || 'Your business' }}</p>@if (d().sellerGstin) { <p>GSTIN: {{ d().sellerGstin }}</p> }</div>
              <div><p class="text-[11px] font-semibold uppercase text-gray-500">Bill to</p><p class="whitespace-pre-line">{{ d().buyer || 'Customer' }}</p>@if (d().buyerGstin) { <p>GSTIN: {{ d().buyerGstin }}</p> }</div>
            </div>
            @if (totals(); as t) {
              <div class="overflow-x-auto"><table class="mt-4 w-full min-w-[30rem] text-left">
                <thead><tr class="border-y border-gray-300 text-[11px] uppercase text-gray-600"><th class="py-1.5">Item</th><th>HSN</th><th class="text-right">Qty</th><th class="text-right">Rate</th><th class="text-right">GST</th><th class="text-right">Amount</th></tr></thead>
                <tbody>
                  @for (l of t.lines; track $index) {
                    <tr class="border-b border-gray-100"><td class="py-1.5">{{ l.description || '–' }}</td><td>{{ l.hsn }}</td><td class="text-right">{{ l.quantity }}</td><td class="text-right">{{ m(l.rate) }}</td><td class="text-right">{{ l.gstPercent }}%</td><td class="text-right">{{ m(l.amount) }}</td></tr>
                  }
                </tbody>
              </table></div>
              <dl class="mt-3 ml-auto w-full max-w-[16rem] space-y-1">
                <div class="flex justify-between"><dt>Subtotal</dt><dd>{{ m(t.subtotal) }}</dd></div>
                @if (t.discount > 0) { <div class="flex justify-between"><dt>Discount</dt><dd>− {{ m(t.discount) }}</dd></div><div class="flex justify-between"><dt>Taxable value</dt><dd>{{ m(t.taxable) }}</dd></div> }
                @if (d().interState) { <div class="flex justify-between"><dt>IGST</dt><dd>{{ m(t.igstTotal) }}</dd></div> }
                @else { <div class="flex justify-between"><dt>CGST</dt><dd>{{ m(t.cgstTotal) }}</dd></div><div class="flex justify-between"><dt>SGST</dt><dd>{{ m(t.sgstTotal) }}</dd></div> }
                @if (t.roundOff !== 0) { <div class="flex justify-between"><dt>Round off</dt><dd>{{ m(t.roundOff) }}</dd></div> }
                <div class="flex justify-between border-t border-gray-300 pt-1 text-[14px] font-bold" data-testid="invoice-total"><dt>Total</dt><dd>{{ m(t.grandTotal) }}</dd></div>
              </dl>
              <p class="mt-3 text-gray-700"><strong>Amount in words:</strong> {{ words() }}</p>
            } @else {
              <p class="mt-6 text-gray-500">Add an item with a rate to see the invoice.</p>
            }
            @if (d().notes.trim()) { <p class="mt-4 whitespace-pre-line border-t border-gray-200 pt-2 text-gray-600">{{ d().notes }}</p> }
          </div>
        </div>
      </div>
    </app-utility-shell>
  `,
})
export class InvoiceGeneratorComponent {
  readonly d = signal<Draft>({
    number: 'INV-001', date: '', due: '', seller: '', sellerGstin: '', buyer: '', buyerGstin: '',
    lines: [newLine()], interState: false, discountType: 'none', discount: '', round: true, notes: '',
  });

  constructor() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.d.update((cur) => ({ ...cur, ...(JSON.parse(raw) as Partial<Draft>) }));
    } catch { /* ignore corrupt draft */ }
    // The date is set after render so prerendered HTML never contains a build-time date.
    afterNextRender(() => {
      if (!this.d().date) this.set('date', new Date().toISOString().slice(0, 10));
    });
    effect(() => {
      const v = this.d();
      try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage unavailable */ }
    });
  }

  private readonly calc = computed<{ totals: InvoiceTotals } | { error: string } | { totals: null }>(() => {
    const d = this.d();
    const filled = d.lines.filter((l) => l.description.trim() || l.rate.trim());
    if (filled.length === 0) return { totals: null };
    const lines = [];
    for (const l of filled) {
      const q = parseNumber(l.qty);
      const r = parseNumber(l.rate);
      const g = l.gst.trim() === '' ? 0 : parseNumber(l.gst);
      if (q === null || r === null || g === null) return { error: 'Each item needs a valid quantity, rate and GST %.' };
      lines.push({ description: l.description, hsn: l.hsn, quantity: q, rate: r, gstPercent: g });
    }
    const dv = d.discountType === 'none' ? 0 : d.discount.trim() === '' ? 0 : parseNumber(d.discount);
    if (dv === null) return { error: 'Enter a valid discount.' };
    try {
      return { totals: calculateInvoice(lines, { interState: d.interState, discountType: d.discountType, discountValue: dv, roundToRupee: d.round }) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  });
  readonly error = computed(() => { const c = this.calc(); return 'error' in c ? c.error : ''; });
  readonly totals = computed(() => { const c = this.calc(); return 'totals' in c ? c.totals : null; });
  readonly words = computed(() => { const t = this.totals(); try { return t ? amountInWordsInr(t.grandTotal) : ''; } catch { return ''; } });
  readonly gstinWarning = computed(() => {
    const bad = [this.d().sellerGstin, this.d().buyerGstin].filter((g) => g && !GSTIN.test(g));
    return bad.length ? 'A GSTIN does not match the usual 15-character format. Please check it (the invoice can still be created).' : '';
  });

  m(n: number): string { return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  set<K extends keyof Draft>(k: K, v: Draft[K]): void { this.d.update((cur) => ({ ...cur, [k]: v })); }
  setLine(i: number, k: keyof Line, v: string): void { this.d.update((cur) => ({ ...cur, lines: cur.lines.map((l, x) => (x === i ? { ...l, [k]: v } : l)) })); }
  addLine(): void { this.d.update((cur) => ({ ...cur, lines: [...cur.lines, newLine()] })); }
  removeLine(i: number): void { this.d.update((cur) => ({ ...cur, lines: cur.lines.filter((_, x) => x !== i) })); }
  clear(): void {
    this.d.update((cur) => ({ ...cur, number: 'INV-001', due: '', seller: '', sellerGstin: '', buyer: '', buyerGstin: '', lines: [newLine()], discountType: 'none', discount: '', notes: '' }));
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  }
  print(): void { window.print(); }
}
