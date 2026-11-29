import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environment';
import { AuthHelper } from '../helpers/auth-helper';
import { SKIP_LOADER_HEADER } from '../interceptors/loader-interceptor';

/** Group Chat ke unread messages ka count — floating icon ke badge ke liye. */
@Injectable({ providedIn: 'root' })
export class GroupChatUnread {
  private http = inject(HttpClient);
  readonly count = signal(0);
  private timer: any;

  start() {
    if (this.timer) return;
    this.refresh();
    this.timer = setInterval(() => { if (!document.hidden) this.refresh(); }, 90000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.refresh(); });
  }

  async refresh() {
    if (!AuthHelper.getToken()) { this.count.set(0); return; }
    // group-chat page apna /me khud refresh karta hai
    if (location.pathname.startsWith('/group-chat')) return;
    try {
      const me: any = await firstValueFrom(this.http.get(`${environment.apiUrl}/trustridechat/me`, { headers: { [SKIP_LOADER_HEADER]: '1' } }));
      this.count.set(me?.is_member ? Number(me.unread) || 0 : 0);
    } catch { /* offline / logout: purana count rehne do */ }
  }
}
