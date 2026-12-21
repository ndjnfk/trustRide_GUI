import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { environment } from '../../../../environment';
import { AdminSessionHelper } from '../../helpers/admin-session-helper';
import { Testimonial, testimonialMediaUrl } from '../../services/testimonial-service';
import { SideBar } from '../side-bar/side-bar';

interface TestimonialUser {
  user_id: string;
  name: string;
  email: string;
  phone: string;
  testimonials: Testimonial[];
}

/** Admin page: filter se testimonial wale / bina testimonial wale users; click = popup. */
@Component({
  selector: 'app-admin-testimonials',
  imports: [DatePipe, SideBar],
  templateUrl: './testimonials.html',
  // Layout (sidebar ke saath margin) registration-limit.css se — baaki admin pages jaisa
  styleUrls: ['../registration-limit/registration-limit.css', './testimonials.css'],
})
export class AdminTestimonials implements OnInit {
  private http = inject(HttpClient);

  users = signal<TestimonialUser[]>([]);
  pending = signal<Omit<TestimonialUser, 'testimonials'>[]>([]);
  filter = signal<'added' | 'pending'>('added');
  selected = signal<TestimonialUser | null>(null);
  loading = signal(true);
  error = signal('');
  readonly mediaUrl = testimonialMediaUrl;

  ngOnInit(): void {
    this.load();
  }

  remove(t: Testimonial): void {
    if (!confirm('Delete this testimonial? It cannot be undone.')) return;
    this.http
      .delete(`${environment.apiUrl}/admin/testimonials/${t._id}`, {
        headers: AdminSessionHelper.getAuthHeaders(),
      })
      .subscribe({
        next: () => {
          this.selected.set(null);
          this.load();
        },
        error: (err) => alert(err?.error?.message || 'Could not delete.'),
      });
  }

  private load(): void {
    this.http
      .get<{ users: TestimonialUser[]; pending: Omit<TestimonialUser, 'testimonials'>[] }>(`${environment.apiUrl}/admin/testimonials`, {
        headers: AdminSessionHelper.getAuthHeaders(),
      })
      .subscribe({
        next: (res) => {
          this.users.set(res.users ?? []);
          this.pending.set(res.pending ?? []);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message || 'Could not load testimonials.');
          this.loading.set(false);
        },
      });
  }
}
