import { Injectable } from '@angular/core';
import { environment } from '../../../environment';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, Observable, tap, throwError } from 'rxjs';
import { AdminSessionHelper } from '../helpers/admin-session-helper';
import { AuthHelper } from '../helpers/auth-helper';

export interface AdminLoginPayload {
  email: string;
  password: string;
}
 
export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
  /** true = super admin (pura access) */
  is_super?: boolean;
  role_name?: string | null;
  permissions?: string[];
}
 
export interface AdminLoginResponse {
  success: boolean;
  message: string;
  data: {
    token: string;
    user: AdminUser;
  };
}
export interface ProfessionalVerification {
  _id: string;
  company_name: string;
  job_title: string;
  work_email: string;
  linkedin_url: string;
  id_card_url: string;
  verification_status: string;
}
 
export interface User {
  _id: string;
  fullName: string;
  gender: string;
  userEmail: string;
  phoneNumber: string;
  userCode: number;
  status: string;
  role?: string;
  companyName:string,
  companyEmail:string,
  referredBy?: string;
  verificationStatus: string;
  // Admin lock — user login karega, sab dekhega, par koi action nahi chala payega
  isLocked?: boolean;
  professionalVerification: ProfessionalVerification | null;
  created_at?: string;
}
 
export interface AllUsersResponse {
  success: boolean;
  total: number;
  data: User[];
}
 
export interface UpdateVerificationRequest {
  user_id: string;
  verification_status: 'verified' | 'pending' | 'rejected';
}
 
export interface UpdateVerificationResponse {
  success: boolean;
  message: string;
  data: {
    userUpdated: boolean;
    verificationUpdated: boolean;
  };
}

export interface UpdateUserRoleRequest {
  user_id: string;
  role: 'rider' | 'passenger' | 'both' | 'admin';
}

export interface UpdateUserRoleResponse {
  success: boolean;
  message: string;
}

export interface SetUserLockRequest {
  user_id: string;
  locked: boolean;
}

export interface SetUserLockResponse {
  success: boolean;
  message: string;
  data?: { user_id: string; locked: boolean };
}

export interface BounceCheckResponse {
  success: boolean;
  message: string;
  details: {
    format: boolean;
    mx: boolean;
    smtp: boolean;
    bounce_checked: boolean;
  };
}

// A BlaBla ride as the admin fills it in — date/time stay as plain strings so
// the value the admin typed is the value that gets stored (no timezone shift).
export interface BlablaRidePayload {
  source: string;
  destination: string;
  ride_date: string;   // YYYY-MM-DD
  ride_time: string;   // HH:mm (24h)
  url: string;
  rider_name: string;
}

// A pharmacy card on the public "Medical Emergency" page. Admin ise haath se
// bharta hai — card par sirf naam, WhatsApp number aur address dikhta hai.
export interface MedicalEmergencyPayload {
  shop_name: string;
  city: string;              // base city — MEDICAL_EMERGENCY_CITIES me se ek
  whatsapp_number: string;   // 10-digit Indian mobile
  address: string;
  open_time?: string;        // HH:mm (24h), '' = timing hata do
  close_time?: string;       // HH:mm (24h)
  is_active?: boolean;
}

// A tiffin card on the public "Tiffin Service" page. Shape MedicalEmergencyPayload
// jaisa hi hai — bas ek optional rate extra, kyunki tiffin choose karne me
// price sabse pehla sawaal hota hai.
export interface TiffinServicePayload {
  shop_name: string;
  city: string;                     // base city — TIFFIN_SERVICE_CITIES me se ek
  whatsapp_number: string;          // 10-digit Indian mobile
  address: string;
  price_per_tiffin?: number | null; // null = rate hata do
  // Teeno meal windows optional — HH:mm (24h), '' = wo meal ka timing hata do.
  // Har meal ka start aur end dono saath bharein ya dono khaali.
  breakfast_start?: string;
  breakfast_end?: string;
  lunch_start?: string;
  lunch_end?: string;
  dinner_start?: string;
  dinner_end?: string;
  is_active?: boolean;
}


