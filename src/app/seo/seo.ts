import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import seo from './seo-pages.json';

/** In-app navigation par title / description / canonical badlo (build wale HTML jaisa hi). */
@Injectable({ providedIn: 'root' })
export class Seo {
  private doc = inject(DOCUMENT);
  private title = inject(Title);
  private meta = inject(Meta);

  apply(url: string): void {
    const path = url.split(/[?#]/)[0].replace(/\/+$/, '');
    const page = (seo.pages as Record<string, { title: string; description: string; keywords?: string }>)[path];
    let link = this.doc.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!page) {
      this.title.setTitle('TrustRides');
      this.meta.removeTag('name="description"');
      this.meta.removeTag('name="keywords"');
      link?.remove();
      return;
    }
    this.title.setTitle(page.title);
    this.meta.updateTag({ name: 'description', content: page.description });
    if (page.keywords) this.meta.updateTag({ name: 'keywords', content: page.keywords });
    else this.meta.removeTag('name="keywords"');
    if (!link) {
      link = this.doc.createElement('link');
      link.rel = 'canonical';
      this.doc.head.appendChild(link);
    }
    link.href = seo.site + path;
  }
}
