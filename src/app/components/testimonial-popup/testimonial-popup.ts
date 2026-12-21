import { Component, OnInit, inject, signal } from '@angular/core';
import { AuthHelper } from '../../helpers/auth-helper';
import { AppModeService } from '../../services/app-mode';
import { TESTIMONIAL_PROMPT_KEY, TestimonialService } from '../../services/testimonial-service';
import { TestimonialForm } from '../testimonial-form/testimonial-form';

/**
 * Login ke baad ek popup. Jis user ne ek baar testimonial likh diya use
 * dobara nahi dikhta (backend ka has_submitted); band karne par agle login par.
 */
@Component({
  selector: 'app-testimonial-popup',
  imports: [TestimonialForm],
  templateUrl: './testimonial-popup.html',
  styleUrl: './testimonial-popup.css',
})
export class TestimonialPopup implements OnInit {
  private service = inject(TestimonialService);
  private appMode = inject(AppModeService);
  open = signal(false);

  ngOnInit(): void {
    if (typeof window === 'undefined' || !AuthHelper.isLoggedIn()) return;
    if (!sessionStorage.getItem(TESTIMONIAL_PROMPT_KEY)) return;
    sessionStorage.removeItem(TESTIMONIAL_PROMPT_KEY);
    // /testimonials par form pehle se saamne hai
    if (window.location.pathname.endsWith('/testimonials')) return;

    this.service.mine().subscribe({
      // Locked user submit nahi kar sakta — use popup dikhana hi nahi
      next: (res) => this.open.set(res.has_submitted === false && !this.appMode.limited()),
      error: (err) => console.error('Testimonial prompt failed:', err),
    });
  }
}
