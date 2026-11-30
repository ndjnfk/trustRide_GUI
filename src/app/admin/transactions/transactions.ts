import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Adminservice } from '../../services/adminservice';
import { SideBar } from '../side-bar/side-bar';

interface Tx {
  _id: string;
  created_at: string;
  type: 'admin_credit' | 'admin_debit' | 'ride_fee' | 'ride_refund';
  amount: number;
  balance_after: number | null;
  note: string;
  from: string;
  to: string;
  added_by: string | null;
  user: { _id: string; name: string; email: string; phone: string };
}

/**
 * Admin page: wallet transaction history.
 * Default = QR se aaya paisa (admin ne user ke wallet me add kiya) — kis user ne
 * kitna diya, kab, kisne add kiya. Filters: type, user search, date range.
 */
@Component({
  selector: 'app-transactions',
  imports: [CommonModule, FormsModule, SideBar],
  templateUrl: './transactions.html',
  // Layout (sidebar ke saath margin) registration-limit.css se — baaki admin pages jaisa
  styleUrls: ['../registration-limit/registration-limit.css', './transactions.css'],
})
export class Transactions implements OnInit {
  types = [
    { value: 'credit', label: 'Money received' },
    { value: 'deduct', label: 'Deducted by admin' },
    { value: 'ride_fee', label: 'Ride fees' },
    { value: 'all', label: 'All activity' },
  ];

  type = 'credit';
  search = '';
  from = '';
  to = '';
  page = 1;
  readonly limit = 25;

  rows: Tx[] = [];
  total = 0;
  pages = 1;
  summary = { received: 0, payments: 0, payers: 0 };

  loading = true;
  error = '';

  constructor(private adminService: Adminservice, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.load();
  }

  /** Filter badalne par pehle page se */
  apply(): void {
    this.page = 1;
    this.load();
  }

  reset(): void {
    this.type = 'credit';
    this.search = '';
    this.from = '';
    this.to = '';
    this.apply();
  }

  goTo(page: number): void {
    if (page < 1 || page > this.pages || page === this.page) return;
    this.page = page;
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';

    const params: { [k: string]: string | number } = { type: this.type, page: this.page, limit: this.limit };
    if (this.search.trim()) params['q'] = this.search.trim();
    if (this.from) params['from'] = this.from;
    if (this.to) params['to'] = this.to;

    this.adminService.getTransactions(params).subscribe({
      next: (res: any) => {
        this.rows = res?.transactions ?? [];
        this.total = res?.total ?? 0;
        this.pages = res?.pages ?? 1;
        this.summary = res?.summary ?? { received: 0, payments: 0, payers: 0 };
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.loading = false;
        this.error = err?.error?.message || 'Could not load transactions.';
        this.cdr.detectChanges();
      },
    });
  }

  /** Hardcoded: "Added by" column aur default note me yahi naam dikhta hai. */
  readonly addedByName = 'Jas Anand';

  /**
   * Note column: default notes ("Balance added/deducted by admin") me admin ki jagah
   * hardcoded naam. Admin ne khud note likha ho (jaise "UPI ref 998877") to wahi dikhta hai.
   * (Sirf display; DB me note waisa hi rehta hai.)
   */
  noteOf(tx: Tx): string {
    const note = (tx.note || '').trim();
    if (tx.type === 'admin_credit' && (!note || note === 'Balance added by admin')) {
      return `Balance added by ${this.addedByName}`;
    }
    if (tx.type === 'admin_debit' && (!note || note === 'Balance deducted by admin')) {
      return `Balance deducted by ${this.addedByName}`;
    }
    return note || '—';
  }

  label(tx: Tx): string {
    switch (tx.type) {
      case 'admin_credit': return 'Money received';
      case 'admin_debit': return 'Deducted by admin';
      case 'ride_fee': return 'Ride fee';
      case 'ride_refund': return 'Refund';
    }
  }
}
