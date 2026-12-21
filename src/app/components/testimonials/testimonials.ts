import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthHelper } from '../../helpers/auth-helper';
import { Snackbar } from '../../services/snackbar';
import { Testimonial, TestimonialService } from '../../services/testimonial-service';
import { TestimonialForm } from '../testimonial-form/testimonial-form';
import { TestimonialList } from '../testimonial-list/testimonial-list';

/** Testimonial page — pehle list; form top-right icon se khulta hai (sirf login ke baad). */
@Component({
  selector: 'app-testimonials',
  imports: [RouterLink, TestimonialForm, TestimonialList],
  templateUrl: './testimonials.html',
  styleUrl: './testimonials.css',
})
export class Testimonials implements OnInit {
  private service = inject(TestimonialService);
  private snack = inject(Snackbar);
  private list = viewChild(TestimonialList);

  readonly isLoggedIn = AuthHelper.isLoggedIn();
  mine = signal<Testimonial[]>([]);
  mineLoaded = signal(false);
  formOpen = signal(false);

  ngOnInit(): void {
    if (this.isLoggedIn) this.loadMine();
  }

  remove(item: Testimonial): void {
    if (!confirm('Delete this testimonial?')) return;
    this.service.remove(item._id).subscribe({
      next: () => this.refresh(),
      error: (err) => this.snack.error(err.error?.message || 'Could not delete.'),
    });
  }

  onSubmitted(): void {
    this.formOpen.set(false);
    this.refresh();
  }

  refresh(): void {
    this.loadMine();
    this.list()?.load(1);
  }

  private loadMine(): void {
    this.service.mine().subscribe({
      next: (res) => {
        this.mine.set(res.testimonials ?? []);
        this.mineLoaded.set(true);
      },
      error: (err) => console.error('My testimonials failed:', err),
    });
  }
}
