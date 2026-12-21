import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminSessionHelper } from '../helpers/admin-session-helper';

/**
 * Admin panel ke tabs. `key` backend ki AdminPermissions.ts se match hona chahiye.
 * Sidebar aur landing page yahin se chalte hain.
 */
export const ADMIN_TABS: { key: string; label: string; route: string }[] = [
  { key: 'users', label: 'Users', route: '/admin/dashboard' },
  { key: 'rides', label: 'Rides', route: '/admin/rides' },
  { key: 'ride_clicks', label: 'Ride Clicks', route: '/admin/ride-clicks' },
  { key: 'transactions', label: 'Transactions', route: '/admin/transactions' },
  { key: 'payment_qr', label: 'Payment QR', route: '/admin/payment-qr' },
  { key: 'banners', label: 'Banners & Ads', route: '/admin/banners' },
  { key: 'jobs', label: 'Job Openings', route: '/admin/jobs' },
  { key: 'locations', label: 'Locations', route: '/admin/locations' },
  { key: 'ev_points', label: 'EV Charging Points', route: '/admin/ev-points' },
  { key: 'ride_pricing', label: 'Ride Pricing', route: '/admin/ride-pricing' },
  { key: 'registration_limit', label: 'Registration Limit', route: '/admin/registration-limit' },
  { key: 'trustride_group', label: 'TrustRide Group', route: '/admin/trustride-group' },
  { key: 'testimonials', label: 'Testimonials', route: '/admin/testimonials' },
  { key: 'reset_security', label: 'Reset Security', route: '/admin/reset-security' },
];

/** Login ke baad / permission na hone par kahan bhejna hai — pehla tab jo is admin ko mila ho. */
export function firstAllowedAdminRoute(): string {
  if (AdminSessionHelper.isSuperAdmin()) return '/admin/dashboard';
  const tab = ADMIN_TABS.find((t) => AdminSessionHelper.can(t.key));
  return tab ? tab.route : '/admin/login';
}

/**
 * Route guard. Route par `data: { permission: '<key>' }` do — ya 'super' (sirf super admin).
 * Bina data ke sirf login check hota hai. Asli rok backend lagata hai (403) — ye sirf UX hai.
 */
export const adminGuard: CanActivateFn = (route) => {
  const router = inject(Router);

  if (!AdminSessionHelper.isAdminLoggedIn() || !AdminSessionHelper.getAdminUser()) {
    return router.createUrlTree(['/admin/login']);
  }

  const need = route.data?.['permission'] as string | undefined;
  if (!need) return true;

  const allowed = need === 'super' ? AdminSessionHelper.isSuperAdmin() : AdminSessionHelper.can(need);
  if (allowed) return true;

  return router.createUrlTree([firstAllowedAdminRoute()]);
};
