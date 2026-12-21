import { Component, ElementRef, OnInit, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Snackbar } from '../../services/snackbar';
import { Testimonial, TestimonialService, TestimonialType } from '../../services/testimonial-service';

// Backend ki limits (app/Constents/Testimonials.ts) ke barabar
const MAX_MB: Record<'audio' | 'video', number> = { audio: 10, video: 18 };

/** Text / audio / video form — page aur login popup dono me. */
@Component({
  selector: 'app-testimonial-form',
  imports: [FormsModule],
  templateUrl: './testimonial-form.html',
  styleUrl: './testimonial-form.css',
})
export class TestimonialForm implements OnInit {
  /** Diya ho to form edit mode me, purani values ke saath. */
  existing = input<Testimonial | null>(null);
  submitted = output<void>();
  private service = inject(TestimonialService);
  private snack = inject(Snackbar);
  private fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');
  readonly types: TestimonialType[] = ['text', 'audio', 'video'];

  type = signal<TestimonialType>('text');
  file = signal<File | null>(null);
  submitting = signal(false);
  message = '';

  ngOnInit(): void {
    const old = this.existing();
    if (!old) return;
    this.type.set(old.type);
    this.message = old.message;
  }

  /** Edit me same type ki purani file rakhi ja sakti hai. */
  keepsOldFile(): boolean {
    const old = this.existing();
    return !!old?.media_url && old.type === this.type();
  }

  setType(type: TestimonialType): void {
    this.type.set(type);
    this.clearFile();
  }

  onFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    const type = this.type();
    if (file && type !== 'text' && file.size > MAX_MB[type] * 1024 * 1024) {
      this.snack.error(`File must be ${MAX_MB[type]} MB or smaller.`);
      this.clearFile();
      return;
    }
    this.file.set(file);
  }

  maxMb(): number {
    const type = this.type();
    return type === 'text' ? 0 : MAX_MB[type];
  }

  canSubmit(): boolean {
    if (this.submitting()) return false;
    return this.type() === 'text' ? this.message.trim().length >= 10 : !!this.file() || this.keepsOldFile();
  }

  submit(): void {
    if (!this.canSubmit()) return;

    const data = new FormData();
    data.append('type', this.type());
    data.append('message', this.message.trim());
    const file = this.file();
    if (file) data.append('file', file, file.name);

    this.submitting.set(true);
    const old = this.existing();
    const request = old ? this.service.update(old._id, data) : this.service.create(data);
    request.subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.clearFile();
        this.snack.success(res.message);
        this.submitted.emit();
      },
      error: (err) => {
        this.submitting.set(false);
        this.snack.error(err.error?.message || 'Could not submit. Please try again.');
      },
    });
  }

  private clearFile(): void {
    this.file.set(null);
    const input = this.fileInput()?.nativeElement;
    if (input) input.value = '';
  }
}
