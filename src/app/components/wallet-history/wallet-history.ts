import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { AuthHelper } from '../../helpers/auth-helper';
import { WalletHistoryResponse, WalletService } from '../../services/wallet-service';

/**
 * User ka wallet page: balance + transaction history.
 * Har entry me + / − aur kyu (admin ne paisa add kiya, ride fee kati, ...).
 * Sirf pichhle 30 din — usse purani history server apne aap delete kar deta hai.
 */
@Component({
  selector: 'app-wallet-history',
  imports: [CommonModule, RouterModule],
  templateUrl: './wallet-history.html',
  styleUrl: './wallet-history.css',
})
export class WalletHistory implements OnInit {
  readonly limit = 10;

  data: WalletHistoryResponse | null = null;
  page = 1;
  loading = true;
  error = '';

  constructor(
    private walletService: WalletService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    if (!AuthHelper.getToken()) {
      this.router.navigate(['/login']);
      return;
    }
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.walletService.getHistory(this.page, this.limit).subscribe({
      next: (res) => {
        this.data = res;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        // Passenger account me wallet nahi hota
        if (err?.status === 403 && err?.error?.code === 'WALLET_NOT_AVAILABLE') {
          this.router.navigate(['/dashboard']);
          return;
        }
        this.loading = false;
        this.error = err?.error?.message || 'Could not load your wallet history. Please try again.';
        this.cdr.detectChanges();
      },
    });
  }

  goTo(page: number): void {
    const pages = this.data?.pages ?? 1;
    if (page < 1 || page > pages || page === this.page || this.loading) return;
    this.page = page;
    this.load();
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Page numbers: current ke aas-paas 5 tak */
  get pageNumbers(): number[] {
    const pages = this.data?.pages ?? 1;
    const start = Math.max(1, Math.min(this.page - 2, pages - 4));
    const end = Math.min(pages, start + 4);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }

  abs(n: number): number {
    return Math.abs(n);
  }
}
