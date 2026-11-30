import { CommonModule } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { ChangeDetectorRef, Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerInputEvent, MatDatepickerModule } from '@angular/material/datepicker';
import { Router, RouterModule } from '@angular/router';
import { pendingReviewRideId } from '../../helpers/review-skip';
import { Ride as RideService } from '../../services/ride';
import { LoaderServices } from '../../services/loader-services';
import { BookingService, BookSeatResponse } from '../../services/booking-service';
import { Snackbar } from '../../services/snackbar';
import { BookingDialog, BookingDialogResult } from '../booking-dialog/booking-dialog';
import { AuthHelper } from '../../helpers/auth-helper';
import { DEFAULT_LOCATION_CITIES, flattenAreas } from '../../helpers/locations';
import { LocationService } from '../../services/location-service';
import { baseCityOf } from '../../helpers/route-rules';

export interface Ride {
  ride_id: string;
  driver_id: string;
  driver_name: string;
  from: string;
  to: string;
  departure_time: string;
  available_seats: number;
  price_per_seat: number;
  /** TrustRide fee per seat — passenger ko price + fee dikhta hai (0 = purani ride) */
  platform_fee_per_seat?: number;
  status: string;
  seatStatus?: string;
  // waitlist / backup feature
  pending_seats?: number;
  backup_seats_available?: number;
}

@Component({
  selector: 'app-search-rides',
  imports: [CommonModule, FormsModule, RouterModule, HttpClientModule, MatDatepickerModule],
  providers: [provideNativeDateAdapter()],
  templateUrl: './search-rides.html',
  styleUrl: './search-rides.css',
})
export class SearchRides {
  /* ── Results state ── */
  rides: Ride[] = [];
  from = '';
  to = '';

  /* ── Location list — admin panel se manage hoti hai (GET /locations) ── */
  // API aane tak / fail hone par default list, taaki dropdown kabhi khaali na ho.
  allAreas: string[] = flattenAreas(DEFAULT_LOCATION_CITIES);

  /* ── Form state ── */
  fromValue = '';
  toValue = '';

  /* ── Dropdown state ── */
  fromFiltered: string[] = [];
  toFiltered: string[] = [];
  showFromDropdown = false;
  showToDropdown = false;

  passengers = 1;

  /* ── Date state (calendar) ── */
  selectedDate: Date = this.startOfToday();
  minDate: Date = this.startOfToday();
  /** 'YYYY-MM-DD' — yahi value ride filter me compare hoti hai */
  selectedDateValue = this.toDateValue(this.startOfToday());

  loadingRides: Set<string> = new Set();

  @ViewChild('fromRef') fromRef!: ElementRef;
  @ViewChild('toRef') toRef!: ElementRef;

  private loader = inject(LoaderServices);
  private locationService = inject(LocationService);

  constructor(
    private snackBar: MatSnackBar,
    private router: Router,
    private rideService: RideService,
    private bookingService: BookingService,
    private snack: Snackbar,
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef
  ) {
    const state = history.state as { rides?: Ride[]; from?: string; to?: string };
    this.rides = state?.rides ?? [];
    this.from = state?.from ?? '';
    this.to = state?.to ?? '';

    // Pre-fill form with the route the user just searched
    this.fromValue = this.from;
    this.toValue = this.to;
  }

  ngOnInit(): void {
    this.resetDate();

    // Hidden areas is list me nahi aate
    this.locationService.getCities().subscribe((cities) => {
      this.allAreas = flattenAreas(cities);
      this.cdr.detectChanges();
    });
  }

  /* ── Autocomplete ── */
  onFromInput(): void {
    const q = this.fromValue.toLowerCase();
    this.fromFiltered = q
      ? this.allAreas.filter((a) => a.toLowerCase().includes(q))
      : this.allAreas;
    this.showFromDropdown = true;
  }

  onToInput(): void {
    const q = this.toValue.toLowerCase();
    this.toFiltered = q
      ? this.allAreas.filter((a) => a.toLowerCase().includes(q))
      : this.allAreas;
    this.showToDropdown = true;
  }

  selectFrom(area: string): void {
    this.fromValue = area;
    this.showFromDropdown = false;

    const base = this.getBaseCity(area);
    if (base === 'gurgaon' && !this.toValue) {
      this.toValue = 'Saharanpur';
    } else if (base === 'saharanpur' && !this.toValue) {
      this.toValue = 'Gurgaon';
    }
  }

