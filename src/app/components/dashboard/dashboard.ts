import { CommonModule } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { Component } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { Ride } from '../../services/ride';
import { AuthHelper } from '../../helpers/auth-helper';
import { getSkippedReviewRides } from '../../helpers/review-skip';

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterModule, HttpClientModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  constructor(
    private router: Router,
    private rideService: Ride
  ) { }

  isLoggedIn(): boolean {
    return AuthHelper.isLoggedIn();
  }

  ngOnInit(): void {
    // Fonts (Sora, Tabler Icons) already loaded in index.html — no dynamic load needed
    this.checkPendingReviews();
  }

  goToCreateRide(): void {
    this.router.navigate(['create-ride']);
  }

  // Home par ab search form nahi hai — dono ride sources yahin se khulte hain.
  // TrustRideSRE tile — seedha search page (from / to chun kar rides dhoondo).
  goToTrustRideRides(): void {
    this.router.navigate(['/search-rides']);
  }

  // Home ke route cards — /rides/saharanpur-gurgaon ya /rides/gurgaon-saharanpur.
  goToRouteRides(routeId: string): void {
    this.router.navigate(['/rides', routeId]);
  }

  goToBlablaRides(): void {
    this.router.navigate(['/blabla-rides']);
  }

  checkPendingReviews() {
    const token = AuthHelper.getToken();
    if (!token) return;

    this.rideService.getPendingReviews().subscribe({
      next: (res) => {
        const skipped = getSkippedReviewRides();
        const pending = (res.pending_reviews ?? []).filter(
          (p: any) => !skipped.includes(p.ride_id)
        );

        if (pending.length === 0) {
          return; // dashboard khulne do
        }

        const first = pending[0];

        // Dono cases ke liye same route — review page handle karega
        this.router.navigate(['/review', first.ride_id]);
      },
      error: (err) => {
        console.error('Pending reviews failed:', err);
        // Error pe dashboard block mat karo
      }
    });
  }
}
