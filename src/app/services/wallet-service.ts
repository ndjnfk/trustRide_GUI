import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environment';
import { AuthHelper } from '../helpers/auth-helper';
import { SKIP_LOADER_HEADER } from '../interceptors/loader-interceptor';

export interface WalletResponse {
  success: boolean;
  /** Wallet ka balance (₹) — admin add karta hai, ride publish par katta hai */
  balance: number;
  /** Ride publish par har insaan (seat + rider) ki fee (₹) */
  fee_per_person: number;
  /** false = passenger account — wallet UI (chip, dropdown, history) dikhana nahi */
  show_wallet?: boolean;
  /** Ride publish / rider banne ke liye kam se kam balance (₹) */
  min_balance?: number;
  /** Admin ka upload kiya payment QR (server path) - null = abhi nahi lagaya */
  qr_url?: string | null;
}

export interface WalletHistoryTx {
  _id: string;
  created_at: string;
  type: 'admin_credit' | 'admin_debit' | 'ride_fee' | 'ride_refund';
  /** in = wallet me aaya (+), out = wallet se gaya (−) */
  direction: 'in' | 'out';
  /** + ya − ₹ */
  amount: number;
  balance_after: number | null;
  /** Kya hua (e.g. "Ride fee deducted") */
  title: string;
  /** Kyu hua (e.g. "Dehradun → Saharanpur · 4 passengers + you = 5 people × ₹30") */
  detail: string;
}

export interface WalletHistoryResponse {
  success: boolean;
  balance: number;
  /** History kitne din rakhi jaati hai (uske baad delete) */
  retention_days: number;
  page: number;
  limit: number;
  total: number;
  pages: number;
  summary: { added: number; deducted: number };
  transactions: WalletHistoryTx[];
}

/** Prepaid wallet — admin balance add karta hai, ride publish par fee katti hai (backend: WalletService). */
@Injectable({ providedIn: 'root' })
export class WalletService {
  private readonly api = environment.apiUrl;

  constructor(private http: HttpClient) {}

  /** Transaction history (pichhle 30 din), pagination ke saath */
  getHistory(page: number, limit = 10): Observable<WalletHistoryResponse> {
    return this.http.get<WalletHistoryResponse>(`${this.api}/wallet/transactions`, {
      headers: { Authorization: `Bearer ${AuthHelper.getToken() ?? ''}` },
      params: { page, limit },
    });
  }

  getWallet(): Observable<WalletResponse> {
    // Header ka chhota hissa hai — global loader nahi
    return this.http.get<WalletResponse>(`${this.api}/wallet`, {
      headers: { Authorization: `Bearer ${AuthHelper.getToken() ?? ''}`, [SKIP_LOADER_HEADER]: 'true' },
    });
  }
}
