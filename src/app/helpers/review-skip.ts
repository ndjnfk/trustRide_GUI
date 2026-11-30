// Review form par "Skip" dabaye gaye ride ids.
//
// Asli source of truth BACKEND hai — skipReview API booking par flag laga deti hai,
// uske baad ride getPendingReviews me aati hi nahi. Ye local list sirf ek chhota
// guard hai: skip dabane ke turant baad, API response aane se pehle user dashboard
// par pahunch jaye to form wapas na khule.
//
// Isliye entry sirf kuch minute chalti hai. Pehle ye list hamesha ke liye thi — skip
// ka API call fail ho jaye to ride browser me "skipped" bani rehti thi: popup kabhi
// nahi aata tha, par server `review_given: false` ke kaaran nayi booking / ride
// publish roke rakhta tha.
//
// Naya key (_v2) jaan-bujh kar: purani hamesha-wali list ignore ho jaati hai, jisse
// jin browsers me ride atki hui hai wahan popup apne aap wapas aa jata hai.
const SKIPPED_REVIEWS_KEY = 'skipped_review_rides_v2';
const LEGACY_KEY = 'skipped_review_rides';
const SKIP_GUARD_MS = 2 * 60 * 1000; // 2 minute

type SkipMap = Record<string, number>; // rideId -> skip ka time (ms)

function read(): SkipMap {
  try {
    localStorage.removeItem(LEGACY_KEY); // purani, kabhi expire na hone wali list
    const raw = localStorage.getItem(SKIPPED_REVIEWS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const now = Date.now();
    const fresh: SkipMap = {};
    for (const [id, at] of Object.entries(parsed as SkipMap)) {
      if (typeof at === 'number' && now - at < SKIP_GUARD_MS) fresh[id] = at;
    }
    return fresh;
  } catch {
    return {};
  }
}

function write(map: SkipMap): void {
  try {
    localStorage.setItem(SKIPPED_REVIEWS_KEY, JSON.stringify(map));
  } catch {
    // localStorage unavailable — backend flag hi kaafi hai
  }
}

/** Abhi-abhi skip hui rides (guard window ke andar). */
export function getSkippedReviewRides(): string[] {
  return Object.keys(read());
}

export function markReviewRideSkipped(rideId: string): void {
  const map = read();
  map[rideId] = Date.now();
  write(map);
}

/** Skip ka API call fail hua — guard hatao taaki popup wapas aa sake. */
export function unmarkReviewRideSkipped(rideId: string): void {
  const map = read();
  delete map[rideId];
  write(map);
}

/**
 * Server ne booking / ride publish isliye roki ki review baaki hai? To uski ride id.
 * (BookingsController aur RidesController 403 ke saath `pending_ride_id` bhejte hain.)
 */
export function pendingReviewRideId(err: any): string | null {
  const id = err?.error?.pending_ride_id;
  return err?.status === 403 && typeof id === 'string' && id ? id : null;
}
