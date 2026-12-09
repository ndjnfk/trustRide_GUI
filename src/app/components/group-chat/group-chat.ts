import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  Component, ElementRef, Injector, OnDestroy, OnInit, PLATFORM_ID, ViewChild,
  afterNextRender, computed, inject, signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { io, Socket } from 'socket.io-client';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environment';
import { GroupChatUnread } from '../../services/group-chat-unread';
import { AuthHelper } from '../../helpers/auth-helper';
import { SKIP_LOADER_HEADER } from '../../interceptors/loader-interceptor';

/** Chats tab on/off (false karoge to sirf Rides tab dikhega). */
const CHATS_ENABLED = true;

type Msg = any;
type RideEntry = { card: any; status: 'open' | 'cancelled' | 'completed' | 'gone'; msgId: string };

/**
 * Card ka status. Backend card me ride ka asli status bhejta hai (admin ya rider
 * ne Completed / Cancelled kiya to syncRideCards saare purane cards update karta hai).
 * Purane cards me `status` nahi hota — unke liye message ka event hi kaafi hai.
 */
function cardStatus(card: any, event?: string): RideEntry['status'] {
  if (event === 'cancelled' || card?.status === 'cancelled') return 'cancelled';
  if (card?.status === 'completed') return 'completed';
  return 'open';
}

const EVENT_META: Record<string, { icon: string; label: string }> = {
  published: { icon: '🚗', label: 'New ride' },
  edited: { icon: '✏️', label: 'Ride updated' },
  cancelled: { icon: '❌', label: 'Ride cancelled' },
  ride_reply: { icon: '🤖', label: 'TrustRide Bot' },
  bot_reply: { icon: '🤖', label: 'TrustRide Bot' },
};
const FILTERS: [string, string][] = [
  ['open', 'Open'], ['today', 'Today'], ['tomorrow', 'Tomorrow'], ['cancelled', 'Cancelled'], ['all', 'All'],
];
const SEEN_CAP = 300;
/** Rides tab me kitne din dikhenge (aaj se gin kar). */
const RIDE_DAYS = 7;

const ymdLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const istNow = () => new Date(Date.now() + 5.5 * 3600 * 1000); // DB me departure IST wall-clock 'Z' ke saath hai
const READ_MORE_AT = 1000;
const istYmd = (offset = 0) => new Date(istNow().getTime() + offset * 86400000).toISOString().slice(0, 10);
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

