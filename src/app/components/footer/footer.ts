import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink, RouterModule } from '@angular/router';
import { AuthHelper } from '../../helpers/auth-helper';
import { environment } from '../../../../environment';

/** Admin panel ka banner jiska placement 'footer' hai. */
interface FooterAd {
  _id: string;
  title: string;
  subtitle?: string;
  button_label?: string;
  button_link?: string;
  image_url?: string | null;
  /** 'full' = admin editor ka banner, poori strip image hi hai */
  layout?: string;
  mobile_image_url?: string | null;
}

@Component({
  selector: 'app-footer',
  imports: [RouterLink,CommonModule, RouterModule],
  templateUrl: './footer.html',
  styleUrl: './footer.css',
})
export class Footer implements OnInit {

  constructor(private router:Router, private http: HttpClient, private cdr: ChangeDetectorRef){}
  currentYear = new Date().getFullYear();

  get isLoggedIn(): boolean {
    return AuthHelper.isLoggedIn();
  }
 
  links = {
    product: [
      { label: 'Home',    route: '/dashboard' },
      { label: 'Create Ride',  route: '/create-ride'    },
      { label: 'My Ride',    route: '/get-ride' },
      { label: 'EV Charging Points', route: '/ev-points' },
      { label: 'List your EV charger', route: '/ev-points/add' },
      { label: 'Testimonials', route: '/testimonials' },
      // { label: 'Analytics',    route: '/analytics' },
    ],
    company: [
      { label: 'About Us',     route: '/about'   },
      { label: 'Blog',         route: '/blog'    },
      { label: 'Careers',      route: '/careers' },
      // { label: 'Press Kit',    route: '/press'   },
    ],
    support: [
      { label: 'Help Center',  route: '/help'    },
      { label: 'Contact Us',   route: '/contact' },
      { label: 'Status',       route: '/status'  },
      { label: 'API Docs',     route: '/docs'    },
    ],
    legal: [
      { label: 'Privacy Policy', route: '/privacy' },
      { label: 'Terms of Service', route: '/terms' },
      { label: 'Cookie Policy', route: '/cookies'  },
    ],
  };
 
  socials = [
    { name: 'Twitter/X', icon: 'x',        href: 'https://twitter.com' },
    { name: 'LinkedIn',  icon: 'linkedin',  href: 'https://linkedin.com' },
    { name: 'GitHub',    icon: 'github',    href: 'https://github.com' },
    { name: 'Discord',   icon: 'discord',   href: 'https://discord.com' },
  ];

  mobileNavItems: { key: string; label: string; route: string; external?: boolean }[] = [
    // Tiffin aur Emergency tabs filhaal website se band — admin panel me pages
    // chaalu hain. Tiffin ki jagah wapas Search aa gaya hai (jaisa pehle tha).
    // Inhe wapas chalu karo to footer.html ka *ngIf bhi dekh lena — logged-out
    // visitor ko sirf pehla public tab dikhta hai.
    // { key: 'tiffin',      label: 'Tiffin',      route: '/tiffin-service' },
    // { key: 'emergency',   label: 'Emergency',   route: '/medical-emergency' },
    { key: 'search',      label: 'Search',      route: '/search-rides' },
    { key: 'publish',     label: 'Publish',     route: '/create-ride' },
    { key: 'rides',       label: 'Your rides',  route: '/get-ride' },
    // One-to-one chat (/chat) band — Chat tab ab TrustRide group chat kholta hai
    // Group Chat tab filhaal band — wapas chahiye to uncomment karo
    { key: 'chat',        label: 'Group Chat',  route: '/group-chat' },
    { key: 'testimonials', label: 'Reviews',    route: '/testimonials' },
    { key: 'profile',     label: 'Profile',     route: '/about-you' },
  ];

  // Footer ad — admin panel ke banners se aata hai. Har banner sirf yahin
  // (footer me) dikhta hai, home page par nahi.
  // Koi active footer ad na ho to kuch nahi dikhta. User arrow se band kare to
  // wahi ad reload par band hi rehta hai; admin naya banner daale to phir khulta hai.
  ad: FooterAd | null = null;
  readonly imageBase = environment.apiUrl;
  adCollapsed = false;
  /** Pehle se band ad par slide-up animation nahi (warna ek pal ke liye jhalakta). */
  adNoIntro = false;
  private readonly closedAdKey = 'footer_ad_closed';

  ngOnInit(): void {
    this.http.get<{ banners: FooterAd[] }>(`${environment.apiUrl}/banners?placement=all`).subscribe({
      next: (res) => {
        // Ek waqt me ek hi sticky ad — sabse naya active wala.
        this.ad = res?.banners?.[0] ?? null;
        this.adCollapsed = this.adNoIntro = !!this.ad && localStorage.getItem(this.closedAdKey) === this.ad._id;
        this.cdr.detectChanges();
      },
      // Ad side element hai — fail ho to chup-chaap kuch mat dikhao.
      error: () => { this.ad = null; },
    });
  }

  get adIsExternal(): boolean {
    return /^https?:\/\//i.test((this.ad?.button_link || '').trim());
  }

  /** Andar ka route Angular router se — bahar ka link <a target=_blank> khud khol deta hai. */
  onAdClick(event: Event): void {
    const link = (this.ad?.button_link || '').trim();
    if (!link) { event.preventDefault(); return; }
    if (this.adIsExternal) return;
    event.preventDefault();
    this.router.navigateByUrl(link.startsWith('/') ? link : `/${link}`);
  }

  toggleAd(): void {
    this.adCollapsed = !this.adCollapsed;
    if (this.adCollapsed && this.ad) localStorage.setItem(this.closedAdKey, this.ad._id);
    else localStorage.removeItem(this.closedAdKey);
  }

  onNavClick(item: any): void {
  if (item.external) {
    window.open(item.route, '_blank');
  } else {
    this.router.navigate([item.route]);
  }
}
}