// Admin-controlled signup cap. `enabled: false` = unlimited registrations.
export interface RegistrationLimitData {
  enabled: boolean;
  limit: number;
  registeredUsers: number;
  remaining: number | null;   // null jab cap band ho
  isFull: boolean;
  alreadyOverLimit?: boolean;
  updated_at?: string | null;
  updated_by?: string | null;
}

export interface RegistrationLimitResponse {
  success: boolean;
  message?: string;
  data: RegistrationLimitData;
}

// ── TrustRide Chat group (admin) ───────────────────────────────────
export type TrcMemberStatus = 'active' | 'removed' | 'left' | 'unverified';
export interface TrcMember {
  user_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  verified: boolean;
  status: TrcMemberStatus;
  reason: string | null;
  joined_at: string | null;
  updated_at: string | null;
  muted_seconds: number;
}
export interface TrcMembersResponse {
  success: boolean;
  members: TrcMember[];
  counts: Record<TrcMemberStatus, number>;
}

// ── Ride pricing ────────────────────────────────────────────────────
// Price/seat = (distance ÷ mileage × fuel price) ÷ seats
//             + (toll plaza × toll_per_plaza) ÷ toll_sharing_seats,
// ₹10 me round; rider ±rider_adjust kar sakta hai. TrustRide fee alag (PlatformFee*).
export interface RidePricingSettings {
  fuel_price_per_litre: number;
  mileage_kmpl: number;
  cost_sharing_seats: number;
  rider_adjust: number;
  toll_per_plaza: number;
  toll_sharing_seats: number;
  updated_at?: string | null;
  updated_by?: string | null;
}

export interface RidePricingResponse {
  success: boolean;
  message?: string;
  data: RidePricingSettings;
  limits: Record<keyof Omit<RidePricingSettings, 'updated_at' | 'updated_by'>, { min: number; max: number }>;
}

// ── TrustRide service fee — sirf dikhti hai, ride price me nahi judti ──
export interface PlatformFeeSettings {
  fee_per_seat: number;
  updated_at?: string | null;
  updated_by?: string | null;
}

export interface PlatformFeeResponse {
  success: boolean;
  message?: string;
  data: PlatformFeeSettings;
  limits: { fee_per_seat: { min: number; max: number } };
}

// ── Locations ───────────────────────────────────────────────────────
// Master cities (admin jod sakta hai) aur unke andar areas. `is_active: false` =
// search/publish ke dropdown se hidden.
// Map point — 'admin' = haath se set, 'geocoded' = naam se OpenStreetMap ne dhoondha
export interface AdminLocationCoords {
  lat?: number | null;
  lng?: number | null;
  coords_source?: 'admin' | 'geocoded' | null;
}

export interface AdminLocationArea extends AdminLocationCoords {
  id: string;
  name: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AdminLocationCity extends AdminLocationCoords {
  _id: string;          // city key = lowercase naam — 'gurgaon', 'new delhi'
  name: string;
  is_active: boolean;   // false = poori city search/publish se hidden
  sort_order: number;
  areas: AdminLocationArea[];
}

export interface AdminLocationsResponse {
  success: boolean;
  cities: AdminLocationCity[];
}

// ── Ride clicks ─────────────────────────────────────────────────────
// Ek viewer ne ek ride par kitne click kiye. `name` logged-in user ka asli
// naam hota hai, guest ke liye server-assigned label — guest1, guest2…
export interface RideClickViewer {
  // Delete ka address — `user:<id>` ya `guest:<deviceId>`.
  viewer_key: string;
  name: string;
  type: 'user' | 'guest';
  clicks: number;
  last_click_at?: string | null;
}

// Ek ride ka total + uske andar ka viewer-wise breakdown (dropdown me khulta hai).
export interface RideClickRow {
  ride_id: string;
  from: string;
  to: string;
  departure_time: string | null;
  driver_name: string;
  ride_exists: boolean;
  total_clicks: number;
  last_click_at: string | null;
  viewers: RideClickViewer[];
}

export interface RideClicksResponse {
  success: boolean;
  summary: {
    total_clicks: number;
    total_rides: number;
    total_viewers: number;
    guest_clicks: number;
    user_clicks: number;
  };
  rides: RideClickRow[];
  viewers: (RideClickViewer & { rides: number })[];
}

export interface RideClickDeleteResponse {
  success: boolean;
  deleted: number;
  message?: string;
}
@Injectable({
  providedIn: 'root',
})
export class Adminservice {


private readonly API_URL = environment.apiUrl; 
  private readonly TOKEN_KEY = 'admin_token';
  private readonly USER_KEY = 'admin_user';
 