@Component({
  selector: 'app-group-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './group-chat.html',
  styleUrl: './group-chat.css',
})
export class GroupChat implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private router = inject(Router);
  private injector = inject(Injector);
  private unread = inject(GroupChatUnread);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  @ViewChild('feed') feedEl?: ElementRef<HTMLElement>;
  @ViewChild('input') inputEl?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('file') fileEl?: ElementRef<HTMLInputElement>;

  readonly chatsEnabled = CHATS_ENABLED;
  private readonly API = String(environment.apiUrl).replace(/\/+$/, '');

  // ── state ──
  me = signal<any>({
    logged_in: false, is_member: false, can_write: false, reason: 'LOGIN_REQUIRED',
    room: { name: 'TrustRide Chat', members: 0 }, user_id: null, unread: 0,
  });
  messages = signal<Msg[]>([]);
  hasMore = signal(false);
  tab = signal<'chats' | 'rides'>('rides');
  filter = signal('open');
  search = signal('');
  live = signal(false);
  unreadLocal = signal(0);
  reply = signal<any>(null);
  text = signal('');
  menuOpen = signal(false);
  mentionOpts = signal<{ id: string; name: string }[]>([]);
  showJump = signal(false);
  openActions = signal<string | null>(null);
  toastMsg = signal<{ text: string; err: boolean } | null>(null);
  online = signal(true);
  loading = signal(true);

  // ── payment screenshot (image attach) ──
  /** Bhejne ke liye chuni hui image + uska local preview URL */
  attachment = signal<{ file: File; url: string } | null>(null);
  /** Poori screen image viewer — chat ki image par tap karne par */
  lightbox = signal<string | null>(null);

  private pendingMentions: { id: string; name: string }[] = [];
  private socket: Socket | null = null;
  private socketAsMember = false;
  private ids = new Set<string>();
  private mentionSince = '';
  private toastTimer: any;
  private mentionTimer: any;
  private mentionSeq = 0;
  private readTimer: any;
  private pollTimer: any;
  private meTimer: any;
  private meBusy = false;
  private lastMe = 0;
  private hiddenAt = 0;
  private everConnected = false;
  private tickTimer: any;
  private tick = signal(0);
  private seenSig = signal<Set<string>>(new Set());

  // ── derived ──
  rides = computed<RideEntry[]>(() => {
    this.tick();
    const map = new Map<string, RideEntry>();
    for (const m of this.messages()) {
      if (!m.rides?.length) continue;
      for (const card of m.rides) {
        map.set(card.id, { card, status: cardStatus(card, m.event), msgId: m.id });
      }
    }
    const nowIst = istNow().getTime();
    // kisi bhi message me card deleted aaya => us ride ka har card deleted
    const deleted = new Set(this.messages().flatMap((m) => (m.rides || []).filter((c: any) => c.deleted).map((c: any) => c.id)));
    for (const [id, r] of map) {
      if (deleted.has(id)) map.set(id, { ...r, card: { ...r.card, url: null, deleted: true }, status: 'cancelled' });
    }
    // Completed ride chat se poori tarah hata do — list, counts (Open / All) sab se.
    // Admin ya rider ne complete kiya to socket se card update aata hai aur ye turant gayab ho jaata hai.
    for (const [id, r] of map) {
      if (r.status === 'completed') map.delete(id);
    }
    for (const r of map.values()) {
      if (r.status === 'open' && new Date(r.card.departure_time).getTime() < nowIst) r.status = 'gone';
    }
    return [...map.values()].sort((a, b) => (a.card.departure_time < b.card.departure_time ? -1 : 1));
  });
  private ridesById = computed(() => new Map(this.rides().map((r) => [r.card.id, r])));

  /** Sirf aaj se agle RIDE_DAYS din ki rides; din ke andar Open wali pehle (time order waisa hi). */
  private weekRides = computed(() => {
    const first = istYmd(0), last = istYmd(RIDE_DAYS - 1);
    const rank = (r: RideEntry) => (r.status === 'open' ? 0 : 1);
    return this.rides()
      .filter((r) => r.card.date >= first && r.card.date <= last)
      .sort((a, b) => a.card.date.localeCompare(b.card.date) || rank(a) - rank(b));
  });

  private searched = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.weekRides().filter((r) => !q || `${r.card.from} ${r.card.to} ${r.card.rider}`.toLowerCase().includes(q));
  });
  chips = computed(() =>
    FILTERS.map(([key, label]) => ({ key, label, n: this.searched().filter((r) => this.passes(r, key)).length })),
  );
  openCount = computed(() => this.weekRides().filter((r) => r.status === 'open').length);
  // ── pinned rides (is device me save; har user ki apni pin list) ──
  private pinnedSig = signal<Set<string>>(new Set());
  pinnedCount = computed(() => this.pinnedSig().size);
  isPinned(id: string) { return this.pinnedSig().has(id); }
  togglePin(id: string) {
    const next = new Set(this.pinnedSig());
    if (next.has(id)) next.delete(id);
    else {
      if (next.size >= 20) { this.toast('You can pin up to 20 rides', true); return; }
      next.add(id);
    }
    this.pinnedSig.set(next);
    try { localStorage.setItem('trc_pinned_rides', JSON.stringify([...next])); } catch { /* quota */ }
    this.toast(next.has(id) ? 'Ride pinned' : 'Ride unpinned');
  }

  rideRows = computed(() => {
    const rows: ({ group: string } | { ride: RideEntry })[] = [];
    const pins = this.pinnedSig();
    const list = this.searched().filter((x) => this.passes(x, this.filter()));
    const pinned = list.filter((r) => pins.has(r.card.id));
    if (pinned.length) {
      rows.push({ group: '📌 Pinned' });
      for (const r of pinned) rows.push({ ride: r });
    }
    let last = '';
    for (const r of list) {
      if (pins.has(r.card.id)) continue;
      if (r.card.date !== last) { rows.push({ group: this.rideDayLabel(r.card.date) }); last = r.card.date; }
      rows.push({ ride: r });
    }
    return rows;
  });

  feedRows = computed(() => {
    const rows: any[] = [];
    let lastDay = '';
    let prev: Msg | null = null;
    for (const m of this.messages().filter((x) => this.inChatFeed(x))) {
      const dl = this.dayLabel(m.created_at);
      if (dl !== lastDay) { rows.push({ kind: 'day', label: dl }); lastDay = dl; prev = null; }
      if (m.type === 'bot') { rows.push({ kind: 'bot', m }); prev = null; continue; }
      rows.push({ kind: 'msg', m, grouped: !!prev && prev.sender_id === m.sender_id });
      prev = m;
    }
    return rows;
  });

  unseenMentions = computed(() =>
    this.messages().filter(
      (m) => this.inChatFeed(m) && this.isForMe(m) && !this.seenSig().has(m.id) && m.created_at >= this.mentionSince,
    ),
  );

  badge = computed(() => (this.tab() === 'chats' ? 0 : (this.me().unread || 0) + this.unreadLocal()));
  subtitle = computed(() => {
    const room = this.me().room;
    const n = room?.members;
    return (n ? `${n} member${n === 1 ? '' : 's'}` : 'Community group') + (room?.online ? '' : this.live() ? ' · live' : '');
  });
  onlineCount = computed(() => this.me().room?.online || 0);

  // header "N online" par click => online (login) users ka chhota popup
  onlineOpen = signal(false);
  onlineUsers = signal<{ id: string; name: string }[]>([]);
  onlineLoading = signal(false);
  onlineErr = signal('');
  async toggleOnline() {
    if (this.onlineOpen()) { this.onlineOpen.set(false); return; }
    this.menuOpen.set(false);
    this.onlineOpen.set(true);
    this.onlineErr.set('');
    this.onlineLoading.set(true);
    try {
      const r: any = await this.api('/trustridechat/online');
      this.onlineUsers.set(r.users || []);
    } catch (e: any) {
      this.onlineErr.set(e?.message || 'Could not load');
    } finally {
      this.onlineLoading.set(false);
    }
  }
  lockText = computed(() => {
    const m = this.me();
    const t: Record<string, string> = {
      LOGIN_REQUIRED: 'Log in to join the conversation.',
      NOT_VERIFIED: 'Your account needs to be verified by TrustRides before you can send messages.',
      LEFT: 'You left this group.',
      REMOVED: 'You were removed from this group by an admin.',
      MUTED: `You are muted for about ${Math.max(1, Math.ceil((m.muted_seconds || 60) / 60))} min.`,
    };
    return t[m.reason] || 'You cannot send messages right now.';
  });
  canSend = computed(() => !!this.me().can_write && (!!this.text().trim() || !!this.attachment()));

  // ── lifecycle ──
  async ngOnInit() {
    if (!this.isBrowser) return;
    try { this.seenSig.set(new Set(JSON.parse(localStorage.getItem('trc_mention_seen') || '[]'))); } catch { /* ignore */ }
    try { this.pinnedSig.set(new Set(JSON.parse(localStorage.getItem('trc_pinned_rides') || '[]'))); } catch { /* ignore */ }
    if (!localStorage.getItem('trc_mention_since')) {
      localStorage.setItem('trc_mention_since', new Date(Date.now() - 3 * 86400000).toISOString());
    }
    this.mentionSince = localStorage.getItem('trc_mention_since') || '';
    this.online.set(navigator.onLine);
    window.addEventListener('online', this.onOnline);
    window.addEventListener('offline', this.onOffline);
    document.addEventListener('visibilitychange', this.onVisible);

    // Pichla cache turant dikhao (loading flash nahi), phir background me fresh data
    const cached = this.readCache();
    if (cached) {
      if (cached.me) this.me.set(cached.me);
      if (cached.messages?.length) { this.addMessages(cached.messages); this.loading.set(false); this.scrollBottom(); }
    }
    this.startSocket();
    // me + messages parallel (pehle ek-ek karke the => double wait)
    await Promise.all([this.refreshMe(), this.loadLatest(true)]);
    this.loading.set(false);
    this.scrollBottom();
    this.markRead();

    // socket na chale / guest ho to polling; me har 30s; "Departed" status har minute
    // sirf fallback: socket connected hai to koi polling nahi (messages socket se aate hain)
    this.pollTimer = setInterval(async () => {
      if (!document.hidden && !this.live() && !this.socket?.connected) await this.loadLatest();
    }, 30000);
    this.meTimer = setInterval(async () => { if (!document.hidden) await this.refreshMe(); }, 120000);
    this.tickTimer = setInterval(() => this.tick.update((n) => n + 1), 60000);
  }

  ngOnDestroy() {
    this.stopSocket();
    clearInterval(this.pollTimer); clearInterval(this.meTimer); clearInterval(this.tickTimer);
    clearTimeout(this.toastTimer); clearTimeout(this.mentionTimer); clearTimeout(this.readTimer);
    if (!this.isBrowser) return;
    const att = this.attachment();
    if (att) URL.revokeObjectURL(att.url);
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('offline', this.onOffline);
    document.removeEventListener('visibilitychange', this.onVisible);
  }

  private onOnline = () => { this.online.set(true); if (Date.now() - this.lastMe > 10000) this.refreshMe(); };
  private onOffline = () => this.online.set(false);
  private onVisible = async () => {
    if (document.hidden) { this.hiddenAt = Date.now(); return; }
    // chhoti tab-switch par dobara fetch nahi
    // socket jinda hai to kuch fetch nahi (socket khud reconnect + catch-up karta hai)
    if (Date.now() - this.hiddenAt > 30000 && !this.live()) { await this.refreshMe(); await this.loadLatest(); }
    this.markRead();
  };

  // ── helpers ──
  hue(s: string) { let h = 0; for (const c of String(s ?? '')) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
  initial(s: string) { return (String(s || '?').trim()[0] || '?').toUpperCase(); }
  timeOf(iso: string) { return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
  eventMeta(ev: string) { return EVENT_META[ev] || { icon: '🤖', label: 'TrustRide Bot' }; }

  dayLabel(iso: string) {
    const d = new Date(iso), t = new Date(), y = new Date(Date.now() - 86400000);
    if (ymdLocal(d) === ymdLocal(t)) return 'Today';
    if (ymdLocal(d) === ymdLocal(y)) return 'Yesterday';
    return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: d.getFullYear() === t.getFullYear() ? undefined : 'numeric' });
  }
  rideDayLabel(ymd: string) {
    const pretty = new Date(ymd + 'T00:00:00Z').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    if (ymd === istYmd(0)) return `Today · ${pretty}`;
    if (ymd === istYmd(1)) return `Tomorrow · ${pretty}`;
    return pretty;
  }
  private passes(r: RideEntry, f: string) {
    const d = r.card.date;
    if (f === 'open') return r.status === 'open';
    if (f === 'today') return d === istYmd(0) && r.status !== 'cancelled';
    if (f === 'tomorrow') return d === istYmd(1) && r.status !== 'cancelled';
    if (f === 'cancelled') return r.status === 'cancelled';
    return true;
  }

  // Chats tab me sirf baatcheet — ride cards sirf Rides tab me (ride_reply rehne do)
  inChatFeed(m: Msg) { return !(m.type === 'bot' && m.rides?.length && m.event !== 'ride_reply'); }
  isForMe(m: Msg) {
    const uid = this.me().user_id;
    return !!uid && m.sender_id !== uid && !m._pending &&
      ((m.mentions || []).some((x: any) => x.user_id === uid) || m.reply?.sender_id === uid);
  }
  isOwn(m: Msg) { const uid = this.me().user_id; return !!uid && m.sender_id === uid; }
  replyName(r: any) { return r.sender_id && r.sender_id === this.me().user_id ? 'You' : r.sender_name; }
  entryFor(card: any, m: Msg): RideEntry {
    return this.ridesById().get(card.id) || { card, status: cardStatus(card, m.event), msgId: m.id };
  }
  editedDetail(m: Msg) { return String(m.text || '').split('\n').slice(1).join(' '); }

  /** Lambe message: 1000 chars ke baad "Read more" */
  expanded = signal<Set<string>>(new Set());
  isLong(m: Msg) { return !m.event && String(m.text ?? '').length > READ_MORE_AT; }
  toggleExpand(m: Msg) {
    this.expanded.update((s) => { const n = new Set(s); n.has(m.id) ? n.delete(m.id) : n.add(m.id); return n; });
  }

  /** Message text => text / link / mention parts (innerHTML nahi, isliye XSS safe) */
  parts(m: Msg): { t: string; v: string; href?: string }[] {
    const out: { t: string; v: string; href?: string }[] = [];
    let text = String(m.text ?? '');
    if (this.isLong(m) && !this.expanded().has(m.id)) text = text.slice(0, READ_MORE_AT).trimEnd() + '…';
    const names = (m.mentions || []).map((x: any) => escRe(String(x.name)));
    const re = new RegExp(`(https?:\\/\\/[^\\s<]+|www\\.[^\\s<]+)${names.length ? `|(@(?:${names.join('|')}))` : ''}`, 'gi');
    let last = 0;
    let hit: RegExpExecArray | null;
    while ((hit = re.exec(text))) {
      if (hit.index > last) out.push({ t: 'text', v: text.slice(last, hit.index) });
      if (hit[1]) out.push({ t: 'link', v: '🔗 View ride', href: hit[1].startsWith('www.') ? 'https://' + hit[1] : hit[1] });
      else out.push({ t: 'mention', v: hit[2] });
      last = hit.index + hit[0].length;
    }
    if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
    return out;
  }

  toast(text: string, err = false) {
    this.toastMsg.set({ text, err });
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastMsg.set(null), 3200);
  }

  // ── API ──
  private async api<T = any>(path: string, method: 'GET' | 'POST' = 'GET', body?: any): Promise<T> {
    try {
      return await firstValueFrom(this.http.request<T>(method, this.API + path, { body, headers: { [SKIP_LOADER_HEADER]: '1' } }));
    } catch (e: any) {
      const err: any = new Error(
        e?.status === 0 ? 'No connection. Please check your internet.'
          : e?.error?.message || e?.error?.error || e?.error?.errors?.[0]?.message || `Request failed (${e?.status})`,
      );
      err.status = e?.status; err.code = e?.error?.code; err.offline = e?.status === 0;
      throw err;
    }
  }

  private addMessages(list: Msg[]) {
    const cur = [...this.messages()];
    let added = 0;
    for (const m of list) {
      if (this.ids.has(m.id)) {
        // cache wali purani copy: ride ab delete ho chuki ho to server wali taaza copy lagao
        // ya admin ne ride message edit kiya ho
        const i = cur.findIndex((x) => x.id === m.id);
        if (i >= 0 && (cur[i].text !== m.text || JSON.stringify(cur[i].rides) !== JSON.stringify(m.rides))) {
          cur[i] = m; added++;
        }
        continue;
      }
      if (m.client_id) { // optimistic copy replace
        const i = cur.findIndex((x) => x._pending && x.client_id === m.client_id);
        if (i >= 0) { this.ids.delete(cur[i].id); cur.splice(i, 1); }
      }
      this.ids.add(m.id);
      cur.push(m);
      added++;
    }
    if (added) {
      cur.sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id < b.id ? -1 : 1));
      this.messages.set(cur);
    }
    return added;
  }
  /**
   * Local cache me jo messages server ke taaze response me nahi hain (admin ne delete / ride purge kiya),
   * unhe hatao. Sirf us window me jo server ne diya (poori list ya latest `limit`).
   */
  private dropStale(fresh: Msg[], limit: number) {
    const serverIds = new Set(fresh.map((m) => m.id));
    const oldest = fresh.length >= limit ? fresh[0]?.created_at : null; // limit se kam aaya = poori history
    const stale = this.messages().filter(
      (m) => !m._pending && !serverIds.has(m.id) && (oldest === null || m.created_at >= oldest)
    );
    if (!stale.length) return;
    for (const m of stale) this.ids.delete(m.id);
    const gone = new Set(stale.map((m) => m.id));
    this.messages.update((l) => l.filter((m) => !gone.has(m.id)));
  }
  private removeMessage(id: string) {
    this.ids.delete(id);
    this.messages.update((l) => l.filter((m) => m.id !== id));
  }

  private readCache(): { me?: any; messages?: Msg[] } | null {
    try {
      const c = JSON.parse(localStorage.getItem('trc_cache_v1') || 'null');
      // doosre user ka cache kabhi na dikhao
      return c && c.uid && c.uid === this.cacheUid() ? c : null;
    } catch { return null; }
  }
  private cacheUid() { return AuthHelper.getToken() || ''; }
  private writeCache() {
    try {
      const uid = this.cacheUid();
      if (!uid) return;
      const messages = this.messages().filter((m) => !m._pending).slice(-60);
      localStorage.setItem('trc_cache_v1', JSON.stringify({ uid, me: this.me(), messages }));
    } catch { /* quota */ }
  }

  async loadLatest(initial = false) {
    try {
      const { messages } = await this.api('/trustridechat/messages?limit=' + (initial ? 100 : 50));
      if (initial) this.hasMore.set(messages.length >= 100);
      if (initial) this.dropStale(messages, 100);
      const n = this.addMessages(messages);
      this.writeCache();
      return n;
    } catch (e: any) {
      if (initial && !e.offline) this.toast(e.message, true);
      return 0;
    }
  }
  async loadOlder() {
    const first = this.messages().find((m) => !m._pending);
    if (!first) return;
    try {
      const { messages } = await this.api('/trustridechat/messages?limit=50&before=' + first.id);
      this.hasMore.set(messages.length >= 50);
      const f = this.feedEl?.nativeElement;
      const prevH = f?.scrollHeight || 0;
      this.addMessages(messages);
      afterNextRender(() => { if (f) f.scrollTop = f.scrollHeight - prevH; }, { injector: this.injector });
    } catch (e: any) { this.toast(e.message, true); }
  }
  async refreshMe() {
    try {
      if (this.meBusy) return;
      this.meBusy = true;
      const me = await this.api('/trustridechat/me').finally(() => { this.meBusy = false; });
      this.lastMe = Date.now();
      // sirf badla ho tab set karo (bekaar re-render / flicker nahi)
      if (JSON.stringify(me) !== JSON.stringify(this.me())) { this.me.set(me); this.writeCache(); }
      this.unread.count.set(me?.is_member ? Number(me.unread) || 0 : 0);
      // naya member bana => socket ko group room me daalne ke liye reconnect
      if (me.is_member && this.socket && !this.socketAsMember) { this.socketAsMember = true; this.joinRoom(); }
      if (!me.is_member) this.socketAsMember = false;
    } catch { /* offline: purani state rehne do */ }
  }

  // ── actions ──
  goLogin() { this.router.navigate(['/login']); }
  async leaveGroup() {
    this.menuOpen.set(false);
    if (!confirm('Leave this group? You will stop receiving messages.')) return;
    try { await this.api('/trustridechat/leave', 'POST'); await this.refreshMe(); this.toast('You left the group'); }
    catch (e: any) { this.toast(e.message, true); }
  }
  async joinGroup() {
    this.menuOpen.set(false);
    try { await this.api('/trustridechat/join', 'POST'); await this.refreshMe(); this.toast('Welcome back!'); }
    catch (e: any) { this.toast(e.message, true); }
  }
  async refresh() {
    this.menuOpen.set(false);
    await this.refreshMe();
    await this.loadLatest();
  }

  setTab(t: 'chats' | 'rides') {
    if (!CHATS_ENABLED && t === 'chats') t = 'rides';
    this.tab.set(t);
    if (t === 'chats') { this.unreadLocal.set(0); this.scrollBottom(); this.markRead(); }
  }

  private scrollBottom() {
    afterNextRender(() => { const f = this.feedEl?.nativeElement; if (f) f.scrollTop = f.scrollHeight; }, { injector: this.injector });
  }
  private nearBottom() {
    const f = this.feedEl?.nativeElement;
    return !f || f.scrollHeight - f.scrollTop - f.clientHeight < 140;
  }
  onFeedScroll() {
    const f = this.feedEl?.nativeElement;
    if (!f) return;
    const dist = f.scrollHeight - f.scrollTop - f.clientHeight;
    this.showJump.set(dist > 220);
    if (dist < 140) this.markRead();
  }
  jumpToBottom() {
    const f = this.feedEl?.nativeElement;
    if (f) f.scrollTop = f.scrollHeight;
    this.showJump.set(false);
    this.markRead();
  }

  markRead() {
    if (!AuthHelper.getToken() || !this.me().is_member || document.hidden || this.tab() !== 'chats') return;
    clearTimeout(this.readTimer);
    this.readTimer = setTimeout(() => {
      // socket chal raha ho to usi se (real-time, HTTP request nahi); warna REST fallback
      if (this.socket?.connected) this.socket.emit('trc:read');
      else this.api('/trustridechat/read', 'POST').catch(() => {});
      this.me.update((m) => ({ ...m, unread: 0 }));
      this.unread.count.set(0);
    }, 500);
  }

  markMentionSeen(id: string) {
    const s = this.seenSig();
    if (s.has(id)) return;
    const next = new Set(s);
    next.add(id);
    this.seenSig.set(next);
    try { localStorage.setItem('trc_mention_seen', JSON.stringify([...next].slice(-SEEN_CAP))); } catch { /* ignore */ }
  }

  async gotoMessage(id: string) {
    if (!CHATS_ENABLED) return;
    if (this.tab() !== 'chats') this.setTab('chats');
    for (let i = 0; i < 10 && !this.ids.has(id) && this.hasMore(); i++) await this.loadOlder();
    setTimeout(() => {
      const el = this.feedEl?.nativeElement.querySelector(`[data-id="${CSS.escape(id)}"]`);
      if (!el) return this.toast('That message is no longer available');
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      this.markMentionSeen(id);
      const target = el.querySelector('.bubble, .bot, .ride') || el;
      target.classList.add('is-flash');
      setTimeout(() => target.classList.remove('is-flash'), 1700);
    }, 40);
  }
  gotoNextMention() { const m = this.unseenMentions()[0]; if (m) this.gotoMessage(m.id); }

  // ── payment screenshot ──
  pickImage() {
    if (!this.me().can_write) return;
    this.fileEl?.nativeElement.click();
  }

  onImagePicked(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // same file dobara chunne par bhi change fire ho
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      return this.toast('Please choose a PNG, JPG or WebP screenshot.', true);
    }
    if (file.size > 5 * 1024 * 1024) {
      return this.toast('Image must be 5 MB or smaller.', true);
    }
    this.clearAttachment();
    this.attachment.set({ file, url: URL.createObjectURL(file) });
    this.inputEl?.nativeElement.focus();
  }

  clearAttachment() {
    const att = this.attachment();
    if (att) URL.revokeObjectURL(att.url);
    this.attachment.set(null);
  }

  /** Server path => poora URL; local preview (blob:) jaisa ka waisa */
  imgSrc(url: string) { return url.startsWith('blob:') ? url : this.API + url; }
  openImage(url: string) { this.lightbox.set(this.imgSrc(url)); }
  closeImage() { this.lightbox.set(null); }

  // ── composer ──
  onInput(ev: Event) {
    this.text.set((ev.target as HTMLTextAreaElement).value);
    this.autoGrow();
    this.onInputForMention();
  }
  onKey(ev: KeyboardEvent) {
    if (ev.key === 'Escape' && this.mentionOpts().length) { ev.preventDefault(); return this.hideMentionPop(); }
    if (ev.key === 'Escape' && this.reply()) { ev.preventDefault(); return this.cancelReply(); }
    if (ev.key === 'Enter' && !ev.shiftKey && window.matchMedia('(pointer: fine)').matches) { ev.preventDefault(); this.send(); }
  }
  private autoGrow() {
    const t = this.inputEl?.nativeElement;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = Math.min(t.scrollHeight, 130) + 'px';
  }

  async send() {
    const me = this.me();
    const input = this.inputEl?.nativeElement;
    const text = this.text().trim();
    const att = this.attachment();
    if ((!text && !att) || !me.can_write) return;
    // Image ke saath caption me tag nahi (sirf text message me)
    const ments = att ? [] : this.pendingMentions.filter((m) => text.includes('@' + m.name));
    const reply = this.reply();
    const cid = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const optimistic = {
      id: cid, client_id: cid, type: 'user', sender_id: me.user_id, sender_name: 'You', text,
      mentions: ments.map((m) => ({ user_id: m.id, name: m.name })), reply, rides: [],
      image_url: att?.url ?? null, // local preview — server reply aane par asli URL
      created_at: new Date().toISOString(), _pending: true,
    };
    this.attachment.set(null); // URL abhi revoke nahi — optimistic bubble use kar raha hai
    this.text.set('');
    if (input) input.value = '';
    this.pendingMentions = [];
    this.cancelReply();
    this.autoGrow();
    this.hideMentionPop();
    this.addMessages([optimistic]);
    this.scrollBottom();
    try {
      let body: any = { text, mentions: ments.map((m) => m.id), client_id: cid, reply_to: reply?.id };
      if (att) {
        body = new FormData();
        body.append('image', att.file);
        if (text) body.append('text', text);
        body.append('client_id', cid);
        if (reply?.id) body.append('reply_to', reply.id);
      }
      const { message } = await this.api('/trustridechat/messages', 'POST', body);
      this.addMessages([message]);
      if (att) URL.revokeObjectURL(att.url);
    } catch (e: any) {
      this.removeMessage(cid);
      if (att) this.attachment.set(att); // retry ke liye image wapas
      this.text.set(text);
      if (input) input.value = text;
      if (reply) this.startReply(reply.id, false);
      this.autoGrow();
      this.toast(e.message, true);
      if (e.status === 401 || e.code === 'LOGIN_REQUIRED') this.goLogin();
      this.refreshMe();
    }
    this.scrollBottom();
  }

  // ── seen by ──
  seenOpen = signal(false);
  seenLoading = signal(false);
  seenList = signal<{ id: string; name: string }[]>([]);
  seenTotal = signal(0);
  private seenSeq = 0;

  // ── likes ──
  sheetMode = signal<'seen' | 'likes'>('seen');
  private likesMsgId = signal<string | null>(null);
  likesList = computed<{ id: string; name: string }[]>(() => {
    const id = this.likesMsgId();
    return id ? this.messages().find((m) => m.id === id)?.likes || [] : [];
  });
  sheetList = computed(() => (this.sheetMode() === 'likes' ? this.likesList() : this.seenList()));

  likedByMe(m: Msg) { const uid = this.me().user_id; return !!uid && (m.likes || []).some((x: any) => x.id === uid); }
  private setLikes(id: string, likes: any[]) {
    this.messages.update((l) => l.map((m) => (m.id === id ? { ...m, likes } : m)));
    this.writeCache();
  }
  async toggleLike(m: Msg) {
    const me = this.me();
    if (m._pending || !me.is_member || !me.user_id) {
      if (!me.logged_in) this.goLogin();
      return;
    }
    // optimistic
    const before: any[] = m.likes || [];
    const mine = this.likedByMe(m);
    const name = (me.name as string) || 'You';
    this.setLikes(m.id, mine ? before.filter((x) => x.id !== me.user_id) : [...before, { id: me.user_id, name }]);
    try {
      const r = await this.api(`/trustridechat/messages/${m.id}/like`, 'POST');
      this.setLikes(m.id, r.likes || []);
    } catch (e: any) {
      this.setLikes(m.id, before);
      this.toast(e.message, true);
    }
  }
  openLikes(m: Msg) {
    this.openActions.set(null);
    this.seenSeq++; // chalti seen request ko ignore karo
    this.seenLoading.set(false);
    this.likesMsgId.set(m.id);
    this.sheetMode.set('likes');
    this.seenOpen.set(true);
  }

  private seenCache = new Map<string, { seen: { id: string; name: string }[]; total: number }>();

  async openSeen(m: Msg) {
    if (m._pending) return;
    this.sheetMode.set('seen');
    const seq = ++this.seenSeq;
    this.openActions.set(null);
    // pichli list turant dikhao (loading nahi), peeche se taaza le aao
    const cached = this.seenCache.get(m.id);
    this.seenList.set(cached?.seen || []);
    this.seenTotal.set(cached?.total || 0);
    this.seenLoading.set(!cached);
    this.seenOpen.set(true);
    try {
      const r = await this.api(`/trustridechat/messages/${m.id}/seen`);
      const entry = { seen: r.seen || [], total: r.total || 0 };
      this.seenCache.set(m.id, entry);
      if (seq !== this.seenSeq) return;
      this.seenList.set(entry.seen);
      this.seenTotal.set(entry.total);
    } catch (e: any) {
      if (seq !== this.seenSeq) return;
      this.seenOpen.set(false);
      this.toast(e.message, true);
    } finally {
      if (seq === this.seenSeq) this.seenLoading.set(false);
    }
  }
  closeSeen() { this.seenSeq++; this.seenOpen.set(false); }

  startReply(id: string, tag = true) {
    const m = this.messages().find((x) => x.id === id);
    if (!m || !this.me().can_write) return;
    this.openActions.set(null);
    this.reply.set({ id: m.id, sender_id: m.sender_id, sender_name: m.sender_name, text: String(m.text || '').slice(0, 160) || (m.image_url || m.image_locked ? '📷 Photo' : '') });
    const input = this.inputEl?.nativeElement;
    if (input && tag && !this.isOwn(m) && m.type === 'user' && m.sender_id && !input.value.includes('@' + m.sender_name)) {
      input.value = `@${m.sender_name} ` + input.value.replace(/^\s+/, '');
      this.text.set(input.value);
      this.pendingMentions.push({ id: m.sender_id, name: m.sender_name });
    }
    input?.focus();
    if (input) input.selectionStart = input.selectionEnd = input.value.length;
    this.autoGrow();
  }
  cancelReply() { this.reply.set(null); }

  async report(id: string) {
    const reason = prompt('Why are you reporting this message? (spam, abuse, other)');
    if (reason === null) return;
    try { const r = await this.api(`/trustridechat/messages/${id}/report`, 'POST', { reason }); this.toast(r.message || 'Reported'); }
    catch (e: any) { this.toast(e.message, true); }
  }

  // ── @mention autocomplete ──
  private mentionQuery() {
    const t = this.inputEl?.nativeElement;
    return t ? t.value.slice(0, t.selectionStart).match(/(?:^|\s)@([^\s@]{0,20})$/) : null;
  }
  hideMentionPop() { clearTimeout(this.mentionTimer); this.mentionSeq++; this.mentionOpts.set([]); }
  onInputForMention() {
    const m = this.mentionQuery();
    if (!m || !this.me().can_write) return this.hideMentionPop();
    clearTimeout(this.mentionTimer);
    const seq = ++this.mentionSeq;
    this.mentionTimer = setTimeout(async () => {
      try {
        const { members } = await this.api('/trustridechat/members?q=' + encodeURIComponent(m[1]));
        if (seq !== this.mentionSeq || !this.mentionQuery()) return;
        this.mentionOpts.set(members || []);
      } catch { this.hideMentionPop(); }
    }, 180);
  }
  pickMention(id: string, name: string) {
    const t = this.inputEl?.nativeElement;
    if (!t) return;
    const pos = t.selectionStart;
    const before = t.value.slice(0, pos).replace(/@([^\s@]{0,20})$/, '@' + name + ' ');
    t.value = before + t.value.slice(pos);
    this.text.set(t.value);
    t.focus();
    t.selectionStart = t.selectionEnd = before.length;
    this.pendingMentions.push({ id, name });
    this.hideMentionPop();
    this.autoGrow();
  }

  onBubbleClick(ev: Event, m: Msg) {
    if ((ev.target as HTMLElement).closest('a, button')) return;
    this.openActions.update((cur) => (cur === m.id ? null : m.id));
  }

  // ── live: socket ──
  private onIncoming(m: Msg) {
    const near = this.nearBottom();
    if (!this.addMessages([m])) return;
    this.writeCache();
    if (near) this.scrollBottom();
    if (!this.isOwn(m) && this.inChatFeed(m)) {
      if (this.tab() !== 'chats' || document.hidden) this.unreadLocal.update((n) => n + 1);
      else if (!near) this.showJump.set(true);
      else this.markRead();
    }
  }
  private startSocket() {
    const token = AuthHelper.getToken();
    if (!token || this.socket || !this.isBrowser) return;
    try {
      const s = io(new URL(this.API, location.origin).origin, {
        path: '/socket.io/', auth: { token, app: 'trc' }, transports: ['websocket', 'polling'], reconnectionDelayMax: 8000,
      });
      this.socket = s;
      this.socketAsMember = !!this.me().is_member;
      // connect => group room join confirm (ack) => tabhi "live"; phir gap ke messages ek baar fetch.
      // Join na ho (member nahi / server error) to live=false rehta hai aur polling fallback chalta hai.
      s.on('connect', () => this.joinRoom());
      s.on('disconnect', () => this.live.set(false));
      s.on('connect_error', () => this.live.set(false));
      s.on('trc:message', (m: Msg) => this.onIncoming(m));
      s.on('trc:message:deleted', ({ id }: any) => {
        this.removeMessage(id);
        this.messages.update((l) => l.map((m) => (m.reply?.id === id ? { ...m, reply: { ...m.reply, text: '', deleted: true } } : m)));
        if (this.reply()?.id === id) this.cancelReply();
      });
      s.on('trc:message:updated', (m: Msg) => {
        if (this.ids.has(m.id) && this.addMessages([m])) this.writeCache();
      });
      s.on('trc:cleared', ({ scope }: any) => {
        const gone = scope === 'rides' ? (m: Msg) => m.rides?.length : (m: Msg) => m.type === 'user' || m.event === 'ride_reply' || m.event === 'bot_reply';
        this.messages().filter(gone).forEach((m) => this.removeMessage(m.id));
        this.unreadLocal.set(0);
        this.me.update((m) => ({ ...m, unread: 0 }));
      });
      s.on('trc:like', ({ id, likes }: any) => { if (this.ids.has(id)) this.setLikes(id, likes || []); });
      s.on('trc:online', ({ online }: any) => this.me.update((m) => ({ ...m, room: { ...m.room, online } })));
      s.on('trc:mention', (m: Msg) => this.onIncoming(m));
    } catch { /* polling chalega */ }
  }
  private joinRoom() {
    const s = this.socket;
    if (!s?.connected) return;
    s.timeout(5000).emit('trc:join', (err: any, res: any) => {
      // err = purana server (trc:join handler nahi) => connected socket ko hi live maano, polling spam nahi
      const ok = err ? !!this.socket?.connected : !!res?.ok;
      this.live.set(ok);
      // sirf RECONNECT par gap ke messages; pehli baar ngOnInit already la chuka hai
      if (ok && this.everConnected) this.loadLatest();
      if (ok) this.everConnected = true;
    });
  }
  private stopSocket() {
    try { this.socket?.close(); } catch { /* ignore */ }
    this.socket = null;
    this.live.set(false);
    this.socketAsMember = false;
  }
}
