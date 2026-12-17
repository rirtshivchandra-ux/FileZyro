import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../core/services/seo.service';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
      <h1 class="text-2xl font-semibold text-[var(--fs-text)]">Page not found</h1>
      <p class="mt-3 text-sm leading-6 text-[var(--fs-text-muted)]">
        This address does not match a FileZyro page. Check the URL or return to the homepage.
      </p>
      <a routerLink="/" class="fs-btn fs-btn-primary mt-6">Go to homepage</a>
    </section>
  `,
})
export class NotFoundComponent implements OnInit {
  private readonly seo = inject(SeoService);

  ngOnInit(): void {
    this.seo.updatePageMeta({
      title: 'Page not found | FileZyro',
      description: 'The requested FileZyro page could not be found.',
      path: '/404',
      robots: 'noindex, nofollow',
      canonical: null,
    });
  }
}