  constructor(private http: HttpClient, private router: Router) {}
 
  login(payload: AdminLoginPayload): Observable<AdminLoginResponse> {
    return this.http
      .post<AdminLoginResponse>(`${this.API_URL}/admin/login`, payload)
      .pipe(
        tap((res) => {
          if (res.success) {
             AdminSessionHelper.setAdminToken(res.data.token)
             // Role + tab permissions — sidebar aur route guard isi se chalte hain
             AdminSessionHelper.setAdminUser({
               id: res.data.user.id,
               name: res.data.user.name,
               email: res.data.user.email,
               role: res.data.user.role,
               is_super: res.data.user.is_super === true,
               role_name: res.data.user.role_name ?? null,
               permissions: res.data.user.permissions ?? [],
             })
          }
        }),
        catchError(this.handleError)
      );
  }
 
  logout(): Observable<any> {
  const token = AdminSessionHelper.getAdminToken();

  return this.http.post(`${this.API_URL}/admin/logout`, {}, {
    headers: { Authorization: `Bearer ${token}` }
  }).pipe(
    tap(() => {
      AdminSessionHelper.clearAdminToken();
      this.router.navigate(['/admin/login']);
    }),
    catchError((err) => {
      AdminSessionHelper.clearAdminToken();
      this.router.navigate(['/admin/login']);
      return throwError(() => err);
    })
  );
}
 
  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }
 
  getUser(): AdminUser | null {
    const user = localStorage.getItem(this.USER_KEY);
    return user ? JSON.parse(user) : null;
  }
 
  isLoggedIn(): boolean {
    const token = this.getToken();
    const user = this.getUser();
    return !!token && !!user && user.role === 'admin';
  }
 
  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'Kuch galat ho gaya. Dobara try karein.';
 
   if (error.status === 0) {
  errorMessage = 'Unable to connect to the server. Please check your network.';
} else if (error.status === 401) {
  errorMessage = error.error?.error || 'Invalid email or password.';
} else if (error.status === 403) {
  errorMessage = 'Admin access is not allowed.';
} else if (error.status === 422) {
  errorMessage = 'Invalid input. Please check and try again.';
} else if (error.status >= 500) {
  errorMessage = 'Server error occurred. Please try again later.';
} else if (error.error?.message) {
  errorMessage = error.error.message;
} else if (error.error?.error) {
  errorMessage = error.error.error;
}
 
