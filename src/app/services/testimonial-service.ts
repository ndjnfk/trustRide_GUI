import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environment';
import { SKIP_LOADER_HEADER } from '../interceptors/loader-interceptor';

export type TestimonialType = 'text' | 'audio' | 'video';

export interface Testimonial {
  _id: string;
  user_name: string;
  photo_url?: string | null;
  type: TestimonialType;
  message: string;
  media_url: string | null;
  created_at: string;
}

/** Login hote hi set hota hai; popup isse padh kar hata deta hai. */
export const TESTIMONIAL_PROMPT_KEY = 'testimonial_prompt';

/** Dekhna public, daalna login ke baad (backend: user/TestimonialsController). */
@Injectable({ providedIn: 'root' })
export class TestimonialService {
  private http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/testimonials`;

  list(page = 1, limit = 12): Observable<any> {
    return this.http.get(this.api, {
      params: { page, limit },
      headers: { [SKIP_LOADER_HEADER]: 'true' },
    });
  }

  mine(): Observable<any> {
    return this.http.get(`${this.api}/mine`, { headers: { [SKIP_LOADER_HEADER]: 'true' } });
  }

  // Token AuthInterceptor lagata hai.
  create(payload: FormData): Observable<any> {
    return this.http.post(this.api, payload);
  }

  update(id: string, payload: FormData): Observable<any> {
    return this.http.put(`${this.api}/${id}`, payload);
  }

  remove(id: string): Observable<any> {
    return this.http.delete(`${this.api}/${id}`);
  }
}

export function testimonialMediaUrl(path: string | null): string {
  return path ? `${environment.apiUrl}${path}` : '';
}
