import { AfterViewInit, Component, ElementRef, Inject, OnInit, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { Adminservice } from '../../services/adminservice';

interface WalletTx {
  _id: string;
  type: 'admin_credit' | 'admin_debit' | 'ride_fee' | 'ride_refund';
  amount: number; // + = wallet me aaya, - = wallet se gaya
  balance_after: number | null;
  from: string;
  to: string;
  people: number | null;
  fee_per_person: number | null;
  note: string;
  created_at: string;
}

@Component({
  selector: 'app-user-profile-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatIconModule,
    MatButtonModule
  ],
  templateUrl: './user-profile-dialog.html',
  styleUrls: ['./user-profile-dialog.css']
})
export class UserProfileDialog implements OnInit, AfterViewInit {
  private adminService = inject(Adminservice);
  private host = inject(ElementRef<HTMLElement>);

  /** Prepaid wallet: admin balance add karta hai, ride publish par fee katti hai. */
  walletLoading = signal(true);
  walletError = signal('');
  walletBalance = signal(0);
  feePerPerson = signal(0);
  walletTx = signal<WalletTx[]>([]);

  /** Balance add / kam karne ka form */
  adjustAmount: number | null = null;
  adjustNote = '';
  adjusting = signal(false);
  adjustMessage = signal('');
  adjustFailed = signal(false);

  constructor(
    @Inject(MAT_DIALOG_DATA) public user: any
  ) {}

  ngOnInit(): void {
    this.loadWallet();
  }

  /** Wallet button se khula ho to wallet section screen par laao */
  ngAfterViewInit(): void {
    if (!this.user?.__focusWallet) return;
    setTimeout(() => this.host.nativeElement.querySelector('.wallet-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  }

  private loadWallet(): void {
    this.adminService.getUserWallet(this.user?._id).subscribe({
      next: (res: any) => {
        this.walletBalance.set(Number(res?.balance) || 0);
        this.feePerPerson.set(Number(res?.fee_per_person) || 0);
        this.walletTx.set(res?.transactions || []);
        this.walletLoading.set(false);
      },
      error: (err: any) => {
        this.walletError.set(err?.error?.message || 'Could not load wallet');
        this.walletLoading.set(false);
      },
    });
  }

  /** type = 'credit' -> balance add, 'debit' -> balance kam (galti sudharne ke liye) */
  adjustWallet(type: 'credit' | 'debit'): void {
    const amount = Number(this.adjustAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      this.adjustFailed.set(true);
      this.adjustMessage.set('Enter an amount greater than 0');
      return;
    }
    this.adjusting.set(true);
    this.adjustMessage.set('');
    this.adminService
      .adjustUserWallet(this.user?._id, { amount, type, note: this.adjustNote.trim() })
      .subscribe({
        next: (res: any) => {
          this.adjusting.set(false);
          this.adjustFailed.set(false);
          this.adjustMessage.set(res?.message || 'Wallet updated');
          this.adjustAmount = null;
          this.adjustNote = '';
          this.loadWallet();
        },
        error: (err: any) => {
          this.adjusting.set(false);
          this.adjustFailed.set(true);
          this.adjustMessage.set(err?.error?.message || 'Could not update wallet');
        },
      });
  }

  txLabel(tx: WalletTx): string {
    switch (tx.type) {
      case 'admin_credit': return 'Added by Jas Anand';
      case 'admin_debit': return 'Deducted by Jas Anand';
      case 'ride_fee': return 'Ride completed';
      case 'ride_refund': return 'Refund';
    }
  }

  /** Read the travel-days array from whichever field the API returns */
  getTravelDays(): any[] {
    const u = this.user;
    const d =
      u?.preferred_travel_days ?? u?.preferredTravelDays ??
      u?.preferred_Travel_Days ?? u?.travelDays ?? u?.travel_days;
    return Array.isArray(d) ? d : [];
  }

  /** Readable label for a single travel-day entry */
  travelDayLabel(d: any): string {
    if (typeof d === 'string') return d;
    const parts = [
      d?.day, d?.going, d?.leaving, d?.goingTo ?? d?.going_to,
      d?.comingTo ?? d?.coming_to,
    ].filter(v => typeof v === 'string' && v.trim());
    return parts.join(' · ');
  }
}