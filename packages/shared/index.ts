import { z } from "zod";
export const cities = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Pune",
  "Chennai",
] as const;
export const diets = ["veg", "jain", "eggetarian", "nonveg"] as const;
export const states = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];
export const diet = z.enum(diets),
  city = z.enum(cities),
  allergens = z.array(z.string().trim().min(1).max(40)).max(20),
  money = z.number().int().positive().max(1000000);
export const profile = z.strictObject({
  diet,
  city,
  allergens,
  budget: money.nullable().optional(),
});
export const address = profile
  .extend({
    line: z.string().max(240).optional(),
    lat: z.number().min(-90).max(90).nullable().optional(),
    lng: z.number().min(-180).max(180).nullable().optional(),
  })
  .refine(
    (v) => (v.lat == null) === (v.lng == null),
    "Supply both coordinates",
  );
