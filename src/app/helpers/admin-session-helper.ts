import { HttpHeaders } from "@angular/common/http";

/** Login par server se aaya admin — role + tab permissions saath me. */
export interface AdminSession {
  id: string;
  name: string;
  email: string;
  role: string;
  /** true = pura access (koi role nahi laga) */
  is_super: boolean;
  role_name: string | null;
  /** Staff admin ke tabs (permission keys). Super admin ke liye khaali — wo sab kar sakta hai. */
  permissions: string[];
}

export class AdminSessionHelper {
     private static readonly TOKEN_KEY = 'admin_token';
     private static readonly USER_KEY = 'admin_session_user';

  private static isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof sessionStorage !== 'undefined';
  }

  // Get admin token directly
  static getAdminToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(this.TOKEN_KEY); // ← sessionStorage → localStorage
  }

  static setAdminToken(token: string): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(this.TOKEN_KEY, token); // ← sessionStorage → localStorage
  }

  static clearAdminToken(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(this.TOKEN_KEY); // ← sessionStorage → localStorage
    localStorage.removeItem(this.USER_KEY);
  }

  static isAdminLoggedIn(): boolean {
    if (typeof window === 'undefined') return false;
    return !!localStorage.getItem(this.TOKEN_KEY); // ← sessionStorage → localStorage
  }

  // ── Role / permissions ──────────────────────────────────────────

  static setAdminUser(user: AdminSession): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
  }

  static getAdminUser(): AdminSession | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(this.USER_KEY);
      return raw ? (JSON.parse(raw) as AdminSession) : null;
    } catch {
      return null;
    }
  }

  static isSuperAdmin(): boolean {
    return this.getAdminUser()?.is_super === true;
  }

  /** Is tab ki permission hai? Super admin ko sab milta hai. */
  static can(permission: string): boolean {
    const user = this.getAdminUser();
    if (!user) return false;
    return user.is_super === true || (user.permissions ?? []).includes(permission);
  }

  static getAuthHeaders(): HttpHeaders {
    const token = typeof window !== 'undefined'
      ? (localStorage.getItem(this.TOKEN_KEY) || '')  // ← sessionStorage → localStorage
      : '';
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    });
  }
}
