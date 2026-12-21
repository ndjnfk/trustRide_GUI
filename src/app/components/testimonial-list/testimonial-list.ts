import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Testimonial, TestimonialService, testimonialMediaUrl } from '../../services/testimonial-service';

/** Testimonial cards — home page aur /testimonials dono yahi use karte hain. */
@Component({
  selector: 'app-testimonial-list',
  imports: [DatePipe],
  templateUrl: './testimonial-list.html',
  styleUrl: './testimonial-list.css',
})
export class TestimonialList implements OnInit {
  private service = inject(TestimonialService);

  limit = input(12);
  heading = input('What our members say');
  /** false ho to pagination nahi dikhta (home page). */
  paged = input(true);

  items = signal<Testimonial[]>([]);
  page = signal(1);
  pages = signal(1);
  loaded = signal(false);
  /** "See more" popup me khula testimonial. */
  selected = signal<Testimonial | null>(null);
  readonly mediaUrl = testimonialMediaUrl;

  ngOnInit(): void {
    this.load(1);
  }

  /** Agle / pichhle 12 — aur list ke shuru me le jao. */
  go(page: number, top: HTMLElement): void {
    this.load(page);
    top.scrollIntoView({ behavior: 'smooth' });
  }

  initial(name: string): string {
    return (name || 'T').trim().charAt(0).toUpperCase();
  }

  load(page: number): void {
    this.service.list(page, this.limit()).subscribe({
      next: (res) => {
        this.loaded.set(true);
        this.page.set(res.page);
        this.pages.set(res.pages);
        const rows: Testimonial[] = res.testimonials ?? [];
        this.items.set(rows);
        // Aakhri page khaali ho gaya (delete ke baad) to pichhle page par
        if (!rows.length && page > 1) this.load(res.pages);
      },
      error: (err) => console.error('Testimonials failed:', err),
    });
  }
}