    return throwError(() => new Error(errorMessage));
  }

   getAllUsers(): Observable<AllUsersResponse> {
    return this.http.get<AllUsersResponse>(`${this.API_URL}/admin/allUsers`, {
      headers: AdminSessionHelper.getAuthHeaders()
    });
  }
 
  // All ratings/reviews RECEIVED by a particular user (with giver name)
  getUserReviews(userId: string): Observable<any> {
    return this.http.get(`${this.API_URL}/admin/userReviews/${userId}`, {
      headers: AdminSessionHelper.getAuthHeaders()
    });
  }

  updateVerificationStatus(payload: UpdateVerificationRequest): Observable<UpdateVerificationResponse> {
    return this.http.put<UpdateVerificationResponse>(
      `${this.API_URL}/admin/update-verification-status`,
      payload,
      { headers: AdminSessionHelper.getAuthHeaders()}
    );
  }
 
  // Admin: change any user's role (rider / passenger / both / admin)
  updateUserRole(payload: UpdateUserRoleRequest): Observable<UpdateUserRoleResponse> {
    return this.http.put<UpdateUserRoleResponse>(
      `${this.API_URL}/admin/update-user-role`,
      payload,
      { headers: AdminSessionHelper.getAuthHeaders() }
    );
  }

  // Admin: lock / unlock a user. Locked user ko "lock" kabhi nahi dikhta —
  // bas uske action buttons chalna band ho jaate hain (app me dikkat jaisa).
  setUserLock(payload: SetUserLockRequest): Observable<SetUserLockResponse> {
    return this.http.put<SetUserLockResponse>(
      `${this.API_URL}/admin/lock-user`,
      payload,
      { headers: AdminSessionHelper.getAuthHeaders() }
    );
  }

  downloadIdCard(idCardUrl: string): void {
    const fullUrl = `${this.API_URL}${idCardUrl}`;
    const link = document.createElement('a');
    link.href = fullUrl;
    link.target = '_blank';
    link.download = idCardUrl.split('/').pop() || 'id_card.png';
    link.click();
  }
  getAllRides(): Observable<any> {
    return this.http.get(`${this.API_URL}/admin/getAllRides`, {
      headers: AdminSessionHelper.getAuthHeaders()
    })
  }
  deleteRide(ride_id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/deleteRide`, {
    headers: AdminSessionHelper.getAuthHeaders(),
    body: { ride_id }
  })
}

  // Admin: update any field of a ride
  updateRide(payload: {
    ride_id: string;
    from?: string;
    to?: string;
    departure_time?: string;   // fake-UTC ISO: `${date}T${time}:00.000Z`
    available_seats?: number;
    price_per_seat?: number;
    route_via?: string;
    status?: string;
    cancellation_reason?: string;
    additional_notes?: string;
  }): Observable<any> {
    return this.http.put(`${this.API_URL}/admin/updateRide`, payload, {
      headers: AdminSessionHelper.getAuthHeaders()
    })
  }


clearRedisData(): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/clearRedisData`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

clearMongoData(): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/clearMongoData`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

  deleteUser(user_id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/deleteUser`, {
    headers: AdminSessionHelper.getAuthHeaders(),
    body: { user_id }
  })
}

checkBounceEmail(email: string): Observable<BounceCheckResponse> {
  return this.http.post<BounceCheckResponse>(
    `${this.API_URL}/bounceCheck`,
    { email },
    { headers: AdminSessionHelper.getAuthHeaders() }
  );
}

// ── Reset a user's password + security question (admin) ───────
resetUserSecurity(payload: {
  userEmail: string;
  newPassword: string;
  newSecurityAns: string;
  securityQuesId: number;
}): Observable<{ message: string; status: boolean }> {
  return this.http.post<{ message: string; status: boolean }>(
    `${this.API_URL}/admin/reset-security`,
    payload,
    { headers: AdminSessionHelper.getAuthHeaders() }
  );
}

// ── BlaBlaCar rides (hand-curated, separate collection) ───
getBlablaRides(): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/blabla-rides`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

createBlablaRide(payload: BlablaRidePayload): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/blabla-rides`, payload, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

updateBlablaRide(id: string, payload: Partial<BlablaRidePayload>): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/blabla-rides/${id}`, payload, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

deleteBlablaRide(id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/blabla-rides/${id}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// Bulk delete — DELETE ke saath body bhejna reliable nahi hai, isliye POST.
bulkDeleteBlablaRides(ids: string[]): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/blabla-rides/bulk-delete`, { ids }, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Medical Emergency (pharmacy cards) ────────────────────
getMedicalEmergencyPharmacies(): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/medical-emergency`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

createMedicalEmergencyPharmacy(payload: MedicalEmergencyPayload): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/medical-emergency`, payload, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

updateMedicalEmergencyPharmacy(id: string, payload: Partial<MedicalEmergencyPayload>): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/medical-emergency/${id}`, payload, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

deleteMedicalEmergencyPharmacy(id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/medical-emergency/${id}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Tiffin Service (tiffin cards) ─────────────────────────
getTiffinServices(): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/tiffin-service`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

createTiffinService(payload: TiffinServicePayload): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/tiffin-service`, payload, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

updateTiffinService(id: string, payload: Partial<TiffinServicePayload>): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/tiffin-service/${id}`, payload, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

