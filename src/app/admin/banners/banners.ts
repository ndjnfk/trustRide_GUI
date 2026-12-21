import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Adminservice } from '../../services/adminservice';
import { SideBar } from '../side-bar/side-bar';
import { Snackbar } from '../../services/snackbar';
import { LoaderServices } from '../../services/loader-services';
import { environment } from '../../../../environment';
import { BannerDesign, BannerDesigner } from './banner-designer';

/**
 * Footer banner — admin editor me banata hai, edit karta aur hide/show karta hai.
 * Banner ki images aur editor ki settings dono database/server par save hoti hain.
 */
@Component({
  selector: 'app-admin-banners',
  standalone: true,
  imports: [CommonModule, FormsModule, SideBar, BannerDesigner],
  templateUrl: './banners.html',
  styleUrl: './banners.css',
})
export class AdminBanners implements OnInit {
  @ViewChild(BannerDesigner) designer?: BannerDesigner;

  banners: any[] = [];
  editingId: string | null = null;
  showForm = false;
  isActive = true;

  /** Editor ko dene wali shuruaati values */
  startTitle = '';
  startSubtitle = '';
  startButton = '';
  startLink = '';
  design: BannerDesign | null = null;

  loading = false;
  saving = false;
  error = '';

  readonly imageBase = environment.apiUrl;
  private loader = inject(LoaderServices);

  constructor(
    private adminService: Adminservice,
    private cdr: ChangeDetectorRef,
    private snackbar: Snackbar
  ) {}

  ngOnInit(): void {
    this.fetchBanners();
  }

  fetchBanners(): void {
    this.loading = true;
    this.error = '';
    this.cdr.detectChanges();

    this.adminService.getBanners().subscribe({
      next: (res: any) => {
        this.banners = res?.banners || [];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.loading = false;
        this.error = err?.error?.message || 'Failed to load banners.';
        this.cdr.detectChanges();
      },
    });
  }

  // ── Form ──────────────────────────────────────────────
  openCreate(): void {
    this.open(null);
  }

  openEdit(banner: any): void {
    this.open(banner);
  }

  private open(banner: any | null): void {
    this.editingId = banner?._id ?? null;
    this.startTitle = banner?.title ?? '';
    this.startSubtitle = banner?.subtitle ?? '';
    this.startButton = banner?.button_label ?? '';
    this.startLink = banner?.button_link ?? '';
    this.design = banner?.design ?? null;
    this.isActive = banner?.is_active !== false;
    this.showForm = true;
    this.error = '';
    this.cdr.detectChanges();
  }

  closeForm(): void {
    this.showForm = false;
    this.error = '';
    this.cdr.detectChanges();
  }

  async save(): Promise<void> {
    if (!this.designer || this.saving) return;
    this.error = '';

    if (!this.designer.heading.trim()) {
      this.error = 'Big heading is required.';
      return;
    }

    this.saving = true;
    const banner = await this.designer.export();
    if (!banner) {
      this.saving = false;
      this.error = 'Could not create the banner image.';
      this.cdr.detectChanges();
      return;
    }

    const fd = new FormData();
    fd.append('placement', 'footer');
    fd.append('layout', 'full');
    fd.append('title', banner.title.slice(0, 80));
    fd.append('subtitle', banner.subtitle.slice(0, 200));
    fd.append('button_label', banner.button.slice(0, 40));
    fd.append('button_link', banner.link);
    fd.append('is_active', String(this.isActive));
    fd.append('design', JSON.stringify(banner.design));
    fd.append('image', banner.desktop, banner.desktop.name);
    fd.append('mobile_image', banner.mobile, banner.mobile.name);

    this.loader.show();
    this.cdr.detectChanges();

    const request$ = this.editingId
      ? this.adminService.updateBanner(this.editingId, fd)
      : this.adminService.createBanner(fd);

    request$.subscribe({
      next: (res: any) => {
        this.saving = false;
        this.loader.hide();
        this.snackbar.success(res?.message || 'Banner saved.');
        this.showForm = false;
        this.fetchBanners();
      },
      error: (err: any) => {
        this.saving = false;
        this.loader.hide();
        this.error =
          err?.error?.message || err?.error?.errors?.[0]?.message || 'Failed to save the banner.';
        this.snackbar.error(this.error);
        this.cdr.detectChanges();
      },
    });
  }

  // ── List actions ──────────────────────────────────────
  toggle(banner: any): void {
    this.adminService.toggleBanner(banner._id).subscribe({
      next: (res: any) => {
        banner.is_active = res?.is_active;
        this.snackbar.success(res?.message || 'Updated.');
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.snackbar.error(err?.error?.message || 'Could not update the banner.');
      },
    });
  }

  remove(banner: any): void {
    if (!confirm(`Delete the banner "${banner.title}"? This cannot be undone.`)) return;

    this.adminService.deleteBanner(banner._id).subscribe({
      next: (res: any) => {
        this.snackbar.success(res?.message || 'Banner deleted.');
        this.fetchBanners();
      },
      error: (err: any) => {
        this.snackbar.error(err?.error?.message || 'Could not delete the banner.');
      },
    });
  }
}
