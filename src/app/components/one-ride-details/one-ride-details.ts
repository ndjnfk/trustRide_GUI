import { ChangeDetectorRef, Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { pendingReviewRideId } from '../../helpers/review-skip';
import { Ride } from '../../services/ride';
import { CommonModule } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { BookingService, BookSeatResponse } from '../../services/booking-service';
import { Snackbar } from '../../services/snackbar';
import { BookingDialog, BookingDialogResult } from '../booking-dialog/booking-dialog';
import { environment } from '../../../../environment';
import { AuthHelper } from '../../helpers/auth-helper';
import { AuthService } from '../../services/auth';
import { ChatService } from '../../services/chat-service';
import { RideClickTracker } from '../../services/ride-click-tracker';
import { RideRouteMap } from '../ride-route-map/ride-route-map';

@Component({
  selector: 'app-one-ride-details',
  imports: [CommonModule, RideRouteMap],
  templateUrl: './one-ride-details.html',
  styleUrl: './one-ride-details.css',
})
export class OneRideDetails {
   rideData: any = null;
  loading = true;
  error = '';
  rideId: string = '';
  booking = false;
  imageBaseUrl = environment.apiUrl
  /** Logged-in user's id — used to detect if this viewer cancelled their booking */
  currentUserId: string | null = null;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private rideService: Ride,
    private bookingService: BookingService,
    private dialog: MatDialog,
    private snack: Snackbar,
    private cdr: ChangeDetectorRef,
    private authService: AuthService,
    private chat: ChatService,
    private clickTracker: RideClickTracker
  ) {}

  startingChat = false;

  /** show the chat button to logged-in viewers who aren't the rider */
  get canChat(): boolean {
    if (!AuthHelper.isLoggedIn() || !this.rideData?.driver?._id) return false;
    return this.currentUserId !== this.rideData.driver._id;
  }

  /** passenger → rider: open (or create) the chat thread for this ride */
  chatWithRider(): void {
    if (!AuthHelper.isLoggedIn()) {
      this.snack.error('Please log in to chat.');
      this.router.navigate(['/login']);
      return;
    }
    if (this.startingChat) return;
    this.startingChat = true;
    this.chat.startThread(this.rideId).subscribe({
      next: (res: any) => {
        this.startingChat = false;
        const id = res?.thread?._id;
        if (id) this.router.navigate(['/chat', id]);
      },
      error: (err) => {
        this.startingChat = false;
        this.snack.error(err?.error?.message || 'Could not start chat.');
      },
    });
  }
  ngOnInit() {
    // URL param first (shareable link), fallback to history.state (in-app nav)
    const paramId = this.route.snapshot.paramMap.get('rideId');
    const stateId = history.state?.ride_id;
    // Chat group ke purane ride cards /ride-detail?ride=<id> bhejte the
    const queryId = this.route.snapshot.queryParamMap.get('ride');
    const rideId = paramId || stateId || queryId;

  if (!rideId) {
    this.error = 'Ride not found.';
    this.loading = false;
    return;
  }

  this.rideId = rideId;

  // Ride click count — har entry point (list card, search, share link) yahin
  // aa kar khulta hai, isliye ek hi jagah ginna kaafi hai. Admin panel ke
  // "Ride Clicks" chart ka data yahin se banta hai.
  this.clickTracker.track(rideId);

  // Identify the logged-in viewer so we can detect their own cancelled booking
  if (AuthHelper.isLoggedIn()) {
    this.authService.getCurrentUser().subscribe({
      next: (res: any) => {
        this.currentUserId = res?.Id ?? res?.id ?? res?._id ?? null;
        this.cdr.detectChanges();
      },
      error: () => { /* not critical — watermark just won't show */ },
    });
  }

  this.rideService.getFullDetailsByRide(rideId).subscribe({
    next: (res) => {
      this.rideData = res.ride;
      this.loading = false;
    },
    error: (err: any) => {
      // 404 = ride delete ho chuki (jaise "Ride deleted" notification se aaye)
      this.error = err?.status === 404
        ? 'This ride has been deleted by the rider and is no longer available.'
        : 'Failed to load ride details.';
      this.loading = false;
    }
  });
  }

  /** Bookings excluding ones cancelled by rider or passenger / rejected */
  get activeBookings(): any[] {
    const bookings: any[] = this.rideData?.bookings ?? [];
    return bookings.filter((b) => {
      const status = (b?.booking_status ?? b?.status ?? '').toString().toLowerCase();
      const passengerCancelled =
        (b?.status_by_passenger ?? '').toString().toLowerCase() === 'cancelled';
      const cancelledByAnyone = !!b?.cancelled_by; // 'passenger' | 'rider'
      return (
        status !== 'cancelled' &&
        status !== 'rejected' &&
        !passengerCancelled &&
        !cancelledByAnyone
      );
    });
  }

  /** True if the logged-in viewer has a booking on this ride that they cancelled */
  get cancelledByMe(): boolean {
    if (!this.currentUserId) return false;
    const bookings: any[] = this.rideData?.bookings ?? [];
    return bookings.some((b) => {
      const isMine = b?.passenger?._id === this.currentUserId;
      const passengerCancelled =
        b?.cancelled_by === 'passenger' ||
        (b?.status_by_passenger ?? '').toString().toLowerCase() === 'cancelled';
      return isMine && passengerCancelled;
    });
  }

  getInitials(name: string): string {
    return name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';
  }

  formatDate(dt: string): string {
    const d = new Date(dt);
    const day = d.toLocaleDateString('en-IN', { day: 'numeric', timeZone: 'UTC' });
    const month = d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });
    const weekday = d.toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' });
    return `${day} ${month} ${weekday}`;
  }

  formatTime(dt: string): string {
    return new Date(dt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit',timeZone: 'UTC'  });
  }

  getStatusColor(status: string): string {
    const map: any = { active: 'status-active', completed: 'status-completed', cancelled: 'status-cancelled', confirmed: 'status-confirmed' };
    return map[status] || 'status-default';
  }
  goBack(): void {
  window.history.back();
}

  copyShareLink(): void {
    if (!this.rideId) return;
    const link = `${window.location.origin}/ride-detail/${this.rideId}`;
    navigator.clipboard.writeText(link).then(
      () => this.snack.success('Ride link copied to clipboard!'),
      () => this.snack.error('Could not copy link. Please try again.')
    );
  }

  bookRide(): void {
    if (!this.rideData) return;

    if (!AuthHelper.isLoggedIn()) {
      this.snack.error('Please log in to book a ride.');
      // Send the user back to this exact ride page after they log in
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }

    const ride = {
      ride_id: this.rideId,
      from: this.rideData.start_location?.name,
      to: this.rideData.end_location?.name,
      departure_time: this.rideData.departure_time,
      available_seats: this.rideData.available_seats,
      // waitlist / backup feature — dialog ko pata ho kitni seats hold par hain
      pending_seats: this.rideData.pending_seats ?? 0,
      backup_seats_available: this.rideData.backup_seats_available ?? 0,
      price_per_seat: this.rideData.price_per_seat,
    };

    const dialogRef = this.dialog.open(BookingDialog, {
      data: { ride },
      panelClass: 'booking-dialog-panel',
      backdropClass: 'booking-backdrop',
    });

    dialogRef.afterClosed().subscribe((result: BookingDialogResult | null) => {
      if (!result || result.total === 0) return;

      this.booking = true;
      this.cdr.detectChanges();

      this.bookingService
        .bookSeat(this.rideId, result.males, result.females, result.isSameFamily, result.isBackup)
        .subscribe({
          next: (res: BookSeatResponse) => {
            this.booking = false;
            this.rideData = {
              ...this.rideData,
              available_seats: res.ride_status.remaining_seats,
              pending_seats: res.ride_status.pending_seats ?? this.rideData.pending_seats,
              backup_seats_available:
                res.ride_status.backup_seats_available ?? this.rideData.backup_seats_available,
            };
            this.cdr.detectChanges();
            if (res.booking?.status === 'waitlisted') {
              this.snack.success(
                `Backup request sent for ${result.total} seat(s). You'll be notified if a held seat frees up.`
              );
            } else {
              this.snack.success(
                `${result.total} seat(s) booked! (${result.males}M + ${result.females}F)`
              );
            }
          },
          error: (err) => {
            this.booking = false;
            // Show whatever the backend sends; fall back to a generic message
            const message =
              err?.error?.message || err?.message || 'Booking failed. Please try again.';
            this.snack.error(message);
            this.cdr.detectChanges();

            // Review baaki hai — seedha review form kholo
            const pendingRide = pendingReviewRideId(err);
            if (pendingRide) this.router.navigate(['/review', pendingRide]);
          },
        });
    });
  }
  // ── Waitlist / backup helpers ──
  // Ride tabhi "Full" hai jab free seats bhi nahi aur backup capacity bhi nahi.
  isRideFull(): boolean {
    const free = Number(this.rideData?.available_seats ?? 0);
    const backup = Number(this.rideData?.backup_seats_available ?? 0);
    return (this.rideData?.seatStatus === 'full' || free <= 0) && backup <= 0;
  }

  canBackup(): boolean {
    const free = Number(this.rideData?.available_seats ?? 0);
    const backup = Number(this.rideData?.backup_seats_available ?? 0);
    return free <= 0 && backup > 0;
  }

  goToProfile(userId: string) {
  this.router.navigate(['/my-profile'], { state: { user_id: userId } })
}
}