deleteTiffinService(id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/tiffin-service/${id}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Categories ────────────────────────────────────────────
getCategories(): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/categories`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// Multipart so an optional category image can be uploaded.
createCategory(category_name: string, image?: File | null): Observable<any> {
  const fd = new FormData();
  fd.append('category_name', category_name);
  if (image) fd.append('image', image, image.name);
  return this.http.post(`${this.API_URL}/admin/categories`, fd, {
    headers: this.authOnlyHeader()
  });
}

updateCategory(id: string, category_name: string, image?: File | null): Observable<any> {
  const fd = new FormData();
  fd.append('category_name', category_name);
  if (image) fd.append('image', image, image.name);
  return this.http.put(`${this.API_URL}/admin/categories/${id}`, fd, {
    headers: this.authOnlyHeader()
  });
}

deleteCategory(id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/categories/${id}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Products ──────────────────────────────────────────────
getProducts(params: Record<string, any> = {}): Observable<any> {
  // Drop empty values so we don't send blank query params
  const query: Record<string, string> = {};
  Object.keys(params).forEach((key) => {
    const value = params[key];
    if (value !== '' && value !== null && value !== undefined) {
      query[key] = String(value);
    }
  });
  return this.http.get(`${this.API_URL}/admin/products`, {
    headers: AdminSessionHelper.getAuthHeaders(),
    params: query
  });
}

// payload is FormData (multipart) so images can be uploaded as files.
// Note: no Content-Type header — the browser sets the multipart boundary.
createProduct(payload: FormData): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/products`, payload, {
    headers: this.authOnlyHeader()
  });
}

updateProduct(id: string, payload: FormData): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/products/${id}`, payload, {
    headers: this.authOnlyHeader()
  });
}

private authOnlyHeader(): { [header: string]: string } {
  const token = typeof window !== 'undefined'
    ? (localStorage.getItem('admin_token') || '')
    : '';
  return { Authorization: `Bearer ${token}` };
}

deleteProduct(id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/products/${id}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Orders ────────────────────────────────────────────────
getOrders(params: Record<string, any> = {}): Observable<any> {
  const query: Record<string, string> = {};
  Object.keys(params).forEach((key) => {
    const value = params[key];
    if (value !== '' && value !== null && value !== undefined) {
      query[key] = String(value);
    }
  });
  return this.http.get(`${this.API_URL}/admin/orders`, {
    headers: AdminSessionHelper.getAuthHeaders(),
    params: query
  });
}

updateOrderStatus(id: string, status: string): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/orders/${id}/status`, { status }, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

