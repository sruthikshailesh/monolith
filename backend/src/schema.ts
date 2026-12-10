import { t, type Static } from "elysia";

export const bookingSchema = t.Object({
  name: t.String({ minLength: 2, maxLength: 100 }),
  email: t.String({ format: "email", maxLength: 200 }),
  phone: t.String({ pattern: "^[0-9+()\\-\\s]{7,20}$" }),
  preferredDate: t.Optional(t.String({ maxLength: 10 })),
  apartment: t.Optional(t.String({ maxLength: 20 })),
  message: t.Optional(t.String({ maxLength: 2000 })),
  stay: t.Optional(
    t.Object({
      checkIn: t.String({ maxLength: 10 }),
      checkOut: t.String({ maxLength: 10 }),
      nights: t.Integer({ minimum: 1, maximum: 365 }),
      guests: t.Integer({ minimum: 1, maximum: 10 }),
      nightlyRate: t.Number({ minimum: 0 }),
      total: t.Number({ minimum: 0 }),
    }),
  ),
});

export type Booking = Static<typeof bookingSchema>;
