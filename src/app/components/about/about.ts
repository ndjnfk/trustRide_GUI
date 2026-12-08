import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="container py-4" style="max-width: 720px">
      <h1>About TrustRides</h1>
      <p>TrustRides is a community carpool platform. Riders publish their trips and passengers book seats, mainly between Saharanpur and Gurgaon.</p>
      <p>Each ride shows its route, departure time, free seats and fare per seat before you book.</p>
      <p><a routerLink="/search-rides">Search rides</a> · <a routerLink="/careers">Careers</a> · <a routerLink="/ev-points">EV charging points</a></p>
    </main>
  `,
})
export class About {}
