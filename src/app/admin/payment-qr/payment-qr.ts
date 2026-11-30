import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { Adminservice } from '../../services/adminservice';
import { SideBar } from '../side-bar/side-bar';
import { Snackbar } from '../../services/snackbar';
import { environment } from '../../../../environment';

/**
 * Admin page: wallet top-up ka payment QR upload karo.
 * Ye QR rider ke header wallet dropdown -> "Add money" popup me dikhta hai.
 */
@Component({
  selector: 'app-payment-qr',
  imports: [CommonModule, SideBar],
  templateUrl: './payment-qr.html',
  styleUrls: ['../registration-limit/registration-limit.css', './payment-qr.css'],
})
export class PaymentQr implements OnInit {
  readonly imageBase = environment.apiUrl;

  /** Abhi live QR (server path) */
  currentUrl: string | null = null;
  updatedAt: string | null = null;

  /** Chuni hui nayi file + uska preview (save se pehle) */
  file: File | null = null;
  previewUrl: string | null = null;

  loading = true;
  saving = false;
  error = '';

  constructor(
    private adminService: Adminservice,
    private cdr: ChangeDetectorRef,
    private snackbar: Snackbar
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.adminService.getPaymentQr().subscribe({
      next: (res: any) => {
        this.currentUrl = res?.image_url ?? null;
        this.updatedAt = res?.updated_at ?? null;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.loading = false;
        this.error = err?.error?.message || 'Failed to load payment QR.';
        this.cdr.detectChanges();
      },
    });
  }

  onFileChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const f = input.files?.[0] ?? null;
    this.error = '';
    if (!f) return;

    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) {
      this.error = 'Please choose a PNG, JPG or WebP image.';
      input.value = '';
      return;
    }
    if (f.size > 4 * 1024 * 1024) {
      this.error = 'Image must be 4 MB or smaller.';
      input.value = '';
      return;
    }
    this.clearPreview();
    this.file = f;
    this.previewUrl = URL.createObjectURL(f);
  }

  cancelChoice(input?: HTMLInputElement): void {
    this.clearPreview();
    this.file = null;
    if (input) input.value = '';
  }

  save(input?: HTMLInputElement): void {
    if (!this.file || this.saving) return;
    const body = new FormData();
    body.append('image', this.file);

    this.saving = true;
    this.error = '';
    this.adminService.uploadPaymentQr(body).subscribe({
      next: (res: any) => {
        this.saving = false;
        this.snackbar.success(res?.message || 'Payment QR updated.');
        this.cancelChoice(input);
        this.load();
      },
      error: (err: any) => {
        this.saving = false;
        this.error = err?.error?.message || 'Upload failed. Please try again.';
        this.snackbar.error(this.error);
        this.cdr.detectChanges();
      },
    });
  }

  remove(): void {
    if (!this.currentUrl || this.saving) return;
    if (!confirm('Remove the payment QR? Riders will no longer see it.')) return;
    this.saving = true;
    this.adminService.deletePaymentQr().subscribe({
      next: (res: any) => {
        this.saving = false;
        this.snackbar.success(res?.message || 'Payment QR removed.');
        this.load();
      },
      error: (err: any) => {
        this.saving = false;
        this.snackbar.error(err?.error?.message || 'Could not remove QR.');
        this.cdr.detectChanges();
      },
    });
  }

  private clearPreview(): void {
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = null;
  }
}
