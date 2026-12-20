import { Component, computed, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UtilityShellComponent } from '../../shared/components/utility-shell.component';

interface Job { role: string; company: string; period: string; details: string }
interface Edu { degree: string; school: string; period: string }
interface Resume {
  name: string; title: string; email: string; phone: string; location: string; link: string;
  summary: string; skills: string; jobs: Job[]; edu: Edu[];
}

const KEY = 'filezyro-resume-draft-v1';
const blank = (): Resume => ({
  name: '', title: '', email: '', phone: '', location: '', link: '', summary: '', skills: '',
  jobs: [{ role: '', company: '', period: '', details: '' }], edu: [{ degree: '', school: '', period: '' }],
});

@Component({
  selector: 'app-resume-builder',
  standalone: true,
  imports: [FormsModule, UtilityShellComponent],
  template: `
    <app-utility-shell slug="resume-builder" note="Your details stay in this browser. A draft is saved locally on this device only; use “Clear draft” to remove it.">
      <div class="grid gap-4 lg:grid-cols-2">
        <div class="fs-panel space-y-4 p-4 print:hidden">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[13px] text-[var(--fs-text-muted)]">Template:</span>
            <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="template() === 'classic'" [class.fs-btn-secondary]="template() !== 'classic'" [attr.aria-pressed]="template() === 'classic'" (click)="template.set('classic')">Classic</button>
            <button type="button" class="fs-btn fs-btn-sm" [class.fs-btn-primary]="template() === 'modern'" [class.fs-btn-secondary]="template() !== 'modern'" [attr.aria-pressed]="template() === 'modern'" (click)="template.set('modern')">Modern</button>
            <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm ml-auto" (click)="clearDraft()">Clear draft</button>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            @for (f of basics; track f.key) {
              <div [class.sm:col-span-2]="f.wide"><label class="fs-label" [for]="'rs-' + f.key">{{ f.label }}</label>
                <input [id]="'rs-' + f.key" class="fs-input" type="text" autocomplete="off" [ngModel]="r()[f.key]" (ngModelChange)="setField(f.key, $event)" /></div>
            }
          </div>
          <div><label class="fs-label" for="rs-summary">Professional summary</label>
            <textarea id="rs-summary" class="fs-input !h-24" [ngModel]="r().summary" (ngModelChange)="setField('summary', $event)"></textarea></div>
          <div><label class="fs-label" for="rs-skills">Skills <span class="font-normal text-[var(--fs-text-subtle)]">separated by commas</span></label>
            <input id="rs-skills" class="fs-input" type="text" [ngModel]="r().skills" (ngModelChange)="setField('skills', $event)" /></div>

          <fieldset class="space-y-3">
            <legend class="text-[13px] font-semibold">Experience</legend>
            @for (j of r().jobs; track $index; let i = $index) {
              <div class="space-y-2 rounded-[10px] border border-[var(--fs-border)] p-3">
                <div class="grid gap-2 sm:grid-cols-3">
                  <input class="fs-input" type="text" placeholder="Role" aria-label="Role" [ngModel]="j.role" (ngModelChange)="setJob(i, 'role', $event)" />
                  <input class="fs-input" type="text" placeholder="Company" aria-label="Company" [ngModel]="j.company" (ngModelChange)="setJob(i, 'company', $event)" />
                  <input class="fs-input" type="text" placeholder="2022 – Present" aria-label="Period" [ngModel]="j.period" (ngModelChange)="setJob(i, 'period', $event)" />
                </div>
                <textarea class="fs-input !h-20" placeholder="One achievement per line" aria-label="Details" [ngModel]="j.details" (ngModelChange)="setJob(i, 'details', $event)"></textarea>
                <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" (click)="removeJob(i)">Remove</button>
              </div>
            }
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" (click)="addJob()">+ Add experience</button>
          </fieldset>

          <fieldset class="space-y-3">
            <legend class="text-[13px] font-semibold">Education</legend>
            @for (e of r().edu; track $index; let i = $index) {
              <div class="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
                <input class="fs-input" type="text" placeholder="Degree" aria-label="Degree" [ngModel]="e.degree" (ngModelChange)="setEdu(i, 'degree', $event)" />
                <input class="fs-input" type="text" placeholder="School" aria-label="School" [ngModel]="e.school" (ngModelChange)="setEdu(i, 'school', $event)" />
                <input class="fs-input" type="text" placeholder="2018 – 2022" aria-label="Period" [ngModel]="e.period" (ngModelChange)="setEdu(i, 'period', $event)" />
                <button type="button" class="fs-btn fs-btn-ghost fs-btn-sm" (click)="removeEdu(i)" aria-label="Remove education">✕</button>
              </div>
            }
            <button type="button" class="fs-btn fs-btn-secondary fs-btn-sm" (click)="addEdu()">+ Add education</button>
          </fieldset>

          <button type="button" class="fs-btn fs-btn-primary w-full" [disabled]="!hasContent()" (click)="print()">Download as PDF (Print → Save as PDF)</button>
          @if (!hasContent()) { <p class="text-[12px] text-[var(--fs-text-muted)]">Add your name to enable the download.</p> }
        </div>

        <div>
          <p class="mb-2 text-[12px] text-[var(--fs-text-muted)] print:hidden">Live preview (A4)</p>
          <div class="fs-print-area overflow-hidden rounded-[10px] border border-[var(--fs-border)] bg-white p-8 text-[13px] leading-relaxed text-gray-900 shadow-sm" data-testid="resume-preview"
            [class.border-t-8]="template() === 'modern'" [style.border-top-color]="template() === 'modern' ? '#2563eb' : null">
            <header [class.text-center]="template() === 'classic'">
              <h2 class="text-2xl font-bold" [class.text-blue-700]="template() === 'modern'">{{ r().name || 'Your Name' }}</h2>
              @if (r().title) { <p class="text-[14px] text-gray-700">{{ r().title }}</p> }
              <p class="mt-1 text-[12px] text-gray-600">{{ contactLine() }}</p>
            </header>
            @if (r().summary.trim()) {
              <section class="mt-4"><h3 class="rs-h" [class.text-blue-700]="template() === 'modern'">Summary</h3><p class="whitespace-pre-line">{{ r().summary }}</p></section>
            }
            @if (skillList().length) {
              <section class="mt-4"><h3 class="rs-h" [class.text-blue-700]="template() === 'modern'">Skills</h3>
                <p>{{ skillList().join(' · ') }}</p></section>
            }
            @if (filledJobs().length) {
              <section class="mt-4"><h3 class="rs-h" [class.text-blue-700]="template() === 'modern'">Experience</h3>
                @for (j of filledJobs(); track $index) {
                  <div class="mb-3">
                    <p class="flex justify-between gap-2 font-semibold"><span>{{ j.role }}{{ j.role && j.company ? ' – ' : '' }}{{ j.company }}</span><span class="font-normal text-gray-600">{{ j.period }}</span></p>
                    <ul class="ml-4 list-disc">@for (l of lines(j.details); track $index) { <li>{{ l }}</li> }</ul>
                  </div>
                }
              </section>
            }
            @if (filledEdu().length) {
              <section class="mt-4"><h3 class="rs-h" [class.text-blue-700]="template() === 'modern'">Education</h3>
                @for (e of filledEdu(); track $index) {
                  <p class="flex justify-between gap-2"><span><strong>{{ e.degree }}</strong>{{ e.degree && e.school ? ', ' : '' }}{{ e.school }}</span><span class="text-gray-600">{{ e.period }}</span></p>
                }
              </section>
            }
          </div>
        </div>
      </div>
    </app-utility-shell>
  `,
  styles: [`.rs-h{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;border-bottom:1px solid #d1d5db;margin-bottom:6px;padding-bottom:2px}`],
})
export class ResumeBuilderComponent {
  readonly basics: Array<{ key: 'name' | 'title' | 'email' | 'phone' | 'location' | 'link'; label: string; wide?: boolean }> = [
    { key: 'name', label: 'Full name', wide: true }, { key: 'title', label: 'Job title', wide: true },
    { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' },
    { key: 'location', label: 'Location' }, { key: 'link', label: 'LinkedIn / website' },
  ];
  readonly template = signal<'classic' | 'modern'>('classic');
  readonly r = signal<Resume>(blank());

  constructor() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.r.set({ ...blank(), ...(JSON.parse(raw) as Partial<Resume>) });
    } catch { /* ignore corrupt draft */ }
    effect(() => {
      const v = this.r();
      try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage unavailable */ }
    });
  }

  readonly hasContent = computed(() => this.r().name.trim().length > 0);
  readonly skillList = computed(() => this.r().skills.split(',').map((s) => s.trim()).filter(Boolean));
  readonly filledJobs = computed(() => this.r().jobs.filter((j) => j.role.trim() || j.company.trim()));
  readonly filledEdu = computed(() => this.r().edu.filter((e) => e.degree.trim() || e.school.trim()));
  readonly contactLine = computed(() => [this.r().email, this.r().phone, this.r().location, this.r().link].filter((x) => x.trim()).join('  |  ') || 'email · phone · location');

  lines(t: string): string[] { return t.split('\n').map((l) => l.trim()).filter(Boolean); }

  setField(k: keyof Resume, v: string): void { this.r.update((cur) => ({ ...cur, [k]: v })); }
  setJob(i: number, k: keyof Job, v: string): void { this.r.update((cur) => ({ ...cur, jobs: cur.jobs.map((j, x) => (x === i ? { ...j, [k]: v } : j)) })); }
  setEdu(i: number, k: keyof Edu, v: string): void { this.r.update((cur) => ({ ...cur, edu: cur.edu.map((e, x) => (x === i ? { ...e, [k]: v } : e)) })); }
  addJob(): void { this.r.update((cur) => ({ ...cur, jobs: [...cur.jobs, { role: '', company: '', period: '', details: '' }] })); }
  removeJob(i: number): void { this.r.update((cur) => ({ ...cur, jobs: cur.jobs.filter((_, x) => x !== i) })); }
  addEdu(): void { this.r.update((cur) => ({ ...cur, edu: [...cur.edu, { degree: '', school: '', period: '' }] })); }
  removeEdu(i: number): void { this.r.update((cur) => ({ ...cur, edu: cur.edu.filter((_, x) => x !== i) })); }

  clearDraft(): void {
    this.r.set(blank());
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  }

  print(): void { window.print(); }
}