deleteOrder(id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/orders/${id}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

clearOrders(): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/orders`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Prescriptions (Medical Store) ─────────────────────────
getPrescriptions(params: Record<string, any> = {}): Observable<any> {
  const query: Record<string, string> = {};
  Object.keys(params).forEach((key) => {
    const value = params[key];
    if (value !== '' && value !== null && value !== undefined) {
      query[key] = String(value);
    }
  });
  return this.http.get(`${this.API_URL}/admin/prescriptions`, {
    headers: AdminSessionHelper.getAuthHeaders(),
    params: query
  });
}

updatePrescriptionStatus(id: string, status: string): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/prescriptions/${id}/status`, { status }, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

deletePrescription(id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/prescriptions/${id}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Registration limit (max users allowed to sign up) ─────
getRegistrationLimit(): Observable<RegistrationLimitResponse> {
  return this.http.get<RegistrationLimitResponse>(`${this.API_URL}/admin/settings/registration-limit`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

updateRegistrationLimit(payload: { enabled: boolean; limit: number }): Observable<RegistrationLimitResponse> {
  return this.http.put<RegistrationLimitResponse>(
    `${this.API_URL}/admin/settings/registration-limit`,
    payload,
    { headers: AdminSessionHelper.getAuthHeaders() }
  );
}

// ── Ride pricing (fuel, mileage, seats, platform fee, rider ±) ─────
getRidePricing(): Observable<RidePricingResponse> {
  return this.http.get<RidePricingResponse>(`${this.API_URL}/admin/settings/ride-pricing`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

updateRidePricing(
  payload: Omit<RidePricingSettings, 'updated_at' | 'updated_by'>
): Observable<RidePricingResponse> {
  return this.http.put<RidePricingResponse>(`${this.API_URL}/admin/settings/ride-pricing`, payload, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

getPlatformFee(): Observable<PlatformFeeResponse> {
  return this.http.get<PlatformFeeResponse>(`${this.API_URL}/admin/settings/platform-fee`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

updatePlatformFee(fee_per_seat: number): Observable<PlatformFeeResponse> {
  return this.http.put<PlatformFeeResponse>(`${this.API_URL}/admin/settings/platform-fee`, { fee_per_seat }, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Admin users, roles, transactions ──────────────────────
/** Abhi ka role + permissions (role badalne par sidebar taaza karne ke liye) */
getAdminMe(): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/me`, { headers: AdminSessionHelper.getAuthHeaders() });
}

getAdminRoles(): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/roles`, { headers: AdminSessionHelper.getAuthHeaders() });
}
createAdminRole(body: { name: string; description: string; permissions: string[] }): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/roles`, body, { headers: AdminSessionHelper.getAuthHeaders() });
}
updateAdminRole(id: string, body: { name: string; description: string; permissions: string[] }): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/roles/${id}`, body, { headers: AdminSessionHelper.getAuthHeaders() });
}
deleteAdminRole(id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/roles/${id}`, { headers: AdminSessionHelper.getAuthHeaders() });
}

getAdminUsers(): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/admins`, { headers: AdminSessionHelper.getAuthHeaders() });
}
createAdminUser(body: any): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/admins`, body, { headers: AdminSessionHelper.getAuthHeaders() });
}
updateAdminUser(id: string, body: any): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/admins/${id}`, body, { headers: AdminSessionHelper.getAuthHeaders() });
}
deleteAdminUser(id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/admins/${id}`, { headers: AdminSessionHelper.getAuthHeaders() });
}

/** Wallet transaction history — params: type, q, from, to, page, limit */
getTransactions(params: { [k: string]: string | number }): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/transactions`, {
    headers: AdminSessionHelper.getAuthHeaders(),
    params: params as any,
  });
}

// ── Wallet top-up payment QR ──────────────────────────────
getPaymentQr(): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/settings/payment-qr`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// Multipart — QR image file. Content-Type browser khud set karta hai.
uploadPaymentQr(payload: FormData): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/settings/payment-qr`, payload, {
    headers: this.authOnlyHeader()
  });
}

deletePaymentQr(): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/settings/payment-qr`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Home page banners ─────────────────────────────────────
getBanners(): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/banners`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// Multipart — banner ki cut-out image file ke saath jaati hai.
// Content-Type header nahi bhejte, browser khud boundary set karta hai.
createBanner(payload: FormData): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/banners`, payload, {
    headers: this.authOnlyHeader()
  });
}

updateBanner(id: string, payload: FormData): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/banners/${id}`, payload, {
    headers: this.authOnlyHeader()
  });
}

