import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthHelper } from './auth-helper';

/**
 * User login guard. Bina login ke page khole to seedha /login par bhejo,
 * aur ?returnUrl= ke saath — taaki login ke baad wahi page khul jaye.
 * Sirf UX hai; asli rok backend lagata hai.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  if (AuthHelper.isLoggedIn()) return true;

  return inject(Router).createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url },
  });
};
