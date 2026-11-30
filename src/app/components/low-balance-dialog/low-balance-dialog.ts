import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { environment } from '../../../../environment';
import { WalletService } from '../../services/wallet-service';

export interface LowBalanceDialogData {
  /** Kya karne se roka gaya — text isi se badalta hai */
  purpose?: 'publish' | 'role';
  /** Chahiye kam se kam balance (nahi diya to server se aata hai, default 250) */
  required?: number;
  /** Abhi ka balance (nahi diya to server se taaza aata hai) */
  balance?: number;
}

/**
 * "Low wallet balance" popup — ride publish / rider banne ke liye wallet me kam se kam
 * ₹250 chahiye. Taaza balance + admin ka payment QR yahin dikhta hai taaki user turant
 * paisa add karwa sake.
 */
@Component({
  selector: 'app-low-balance-dialog',
  imports: [CommonModule, MatDialogModule],
  templateUrl: './low-balance-dialog.html',
  styleUrl: './low-balance-dialog.css',
})
export class LowBalanceDialog implements OnInit {
  balance: number | null;
  required: number;
  qrSrc: string | null = null;
  loading = true;

  constructor(
    private dialogRef: MatDialogRef<LowBalanceDialog>,
    @Inject(MAT_DIALOG_DATA) public data: LowBalanceDialogData,
    private walletService: WalletService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.balance = data?.balance ?? null;
    this.required = data?.required ?? 250;
  }

  ngOnInit(): void {
    // Taaza balance + QR (user ne abhi paisa dalwaya ho to wo bhi dikhe)
    this.walletService.getWallet().subscribe({
      next: (res) => {
        if (res?.success) {
          this.balance = res.balance;
          if (!this.data?.required && res.min_balance) this.required = res.min_balance;
          this.qrSrc = res.qr_url ? environment.apiUrl.replace(/\/$/, '') + res.qr_url : null;
        }
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  get shortBy(): number {
    return Math.max(0, this.required - (this.balance ?? 0));
  }

  get purposeText(): string {
    return this.data?.purpose === 'role'
      ? 'To become a rider you must first add money to your wallet — your wallet needs at least'
      : 'To publish a ride your wallet needs at least';
  }

  viewWallet(): void {
    this.dialogRef.close();
    this.router.navigate(['/wallet']);
  }

  close(): void {
    this.dialogRef.close();
  }
}