  selectTo(area: string): void {
    this.toValue = area;
    this.showToDropdown = false;

    const base = this.getBaseCity(area);
    if (base === 'gurgaon' && !this.fromValue) {
      this.fromValue = 'Saharanpur';
    } else if (base === 'saharanpur' && !this.fromValue) {
      this.fromValue = 'Gurgaon';
    }
  }

  focusFrom(): void {
    this.fromFiltered = this.allAreas;
    this.showFromDropdown = true;
  }

  focusTo(): void {
    this.toFiltered = this.allAreas;
    this.showToDropdown = true;
  }

  swap(): void {
    [this.fromValue, this.toValue] = [this.toValue, this.fromValue];
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    if (this.fromRef && !this.fromRef.nativeElement.contains(e.target)) {
      this.showFromDropdown = false;
    }
    if (this.toRef && !this.toRef.nativeElement.contains(e.target)) {
      this.showToDropdown = false;
    }
  }

  private getBaseCity(areaValue: string): string {
    // Admin panel wali nayi cities bhi pehchani jaati hain
    return baseCityOf(areaValue);
  }

  private getTargetDate(): string {
    return this.selectedDateValue;
  }

  search(): void {
    if (!this.fromValue.trim()) {
      this.showSnackBar('Please enter a departure location.', 'error');
      return;
    }
    if (!this.toValue.trim()) {
      this.showSnackBar('Please enter a destination', 'error');
      return;
    }

    this.loader.show();
    this.rideService.getRides().subscribe({
      next: (res: any) => {
        this.loader.hide();
        if (!res.success || !res.rides?.length) {
          this.rides = []; // clear stale results from a previous search
          this.showSnackBar('No rides found for this route.', 'error');
          this.cdr.detectChanges();
          return;
        }

        const fromCity = this.getBaseCity(this.fromValue);
        const toCity = this.getBaseCity(this.toValue);
        const targetDate = this.getTargetDate();

        const filtered = res.rides.filter((r: any) => {
          const rideFrom = r.from.toLowerCase();
          const rideTo = r.to.toLowerCase();
          const cityMatch = rideFrom.includes(fromCity) && rideTo.includes(toCity);

          // UTC me hi calendar date nikalo — departure_time fake-UTC hai, aur IST
          // shift late-evening ride ko agle din ke bucket me daal deta tha (20:00Z
          // → 01:30 IST next day), jisse wo apni asli date pe search me aati hi nahi thi.
          const rideDate = new Date(r.departure_time).toLocaleDateString('en-CA', { timeZone: 'UTC' });
          const dateMatch = rideDate === targetDate;

          // free seats + backup capacity (pending hold par bheji ja sakne wali
          // backup requests) — taaki passenger backup request bhej sake
          const seatsMatch =
            (r.available_seats ?? 0) + (r.backup_seats_available ?? 0) >= this.passengers;

          return cityMatch && dateMatch && seatsMatch;
        });

        if (!filtered.length) {
          this.rides = []; // clear stale results from a previous search
          this.showSnackBar(
            `No rides found with ${this.passengers} seat(s) available.`,
            'error'
          );
          this.cdr.detectChanges();
          return;
        }

        // this.showSnackBar(`${filtered.length} ride(s) found!`, 'success');

        this.rides = filtered;
        this.from = this.fromValue;
        this.to = this.toValue;
      },
      error: (err: any) => {
        this.loader.hide();
        console.error(err);
        this.snackBar.open('Something went wrong. Please try again.', 'Close', {
          duration: 4000,
          panelClass: ['snack-error'],
        });
      },
    });
  }

  private showSnackBar(message: string, type: 'success' | 'error'): void {
    this.snackBar.open(message, 'Close', {
      duration: 4000,
      horizontalPosition: 'center',
      verticalPosition: 'top',
      panelClass:
        type === 'success'
          ? ['snack-success', 'snack-center']
          : ['snack-error', 'snack-center'],
    });
  }

