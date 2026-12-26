/**
 * Mock trip generator. The same (origin, destination, date) triple always yields
 * the same trips (fixed-seed pseudo-random numbers); so a trip id can still be
 * resolved after a page reload and seat states stay consistent.
 *
 * The promise of the sample data: the İzmir–Ankara line has an evening trip every day
 * and at least one option under 500 TL.
 */

import { CITIES } from "@/lib/cities";
import { addDays, todayIsoDay } from "@/lib/format";
import type { BusLayout, TimeWindow, TripDetail, TripSeat, TripSummary } from "../trips";
import { durationBetween, MOCK_COMPANIES, MOCK_STATIONS } from "./data";

/** Number of days the seed covers (starting today). */
const HORIZON_DAYS = 30;

/** 32-bit seed from a string (FNV-1a). */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small, fast, seeded generator. Returns a number between 0 and 1. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Departure times of the day (Europe/Istanbul); each line uses a subset of them. */
const SLOTS = [
  "00:30", "02:00", "06:30", "07:30", "08:30", "09:30", "10:30", "12:00",
  "13:30", "15:00", "16:30", "18:00", "19:30", "20:30", "21:30", "22:30", "23:30",
];

export function timeWindowOf(localHour: number): TimeWindow {
  if (localHour < 6) return "night";
  if (localHour < 12) return "morning";
  if (localHour < 18) return "afternoon";
  return "evening";
}

function buildSeats(layout: BusLayout, basePrice: number, random: () => number): TripSeat[] {
  const perRow = layout === "2+1" ? 3 : 4;
  const rows = layout === "2+1" ? 13 : 11;
  const fill = 0.15 + random() * 0.6;
  const seats: TripSeat[] = [];
  for (let row = 1; row <= rows; row++) {
    for (let col = 0; col < perRow; col++) {
      const number = (row - 1) * perRow + col + 1;
      // 2+1: [single] aisle [aisle seat][window];  2+2: [window][aisle seat] aisle [aisle seat][window]
      const isSingle = layout === "2+1" && col === 0;
      const isWindow = layout === "2+1" ? col !== 1 : col === 0 || col === 3;
      const roll = random();
      seats.push({
        tripSeatId: `trip-seat-${number}`,
        seatId: `seat-${number}`,
        number,
        row,
        column: col + 1,
        isWindow,
        isSingle,
        status: roll < fill ? "Sold" : roll < fill + 0.04 ? "Held" : "Available",
        // The single seat costs a bit more: to demonstrate per-seat price differences.
        price: isSingle ? basePrice + 50 : basePrice,
      });
    }
  }
  return seats;
}

type GeneratedTrip = { trip: TripDetail; seats: TripSeat[]; localHour: number };

const cache = new Map<string, GeneratedTrip[]>();

/** All trips of a line on one day, sorted by departure time. */
export function tripsFor(origin: string, destination: string, date: string): GeneratedTrip[] {
  const o = CITIES.indexOf(origin as (typeof CITIES)[number]);
  const d = CITIES.indexOf(destination as (typeof CITIES)[number]);
  const duration = durationBetween(origin, destination);
  const today = todayIsoDay();
  if (o < 0 || d < 0 || o === d || duration === null) return [];
  if (date < today || date > addDays(today, HORIZON_DAYS)) return [];

  const key = `${o}${d}-${date}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const random = rng(hash(key));
  const count = 8 + Math.floor(random() * 6);
  const slots = [...SLOTS].sort(() => random() - 0.5).slice(0, count).sort();
  const izmirAnkara = origin === "İzmir" && destination === "Ankara";
  // The trip that keeps the promise: evening departure and under 500 TL.
  if (izmirAnkara && !slots.includes("20:30")) slots[slots.length - 1] = "20:30";
  slots.sort();

  const trips = slots.map((slot, index): GeneratedTrip => {
    const promised = izmirAnkara && slot === "20:30";
    const company = promised
      ? MOCK_COMPANIES[2]
      : MOCK_COMPANIES[Math.floor(random() * MOCK_COMPANIES.length)];
    const layout = company.layouts[Math.floor(random() * company.layouts.length)];
    const variance = Math.round((random() * 0.3 - 0.1) * duration);
    const basePrice = promised
      ? 470
      : Math.round((duration * 1.15 + variance + (layout === "2+1" ? 90 : 0)) / 10) * 10;
    const tripDuration = duration + Math.round((random() * 40 - 10) / 5) * 5;
    // Turkey is UTC+3 all year round; we convert local time to UTC with a fixed offset.
    const departure = new Date(`${date}T${slot}:00+03:00`);
    const arrival = new Date(departure.getTime() + tripDuration * 60_000);
    const seats = buildSeats(layout, basePrice, random);
    const free = seats.filter((seat) => seat.status === "Available");
    const originStop = { city: origin, stationName: MOCK_STATIONS[o].name };
    const destinationStop = { city: destination, stationName: MOCK_STATIONS[d].name };

    return {
      localHour: Number(slot.slice(0, 2)),
      seats,
      trip: {
        id: `t-${o}${d}-${date.replaceAll("-", "")}-${String(index + 1).padStart(2, "0")}`,
        company: { id: company.id, slug: company.slug, name: company.name },
        origin: originStop,
        destination: destinationStop,
        departureAt: departure.toISOString(),
        arrivalAt: arrival.toISOString(),
        durationMinutes: tripDuration,
        price: basePrice,
        availableSeats: free.length,
        availableWindowSeats: free.filter((seat) => seat.isWindow).length,
        availableSingleSeats: free.filter((seat) => seat.isSingle).length,
        totalSeats: seats.length,
        busLayout: layout,
        amenities: company.amenities,
        status: "Scheduled",
        stops: [
          { sequence: 1, ...originStop, arrivalAt: departure.toISOString() },
          { sequence: 2, ...destinationStop, arrivalAt: arrival.toISOString() },
        ],
      },
    };
  });

  cache.set(key, trips);
  return trips;
}

/** Regenerates the trip from an id like "t-21-20261227-03". */
export function findTrip(id: string): GeneratedTrip | null {
  const match = /^t-(\d)(\d)-(\d{4})(\d{2})(\d{2})-(\d{2})$/.exec(id);
  if (!match) return null;
  const [, o, d, y, m, day] = match;
  const trips = tripsFor(CITIES[Number(o)], CITIES[Number(d)], `${y}-${m}-${day}`);
  return trips.find((item) => item.trip.id === id) ?? null;
}

/** The search result returns a summary: detail-only fields (status, stops) are dropped. */
export function toSummary(trip: TripDetail): TripSummary {
  const summary: Partial<TripDetail> = { ...trip };
  delete summary.status;
  delete summary.stops;
  return summary as TripSummary;
}
