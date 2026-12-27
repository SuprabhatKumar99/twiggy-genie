import type { Address, Restaurant } from "@prisma/client";
import { config } from "../config/index";
const centers: Record<string, number[]> = {
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Chennai: [13.0827, 80.2707],
  Pune: [18.5204, 73.8567],
};
export function travel(
  r: Pick<Restaurant, "city" | "lat" | "lng">,
  a: Address,
) {
  const [lat, lng] =
    a.city === r.city && a.lat != null && a.lng != null
      ? [a.lat, a.lng]
      : centers[r.city];
  const rad = Math.PI / 180,
    h =
      Math.sin(((lat - r.lat) * rad) / 2) ** 2 +
      Math.cos(lat * rad) *
        Math.cos(r.lat * rad) *
        Math.sin(((lng - r.lng) * rad) / 2) ** 2;
  return Math.ceil(
    (12742 * Math.asin(Math.sqrt(Math.min(1, h))) * 60) / config.SPEED,
  );
}
