import { Component, Injector, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { SwUpdate } from '@angular/service-worker';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterOutlet,
  RouterLink,
} from '@angular/router';
import { Header } from './components/header/header';
import { Footer } from './components/footer/footer';
import { TestimonialPopup } from './components/testimonial-popup/testimonial-popup';
import { LoaderServices } from './services/loader-services';
import { AppModeService } from './services/app-mode';
import { AsyncPipe } from '@angular/common';
import { filter } from 'rxjs/operators'
import { HealthComponent } from './components/health/health';
import { Charts } from './components/charts/charts';
import { Seo } from './seo/seo';
import { GroupChatUnread } from './services/group-chat-unread';
import { CartFab } from './marketplace-components/cart-fab/cart-fab';
import { AuthHelper } from './helpers/auth-helper';


@Component({
  selector: 'app-root',
    imports: [CommonModule,AsyncPipe, RouterOutlet, RouterLink, Header,Footer,CartFab,TestimonialPopup],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('realtime-app');
 isAdminRoute = true
 isMarketplaceRoute = false
 isChatThreadRoute = false
 isGroupChatRoute = false
  // Signal copy of isAdminRoute — body class effect ke liye (admin panel par
  // limited mode kabhi apply nahi hota, chahe admin ka user account locked ho).
  private readonly adminRoute = signal(true)

  private router = inject(Router);
  protected loader = inject(LoaderServices);
  private seo = inject(Seo);
  private appMode = inject(AppModeService);
  private platformId = inject(PLATFORM_ID);
  private injector = inject(Injector);
  protected groupUnread = inject(GroupChatUnread);
  private swUpdate = inject(SwUpdate, { optional: true });

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;

    this.groupUnread.start();
    this.applyNewDeploys();
    this.resumeLiveTracking();
    this.syncPushNotifications();

    // Locked user → <body class="rp-cmp"> → styles.css page ke action
    // buttons faded + unclickable kar deta hai. Header/footer/nav links chalte rahte hain.
    effect(() => {
      const on = this.appMode.limited() && !this.adminRoute();
      document.body.classList.toggle(AppModeService.BODY_CLASS, on);
    });

    // Group chat chunk pehle se download kar lo (idle me) — khulte hi turant dikhe, loader ki zaroorat nahi
    const idle = (window as any).requestIdleCallback || ((fn: () => void) => setTimeout(fn, 2500));
    idle(() => { import('./components/group-chat/group-chat').catch(() => {}); });

    // Router loader: /group-chat par nahi (wahan page apna cache turant dikhata hai).
    // navLoader flag — jo show nahi hua uska hide() dusre pending request ka count na ghataye.
    let navLoader = false;
    this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        if (navLoader) { this.loader.hide(); navLoader = false; }
        if (!event.url.startsWith('/group-chat')) { this.loader.show(); navLoader = true; }
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        if (navLoader) { this.loader.hide(); navLoader = false; }
      }
    });
  }

  /**
   * Deploy ke baad service worker pehli baar purana cached app hi dikhata hai,
   * aur purana code naye banner ko ajeeb tareeke se dikhata hai. Naya version
   * download hote hi reload: app khulte waqt turant, baad me agle page change
   * par (taaki bharta hua form beech me na ud jaaye).
   */
  private applyNewDeploys(): void {
    const sw = this.swUpdate;
    if (!sw?.isEnabled) return;

    const startedAt = Date.now();
    let pending = false;

    sw.versionUpdates.subscribe((event) => {
      if (event.type !== 'VERSION_READY') return;
      if (Date.now() - startedAt < 10000) document.location.reload();
      else pending = true;
    });

    this.router.events.subscribe((event) => {
      if (pending && event instanceof NavigationEnd) document.location.reload();
    });

    // Tab wapas khulne par bhi naya deploy check karo
    const check = () => sw.checkForUpdate().catch(() => {});
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
    check();
  }

  /**
   * Driver location share kar raha tha aur app band ho gayi — khulte hi wapas chalu.
   * Service + Snackbar lazy import — socket.io/GPS/Material snackbar ka code har
   * page ke initial bundle me na aaye. 'live_tracking_ride' = TrackingService ka RESUME_KEY.
   */
  private async resumeLiveTracking(): Promise<void> {
    try {
      if (!localStorage.getItem('live_tracking_ride')) return;
    } catch {
      return;
    }
    const { TrackingService } = await import('./services/tracking-service');
    const resumed = await this.injector.get(TrackingService).resumeIfNeeded();
    if (!resumed) return;
    const { Snackbar } = await import('./services/snackbar');
    this.injector.get(Snackbar).success('Live location sharing resumed');
  }

  /**
   * Browser push: logged-in user ne profile me notifications ON ki hon to app
   * khulte hi FCM token refresh + foreground listener. Lazy import — firebase
   * ka code initial bundle me nahi aata. Fail ho to chup-chaap ignore.
   */
  private async syncPushNotifications(): Promise<void> {
    try {
      const { PushNotificationService } = await import('./services/push-notification');
      await this.injector.get(PushNotificationService).syncOnStartup();
    } catch {
      /* optional feature */
    }
  }

isLoggedIn(): boolean {
  return AuthHelper.isLoggedIn();
}

ngOnInit() {
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: NavigationEnd) => {
        const url = event.urlAfterRedirects
        this.seo.apply(url)
        this.isAdminRoute = url.startsWith('/admin')
        this.adminRoute.set(this.isAdminRoute)
        this.isMarketplaceRoute = url.startsWith('/marketplace')
        // A single chat conversation (/chat/:threadId) has its own composer send
        // button; hide the floating assistant here so the two don't overlap on mobile.
        this.isChatThreadRoute = url.startsWith('/chat/')
        this.isGroupChatRoute = url.startsWith('/group-chat')
      })

    // Push notification click — firebase-messaging-sw.js alag scope par hai, tab ko
    // navigate nahi kar sakta, isliye message bhejta hai; yahan router se us page par.
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
        const d = e.data
        if (d?.type === 'push:navigate' && typeof d.url === 'string' && d.url.startsWith('/')) {
          // ride-detail page snapshot se rideId padhta hai — ek ride se doosri par
          // seedha jaane par component reuse hota (purani ride dikhti). Pehle hato.
          if (this.router.url.startsWith('/ride-detail') && d.url.startsWith('/ride-detail')) {
            this.router.navigateByUrl('/', { skipLocationChange: true })
              .then(() => this.router.navigateByUrl(d.url))
          } else {
            this.router.navigateByUrl(d.url)
          }
        }
      })
      navigator.serviceWorker.startMessages?.()
    }
  }

}
