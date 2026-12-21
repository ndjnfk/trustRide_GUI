import { Routes } from '@angular/router';
import { adminGuard } from './admin/admin-access';
import { authGuard } from './helpers/auth-guard';

export const routes: Routes = [
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },

  //     {
  //   path: '',

  //   loadComponent: () =>
  //     import('../app/components/dashboard/dashboard')
  //       .then(m => m.Dashboard),
  // },
  {
    path: 'dashboard',
    loadComponent: () => import('../app/components/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'register',
    loadComponent: () => import('../app/components/register/register').then((m) => m.Register),
  },
  {
    path: 'login',
    loadComponent: () => import('../app/components/login/login').then((m) => m.LoginComponent),
  },

  {
    path: 'logout',
    loadComponent: () => import('../app/components/logout/logout').then((m) => m.LogoutComponent),
  },
  {
    path: 'auth/set-security-question',
    loadComponent: () =>
      import('../app/components/security-ques/security-ques').then((m) => m.SecurityQues),
  },
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('../app/components/forget-password/forget-password').then((m) => m.ForgetPassword),
  },
  {
    path: 'wallet',
    loadComponent: () =>
      import('../app/components/wallet-history/wallet-history').then((m) => m.WalletHistory),
  },
  {
    path: 'create-ride',
    loadComponent: () =>
      import('../app/components/create-ride/create-ride').then((m) => m.CreateRide),
  },
  {
    path: 'get-ride',
    loadComponent: () => import('../app/components/my-ride/my-ride').then((m) => m.MyRide),
  },
  // Testimonials — list public, submit sirf login ke baad
  {
    path: 'testimonials',
    loadComponent: () =>
      import('../app/components/testimonials/testimonials').then((m) => m.Testimonials),
  },
  {
    path: 'create-ticket',
    loadComponent: () =>
      import('../app/components/create-ticket/create-ticket').then((m) => m.CreateTicket),
  },
  // EV charging points — directory + route-wise (?ride=<id>), public
  {
    path: 'ev-points',
    loadComponent: () => import('../app/components/ev-points/ev-points').then((m) => m.EvPoints),
  },
  // Host form — bina login, admin verify ke baad live
  {
    path: 'ev-points/add',
    loadComponent: () => import('../app/components/ev-point-form/ev-point-form').then((m) => m.EvPointForm),
  },
  // TrustRide Group Chat — community group + live open rides (trustridechat PWA ka same feature)
  {
    path: 'group-chat',
    canActivate: [authGuard],
    loadComponent: () => import('../app/components/group-chat/group-chat').then((m) => m.GroupChat),
  },
  {
    path: 'chat',
    loadComponent: () =>
      import('../app/components/chat-inbox/chat-inbox').then((m) => m.ChatInbox),
  },
  {
    path: 'chat/:threadId',
    loadComponent: () =>
      import('../app/components/chat-thread/chat-thread').then((m) => m.ChatThread),
  },
  {
    path: 'available-rides',
    loadComponent: () =>
      import('../app/components/available-rides/available-rides').then((m) => m.AvailableRides),
  },
  {
    path: 'get-bookings',
    loadComponent: () =>
      import('../app/components/my-bookings/my-bookings').then((m) => m.MyBookings),
  },
  {
    path: 'profile',
    loadComponent: () => import('../app/components/profile/profile').then((m) => m.Profile),
  },
  {
    path: 'admin/login',
    loadComponent: () => import('../app/admin/admin-login/admin-login').then((m) => m.AdminLogin),
  },
  {
    path: 'admin/dashboard',
    canActivate: [adminGuard],
    data: { permission: 'users' },
    loadComponent: () =>
      import('../app/admin/admin-dashboard/admin-dashboard').then((m) => m.AdminDashboard),
  },
  {
    path: 'admin/rides',
    canActivate: [adminGuard],
    data: { permission: 'rides' },
    loadComponent: () => import('../app/admin/rides/rides').then((m) => m.Rides),
  },
  {
    path: 'admin/ride-clicks',
    canActivate: [adminGuard],
    data: { permission: 'ride_clicks' },
    loadComponent: () =>
      import('../app/admin/ride-clicks/ride-clicks').then((m) => m.RideClicks),
  },
  {
    path: 'admin/user-reviews/:userId',
    canActivate: [adminGuard],
    data: { permission: 'users' },
    loadComponent: () =>
      import('../app/admin/user-reviews/user-reviews').then((m) => m.UserReviews),
  },
  {
    path: 'admin/blabla-rides',
    canActivate: [adminGuard],
    data: { permission: 'super' },
    loadComponent: () =>
      import('../app/admin/blabla-rides/blabla-rides').then((m) => m.BlablaRides),
  },
  {
    path: 'admin/categories',
    canActivate: [adminGuard],
    data: { permission: 'super' },
    loadComponent: () =>
      import('../app/admin/categories/categories').then((m) => m.Categories),
  },
  {
    path: 'admin/products',
    canActivate: [adminGuard],
    data: { permission: 'super' },
    loadComponent: () =>
      import('../app/admin/products/products').then((m) => m.Products),
  },
  {
    path: 'admin/orders',
    canActivate: [adminGuard],
    data: { permission: 'super' },
    loadComponent: () =>
      import('../app/admin/orders/orders').then((m) => m.Orders),
  },
  {
    path: 'admin/prescriptions',
    canActivate: [adminGuard],
    data: { permission: 'super' },
    loadComponent: () =>
      import('../app/admin/prescriptions/prescriptions').then((m) => m.Prescriptions),
  },
  {
    path: 'admin/medical-emergency',
    canActivate: [adminGuard],
    data: { permission: 'super' },
    loadComponent: () =>
      import('../app/admin/medical-emergency/medical-emergency').then((m) => m.MedicalEmergency),
  },
  {
    path: 'admin/tiffin-service',
    canActivate: [adminGuard],
    data: { permission: 'super' },
    loadComponent: () =>
      import('../app/admin/tiffin-service/tiffin-service').then((m) => m.AdminTiffinService),
  },
  {
    path: 'admin/transactions',
    canActivate: [adminGuard],
    data: { permission: 'transactions' },
    loadComponent: () =>
      import('../app/admin/transactions/transactions').then((m) => m.Transactions),
  },
  {
    path: 'admin/admin-access',
    canActivate: [adminGuard],
    data: { permission: 'super' },
    loadComponent: () =>
      import('../app/admin/admin-access-page/admin-access-page').then((m) => m.AdminAccessPage),
  },
  {
    path: 'admin/payment-qr',
    canActivate: [adminGuard],
    data: { permission: 'payment_qr' },
    loadComponent: () =>
      import('../app/admin/payment-qr/payment-qr').then((m) => m.PaymentQr),
  },
  {
    path: 'admin/banners',
    canActivate: [adminGuard],
    data: { permission: 'banners' },
    loadComponent: () =>
      import('../app/admin/banners/banners').then((m) => m.AdminBanners),
  },
  {
    path: 'admin/jobs',
    canActivate: [adminGuard],
    data: { permission: 'jobs' },
    loadComponent: () =>
      import('../app/admin/jobs/jobs').then((m) => m.AdminJobs),
  },
  {
    path: 'admin/locations',
    canActivate: [adminGuard],
    data: { permission: 'locations' },
    loadComponent: () =>
      import('../app/admin/locations/locations').then((m) => m.AdminLocations),
  },
  {
    path: 'admin/ev-points',
    canActivate: [adminGuard],
    data: { permission: 'ev_points' },
    loadComponent: () => import('../app/admin/ev-points/ev-points').then((m) => m.AdminEvPoints),
  },
  {
    path: 'admin/ride-pricing',
    canActivate: [adminGuard],
    data: { permission: 'ride_pricing' },
    loadComponent: () =>
      import('../app/admin/ride-pricing/ride-pricing').then((m) => m.RidePricing),
  },
  {
    path: 'admin/registration-limit',
    canActivate: [adminGuard],
    data: { permission: 'registration_limit' },
    loadComponent: () =>
      import('../app/admin/registration-limit/registration-limit').then((m) => m.RegistrationLimit),
  },
  {
    path: 'admin/trustride-group',
    canActivate: [adminGuard],
    data: { permission: 'trustride_group' },
    loadComponent: () =>
      import('../app/admin/trustride-group/trustride-group').then((m) => m.TrustRideGroup),
  },
  {
    path: 'admin/testimonials',
    canActivate: [adminGuard],
    data: { permission: 'testimonials' },
    loadComponent: () =>
      import('../app/admin/testimonials/testimonials').then((m) => m.AdminTestimonials),
  },
  {
    path: 'admin/reset-security',
    canActivate: [adminGuard],
    data: { permission: 'reset_security' },
    loadComponent: () =>
      import('../app/admin/reset-security/reset-security').then((m) => m.ResetSecurity),
  },
  // ── Shopkeeper panel — FILHAAL BAND ─────────────────────────────
  // Marketplace poora admin-managed hai. Components src/app/shopkeeper/ me
  // maujood hain — wapas chalu karne ke liye niche ke routes uncomment karo
  // aur backend ka /shop route group bhi.
  /*
  {
    path: 'shop/register',
    loadComponent: () =>
      import('../app/shopkeeper/register/register').then((m) => m.ShopRegister),
  },
  {
    path: 'shop/login',
    loadComponent: () =>
      import('../app/shopkeeper/login/login').then((m) => m.ShopLogin),
  },
  {
    path: 'shop/dashboard',
    loadComponent: () =>
      import('../app/shopkeeper/dashboard/dashboard').then((m) => m.ShopDashboard),
  },
  {
    path: 'shop/settings',
    loadComponent: () =>
      import('../app/shopkeeper/settings/settings').then((m) => m.ShopSettings),
  },
  {
    path: 'shop/products',
    loadComponent: () =>
      import('../app/shopkeeper/products/products').then((m) => m.ShopProducts),
  },
  {
    path: 'shop/categories',
    loadComponent: () =>
      import('../app/shopkeeper/categories/categories').then((m) => m.ShopCategories),
  },
  {
    path: 'shop/services',
    loadComponent: () =>
      import('../app/shopkeeper/services/services').then((m) => m.ShopServices),
  },
  {
    path: 'shop/service-bookings',
    loadComponent: () =>
      import('../app/shopkeeper/service-bookings/service-bookings').then((m) => m.ShopServiceBookings),
  },
  {
    path: 'shop/orders',
    loadComponent: () =>
      import('../app/shopkeeper/orders/orders').then((m) => m.ShopOrders),
  },
  {
    path: 'shop/prescriptions',
    loadComponent: () =>
      import('../app/shopkeeper/prescriptions/prescriptions').then((m) => m.ShopPrescriptions),
  },
  {
    path: 'shop/doctors',
    loadComponent: () =>
      import('../app/shopkeeper/doctors/doctors').then((m) => m.ShopDoctors),
  },
  {
    path: 'shop/appointments',
    loadComponent: () =>
      import('../app/shopkeeper/appointments/appointments').then((m) => m.ShopAppointments),
  },
  {
    path: 'shop/reviews',
    loadComponent: () =>
      import('../app/shopkeeper/reviews/reviews').then((m) => m.ShopReviews),
  },
  */
  // ── Marketplace / Products / Tiffin / Medical Emergency — FILHAAL BAND ──
  // Website par ye pages abhi show nahi karne. Components
  // src/app/marketplace-components/ me maujood hain aur admin panel ke
  // pages (/admin/products, /admin/categories, /admin/orders,
  // /admin/medical-emergency, /admin/tiffin-service) jaise the waise chaalu
  // hain. Wapas chalu karne ke liye niche ke routes uncomment karo aur
  // header/footer ke links bhi (header.html, header.ts, footer.html, footer.ts).
  //   {
  //     path: 'marketplace/doctor/:doctorId',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/doctor-detail/doctor-detail').then((m) => m.DoctorDetail),
  //   },
  //   // Services / Appointments ke track pages — filhaal band, sirf Products
  //   // category chalu hai. Order tracking /marketplace/orders par hoti hai.
  //   /*
  //   {
  //     path: 'marketplace/appointments',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/track-appointments/track-appointments').then((m) => m.TrackAppointments),
  //   },
  //   {
  //     path: 'track-services',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/track-services/track-services').then((m) => m.TrackServices),
  //   },
  //   */
  //   {
  //     path: 'marketplace',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/marketplace-home/marketplace-home').then(
  //         (m) => m.MarketplaceHome
  //       ),
  //   },
  //   {
  //     path: 'marketplace/shops/:type',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/shops-list/shops-list').then((m) => m.ShopsList),
  //   },
  //   {
  //     path: 'marketplace/shop/:shopId',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/shop-detail/shop-detail').then((m) => m.ShopDetail),
  //   },
  //   {
  //     path: 'marketplace/service/:serviceId',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/service-detail/service-detail').then((m) => m.ServiceDetail),
  //   },
  //   {
  //     path: 'marketplace/product-item/:productId',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/shop-product-detail/shop-product-detail').then((m) => m.ShopProductDetail),
  //   },
  //   // Marketplace ka main page — saare products ek grid me, category sirf filter.
  //   {
  //     path: 'marketplace/products',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/products-list/products-list').then(
  //         (m) => m.ProductsList
  //       ),
  //   },
  //   {
  //     path: 'marketplace/categories',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/categories/categories').then(
  //         (m) => m.MarketplaceCategories
  //       ),
  //   },
  //   {
  //     path: 'marketplace/medical-store',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/medical-store/medical-store').then(
  //         (m) => m.MedicalStore
  //       ),
  //   },
  //   {
  //     path: 'marketplace/category/:categoryId',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/category-products/category-products').then(
  //         (m) => m.CategoryProducts
  //       ),
  //   },
  //   {
  //     path: 'marketplace/product/:productId',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/product-detail/product-detail').then(
  //         (m) => m.ProductDetail
  //       ),
  //   },
  //   {
  //     path: 'marketplace/cart',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/cart/cart').then((m) => m.Cart),
  //   },
  //   {
  //     path: 'marketplace/checkout',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/checkout/checkout').then((m) => m.Checkout),
  //   },
  //   {
  //     path: 'marketplace/orders',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/my-orders/my-orders').then((m) => m.MyOrders),
  //   },
  // 
  //   // Admin-curated pharmacy contacts — public by design, koi login nahi chahiye.
  //   {
  //     path: 'medical-emergency',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/medical-emergency/medical-emergency').then(
  //         (m) => m.MedicalEmergency
  //       ),
  //   },
  // 
  //   // Admin-curated tiffin services — Medical Emergency ka hi jaddha, order
  //   // WhatsApp par jaata hai.
  //   {
  //     path: 'tiffin-service',
  //     loadComponent: () =>
  //       import('../app/marketplace-components/tiffin-service/tiffin-service').then(
  //         (m) => m.TiffinService
  //       ),
  //   },

  { path: 'about', loadComponent: () => import('../app/components/about/about').then((m) => m.About) },
  {
    path: 'search-rides',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../app/components/search-rides/search-rides').then((m) => m.SearchRides),
  },
  // Public ride lists — no auth by design, sirf dekhne ke liye.
  {
    path: 'trustride-rides',
    loadComponent: () =>
      import('../app/components/trustride-rides/trustride-rides').then((m) => m.TrustrideRidesPage),
  },
  // Home page ke route cards — wahi list page, par route URL se lock rehta hai.
  // :route = 'saharanpur-gurgaon' | 'gurgaon-saharanpur' (login zaroori).
  {
    path: 'rides/:route',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../app/components/trustride-rides/trustride-rides').then((m) => m.TrustrideRidesPage),
  },
  // BlaBla routes filhaal band — site se BlaBla option hata diya gaya hai.
  // {
  //   path: 'blabla-rides',
  //   loadComponent: () =>
  //     import('../app/components/blabla-rides/blabla-rides').then((m) => m.BlablaRidesPage),
  // },
  // // User panel se BlaBla ride publish karne ka form — verification backend karta hai.
  // {
  //   path: 'create-blabla-ride',
  //   loadComponent: () =>
  //     import('../app/components/create-blabla-ride/create-blabla-ride').then(
  //       (m) => m.CreateBlablaRide
  //     ),
  // },
   {
    path: 'rating-show',
    loadComponent: () =>
      import('../app/components/rating/rating').then((m) => m.Rating),
  },
   {
    path: 'review',
    loadComponent: () =>
      import('../app/components/review/review').then((m) => m.Review),
  },
   {
    path: 'company-members',
    loadComponent: () =>
      import('../app/components/company-members/company-members').then((m) => m.CompanyMembers),
  },
  {
    path: 'about-you',
    loadComponent: () =>
      import('../app/components/about-you/about-you').then((m) => m.AboutYou),
  },
  // Jobs / careers page — public, koi login nahi chahiye.
  {
    path: 'careers',
    loadComponent: () =>
      import('../app/components/careers/careers').then((m) => m.Careers),
  },
  // 'careers/post' aur 'careers/mine' ko ':id' se pehle rakhna — warna wo id ban jaate.
  {
    path: 'careers/post',
    loadComponent: () =>
      import('../app/components/post-job/post-job').then((m) => m.PostJob),
  },
  {
    path: 'careers/mine',
    loadComponent: () =>
      import('../app/components/my-jobs/my-jobs').then((m) => m.MyJobs),
  },
  // Apni posting ka edit — wahi form, backend sirf owner ko allow karta hai.
  {
    path: 'careers/:id/edit',
    loadComponent: () =>
      import('../app/components/post-job/post-job').then((m) => m.PostJob),
  },
  {
    path: 'careers/:id',
    loadComponent: () =>
      import('../app/components/job-detail/job-detail').then((m) => m.JobDetail),
  },
  {
    path: 'my-profile',
    loadComponent: () =>
      import('../app/components/my-profile/my-profile').then((m) => m.MyProfile),
  },
  {
    path: 'cancellation-details/:userId',
    loadComponent: () =>
      import('../app/components/cancellation-details/cancellation-details').then((m) => m.CancellationDetails),
  },
   {
    path: 'review/:ride_id',
    loadComponent: () =>
      import('../app/components/review/review').then((m) => m.Review),
  },
  {
    path: 'edit-profile',
    loadComponent: () =>
      import('../app/components/edit-profile/edit-profile').then((m) => m.EditProfile),
  },
   {
    path: 'auto-generated',
    loadComponent: () =>
      import('../app/components/autogenerated-rides-update/autogenerated-rides-update').then((m) => m.AutogeneratedRidesUpdate),
  },
  {
    path: 'user-matched',
    loadComponent: () =>
      import('../app/components/users-matched-preferences/users-matched-preferences').then((m) => m.UsersMatchedPreferences),
  },
  // Shareable link — ride id in the URL so the page can be opened by anyone
  {
    path: 'ride-detail/:rideId',
    loadComponent: () =>
      import('../app/components/one-ride-details/one-ride-details').then((m) => m.OneRideDetails),
  },
  // Live ride tracking — driver / confirmed passenger (login), aur parents ka share link (bina login)
  {
    path: 'live-tracking/:rideId',
    loadComponent: () =>
      import('../app/components/live-tracking/live-tracking').then((m) => m.LiveTracking),
  },
  {
    path: 'track/:token',
    loadComponent: () =>
      import('../app/components/live-tracking/live-tracking').then((m) => m.LiveTracking),
  },
  // Backward compatible — in-app navigation that still passes the id via history.state
  {
    path: 'ride-detail',
    loadComponent: () =>
      import('../app/components/one-ride-details/one-ride-details').then((m) => m.OneRideDetails),
  },
];