toggleBanner(id: string): Observable<any> {
  return this.http.patch(`${this.API_URL}/admin/banners/${id}/toggle`, {}, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

deleteBanner(id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/banners/${id}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Locations (master city → areas) ───────────────────────
// Saari cities, hidden areas ke saath.
getAdminLocations(): Observable<AdminLocationsResponse> {
  return this.http.get<AdminLocationsResponse>(`${this.API_URL}/admin/locations`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

createLocationCity(name: string): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/locations`, { name }, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

toggleLocationCity(cityKey: string): Observable<any> {
  return this.http.patch(`${this.API_URL}/admin/locations/${encodeURIComponent(cityKey)}/toggle`, {}, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

deleteLocationCity(cityKey: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/locations/${encodeURIComponent(cityKey)}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

createLocationArea(cityKey: string, payload: { name: string; is_active?: boolean }): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/locations/${encodeURIComponent(cityKey)}/areas`, payload, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

updateLocationCityCoords(cityKey: string, payload: { lat: number | null; lng: number | null }): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/locations/${encodeURIComponent(cityKey)}/coords`, payload, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

updateLocationArea(
  cityKey: string,
  areaId: string,
  payload: { name?: string; is_active?: boolean; lat?: number | null; lng?: number | null }
): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/locations/${encodeURIComponent(cityKey)}/areas/${areaId}`, payload, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

toggleLocationArea(cityKey: string, areaId: string): Observable<any> {
  return this.http.patch(`${this.API_URL}/admin/locations/${encodeURIComponent(cityKey)}/areas/${areaId}/toggle`, {}, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

deleteLocationArea(cityKey: string, areaId: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/locations/${encodeURIComponent(cityKey)}/areas/${areaId}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Ride clicks (analytics) ───────────────────────────────
// Ride-wise total clicks + har ride ke andar viewer-wise breakdown.
getRideClicks(): Observable<RideClicksResponse> {
  return this.http.get<RideClicksResponse>(`${this.API_URL}/admin/ride-clicks`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// Ek ride ke saare click records hatao — ride khud nahi delete hoti.
deleteRideClicks(ride_id: string): Observable<RideClickDeleteResponse> {
  return this.http.delete<RideClickDeleteResponse>(`${this.API_URL}/admin/ride-clicks/ride`, {
    headers: AdminSessionHelper.getAuthHeaders(),
    body: { ride_id }
  });
}

// Ek viewer ka record. ride_id do to sirf us ride se, warna sabhi rides se.
deleteViewerClicks(viewer_key: string, ride_id?: string): Observable<RideClickDeleteResponse> {
  return this.http.delete<RideClickDeleteResponse>(`${this.API_URL}/admin/ride-clicks/viewer`, {
    headers: AdminSessionHelper.getAuthHeaders(),
    body: ride_id ? { viewer_key, ride_id } : { viewer_key }
  });
}

// Poora click data clear. Guest labels (guest1, guest2…) bane rehte hain.
deleteAllRideClicks(): Observable<RideClickDeleteResponse> {
  return this.http.delete<RideClickDeleteResponse>(`${this.API_URL}/admin/ride-clicks/all`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── Careers — job openings ───────────────────────────────────────
// Saari openings (approved + disapproved) kisne daali uske naam ke saath.
getJobs(): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/jobs`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// Multipart — logo/image/pdf replace ho sakti hain.
updateJob(id: string, payload: FormData): Observable<any> {
  return this.http.put(`${this.API_URL}/admin/jobs/${id}`, payload, {
    headers: this.authOnlyHeader()
  });
}

// Approve ⇄ disapprove — disapproved opening careers page par nahi dikhti.
toggleJob(id: string): Observable<any> {
  return this.http.patch(`${this.API_URL}/admin/jobs/${id}/toggle`, {}, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

deleteJob(id: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/jobs/${id}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// User ka wallet — balance + ledger (eye dialog).
getUserWallet(userId: string): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/userWallet/${userId}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// Rider ke wallet me balance add (credit) ya kam (debit) karo.
adjustUserWallet(userId: string, body: { amount: number; type: 'credit' | 'debit'; note?: string }): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/userWallet/${userId}`, body, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// ── TrustRide Chat group — list / remove / add ─────────────────────
getTrcMembers(params: { q?: string; status?: string } = {}): Observable<TrcMembersResponse> {
  return this.http.get<TrcMembersResponse>(`${this.API_URL}/admin/trustridechat/members`, {
    headers: AdminSessionHelper.getAuthHeaders(),
    params: params as any,
  });
}

removeTrcMember(user_id: string, reason?: string): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/trustridechat/remove`, { user_id, reason }, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

addTrcMember(user_id: string): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/trustridechat/add`, { user_id }, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

// Group chat ke ride messages — list / edit / delete (asli ride nahi badalti)
getTrcRidePosts(): Observable<any> {
  return this.http.get(`${this.API_URL}/admin/trustridechat/rides`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

updateTrcRidePost(rideId: string, body: any): Observable<any> {
  return this.http.patch(`${this.API_URL}/admin/trustridechat/rides/${rideId}`, body, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

deleteTrcRidePost(rideId: string): Observable<any> {
  return this.http.delete(`${this.API_URL}/admin/trustridechat/rides/${rideId}`, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}

clearTrcChat(scope: 'chats' | 'rides'): Observable<any> {
  return this.http.post(`${this.API_URL}/admin/trustridechat/clear`, { scope }, {
    headers: AdminSessionHelper.getAuthHeaders()
  });
}
}