  /* ── Date helpers ── */
  private startOfToday(): Date {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /** Local calendar date ko 'YYYY-MM-DD' me badalta hai (UTC shift ke bina). */
  private toDateValue(d: Date): string {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  private resetDate(): void {
    this.minDate = this.startOfToday();
    this.selectedDate = this.startOfToday();
    this.selectedDateValue = this.toDateValue(this.selectedDate);
  }

  /** Field me dikhne wala label — aaj/kal ke liye friendly naam. */
  get dateLabel(): string {
    const d = this.selectedDate;
    if (!d) return 'Select date';

    const picked = new Date(d);
    picked.setHours(0, 0, 0, 0);
    const diffDays = Math.round(
      (picked.getTime() - this.startOfToday().getTime()) / 86400000
    );

    const dd = String(picked.getDate()).padStart(2, '0');
    const mon = picked.toLocaleString('en-IN', { month: 'short' });

    if (diffDays === 0) return `Today, ${dd} ${mon}`;
    if (diffDays === 1) return `Tomorrow, ${dd} ${mon}`;

    const weekday = picked.toLocaleString('en-IN', { weekday: 'short' });
    // Agle saal ki date ho to saal bhi dikha do, warna confusion hota hai
    return picked.getFullYear() !== this.startOfToday().getFullYear()
      ? `${weekday}, ${dd} ${mon} ${picked.getFullYear()}`
      : `${weekday}, ${dd} ${mon}`;
  }

  incrementPassengers(): void {
    if (this.passengers < 4) this.passengers++;
  }

  decrementPassengers(): void {
    if (this.passengers > 1) this.passengers--;
  }

  onDateChange(event: MatDatepickerInputEvent<Date>): void {
    const picked = event.value;
    if (!picked) return;

    this.selectedDate = picked;
    this.selectedDateValue = this.toDateValue(picked);

    // Date badalte hi apne aap search — tabhi jab route already bhara ho,
    // warna user ko khaali "location daalo" error milta rahega.
    if (this.fromValue.trim() && this.toValue.trim()) {
      this.search();
    }
  }

  /* ── Results ── */
  close(): void {
    // Stay on this page — just clear the search results and reset the search form.
    this.rides = [];
    this.from = '';
    this.to = '';
    this.fromValue = '';
    this.toValue = '';
    this.passengers = 1;
    this.resetDate();
    this.showFromDropdown = false;
    this.showToDropdown = false;
    this.fromFiltered = [];
    this.toFiltered = [];
    this.cdr.detectChanges();
  }

  formatTime(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'UTC'
    });
  }





 

  openRideDetail(rideId: string) {
    this.router.navigate(['/ride-detail', rideId], { state: { ride_id: rideId } });
  }

  // ── Waitlist / backup helpers ──
  // Ride tabhi "Full" hai jab free seats bhi nahi aur backup capacity bhi nahi.
  isRideFull(ride: Ride): boolean {
    const free = Number(ride?.available_seats ?? 0);
    const backup = Number(ride?.backup_seats_available ?? 0);
    return (ride?.seatStatus === 'full' || free <= 0) && backup <= 0;
  }

  canBackup(ride: Ride): boolean {
    const free = Number(ride?.available_seats ?? 0);
    const backup = Number(ride?.backup_seats_available ?? 0);
    return free <= 0 && backup > 0;
  }

  bookRide(ride: Ride, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }

    if (!AuthHelper.isLoggedIn()) {
      this.showSnackBar('Please log in to book a ride.', 'error');
      this.router.navigate(['/login']);
      return;
    }

    const dialogRef = this.dialog.open(BookingDialog, {
      data: { ride },
      panelClass: 'booking-dialog-panel',
      backdropClass: 'booking-backdrop',
    });

    dialogRef.afterClosed().subscribe((result: BookingDialogResult | null) => {
      if (!result || result.total === 0) return;

      this.loadingRides.add(ride.ride_id);
      this.cdr.detectChanges();

      this.bookingService
        .bookSeat(ride.ride_id, result.males, result.females, result.isSameFamily, result.isBackup)
        .subscribe({
          next: (res: BookSeatResponse) => {
            this.loadingRides.delete(ride.ride_id);

            this.rides = this.rides.map((r) =>
              r.ride_id === ride.ride_id
                ? {
                    ...r,
                    available_seats: res.ride_status.remaining_seats,
                    pending_seats: res.ride_status.pending_seats ?? r.pending_seats,
                    backup_seats_available: res.ride_status.backup_seats_available ?? r.backup_seats_available,
                  }
                : r
            );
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
            this.loadingRides.delete(ride.ride_id);
            let message = 'Booking failed';
            if (err?.status === 409) {
              message = 'You have already booked a seat for this ride.';
            } else if (err?.status === 403) {
              if (err?.error?.message?.includes('review')) {
                message = 'Please review your completed ride before booking again.';
              } else if (err?.error?.message?.includes('ratio')) {
                message = 'Booking blocked — 2M + 2F ratio not allowed.';
              } else {
                message = err?.error?.message || 'Access denied.';
              }
            } else if (err?.status === 500) {
              message = 'Server error. Please try again later.';
            }
            this.snack.error(message);
            this.cdr.detectChanges();

            // Review baaki hai — seedha review form kholo
            const pendingRide = pendingReviewRideId(err);
            if (pendingRide) this.router.navigate(['/review', pendingRide]);
          },
        });
    });
  }
}
