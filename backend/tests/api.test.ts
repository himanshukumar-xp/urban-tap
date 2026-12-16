import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import app from "../src/app";
import { prisma } from "../src/lib/prisma";

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const customerEmail = `phase4-${runId}-customer@example.com`;
const providerAEmail = `phase4-${runId}-provider-a@example.com`;
const providerBEmail = `phase4-${runId}-provider-b@example.com`;

// Unique future date per run (14-193 days ahead) so repeat runs never collide.
const runOffset = runId.split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 180;
const future = new Date();
future.setDate(future.getDate() + 14 + runOffset);
const futureDate = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, "0")}-${String(future.getDate()).padStart(2, "0")}`;

const createdBookingIds: string[] = [];

let customerToken = "";
let providerAToken = "";
let providerBToken = "";
let providerAId = "";
let serviceId = "";
let serviceBasePrice = 0;
let secondServiceId = "";
let guardBookingId = "";

async function createBooking(slot: string, bookingServiceId: string = serviceId): Promise<string> {
  const res = await request(app)
    .post("/api/bookings")
    .set("Authorization", `Bearer ${customerToken}`)
    .send({
      serviceId: bookingServiceId,
      address: "Phase 4 test address, Pune",
      scheduledDate: futureDate,
      timeSlot: slot,
    })
    .expect(201);
  const id = res.body.booking.id as string;
  createdBookingIds.push(id);
  return id;
}

beforeAll(async () => {
  const service = await prisma.service.findFirstOrThrow({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
  });
  serviceId = service.id;
  serviceBasePrice = service.basePrice;

  const secondService = await prisma.service.findFirstOrThrow({
    where: { isActive: true, id: { not: service.id } },
    orderBy: { createdAt: "asc" },
  });
  secondServiceId = secondService.id;

  const customer = await request(app)
    .post("/api/auth/register")
    .send({ name: "Phase4 Customer", email: customerEmail, password: "secret6", phone: "9000000001", role: "CUSTOMER" })
    .expect(201);
  customerToken = customer.body.token as string;

  const providerA = await request(app)
    .post("/api/auth/register")
    .send({ name: "Phase4 Provider A", email: providerAEmail, password: "secret6", phone: "9000000002", role: "PROVIDER" })
    .expect(201);
  providerAToken = providerA.body.token as string;
  providerAId = providerA.body.user.id as string;

  const providerB = await request(app)
    .post("/api/auth/register")
    .send({ name: "Phase4 Provider B", email: providerBEmail, password: "secret6", phone: "9000000003", role: "PROVIDER" })
    .expect(201);
  providerBToken = providerB.body.token as string;

  // Approve both providers directly (admin approval is out of scope for these suites).
  await prisma.user.updateMany({
    where: { email: { in: [providerAEmail, providerBEmail] } },
    data: { providerStatus: "APPROVED" },
  });

  // Shared ACCEPTED booking (owned by customer, assigned to Provider A) for guard suites.
  guardBookingId = await createBooking("16:00-18:00");
  await request(app)
    .patch(`/api/bookings/${guardBookingId}/accept`)
    .set("Authorization", `Bearer ${providerAToken}`)
    .expect(200);
});

afterAll(async () => {
  if (createdBookingIds.length > 0) {
    await prisma.review.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
    await prisma.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
  }
  await prisma.user.deleteMany({
    where: { email: { in: [customerEmail, providerAEmail, providerBEmail] } },
  });
  await prisma.$disconnect();
});

describe("403 Role & Ownership Guards", () => {
  it("customer calling GET /api/admin/metrics gets 403", async () => {
    const res = await request(app)
      .get("/api/admin/metrics")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(403);
    expect(typeof res.body.error).toBe("string");
  });

  it("customer calling GET /api/bookings/available gets 403", async () => {
    await request(app)
      .get("/api/bookings/available")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(403);
  });

  it("Provider B patching status of Provider A booking gets 403", async () => {
    const res = await request(app)
      .patch(`/api/bookings/${guardBookingId}/status`)
      .set("Authorization", `Bearer ${providerBToken}`)
      .send({ status: "IN_PROGRESS" })
      .expect(403);
    expect(res.body.error).toBe("You are not assigned to this booking");
  });
});

describe("Invalid Booking Status Transitions", () => {
  it("Provider A marking ACCEPTED directly COMPLETED gets 400", async () => {
    const res = await request(app)
      .patch(`/api/bookings/${guardBookingId}/status`)
      .set("Authorization", `Bearer ${providerAToken}`)
      .send({ status: "COMPLETED" })
      .expect(400);
    expect(res.body.error).toBe("Invalid booking status transition");
  });

  it("customer cancelling an ACCEPTED booking gets 400", async () => {
    const res = await request(app)
      .patch(`/api/bookings/${guardBookingId}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(400);
    expect(res.body.error).toBe("Only pending bookings can be cancelled by customer");
  });
});

describe("Duplicate Customer Slot Guard", () => {
  it("same customer + service + date + 09:00-11:00 twice gives 201 then 409", async () => {
    const first = await request(app)
      .post("/api/bookings")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        serviceId,
        address: "Phase 4 test address, Pune",
        scheduledDate: futureDate,
        timeSlot: "09:00-11:00",
      })
      .expect(201);
    expect(first.body.booking.status).toBe("PENDING");
    expect(first.body.booking.priceSnapshot).toBe(serviceBasePrice);
    createdBookingIds.push(first.body.booking.id as string);

    const second = await request(app)
      .post("/api/bookings")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        serviceId,
        address: "Phase 4 test address, Pune",
        scheduledDate: futureDate,
        timeSlot: "09:00-11:00",
      })
      .expect(409);
    expect(second.body.error).toBe("You already have a booking for this service and time slot");
  });
});

describe("Overlapping Provider Slot Guard", () => {
  let firstBookingId = "";
  let secondBookingId = "";

  beforeAll(async () => {
    firstBookingId = await createBooking("11:00-13:00");
    // Different service (same customer/date/slot) so the duplicate-customer guard does not fire on creation.
    secondBookingId = await createBooking("11:00-13:00", secondServiceId);
  });

  it("Provider A accepts the first pending booking", async () => {
    const res = await request(app)
      .patch(`/api/bookings/${firstBookingId}/accept`)
      .set("Authorization", `Bearer ${providerAToken}`)
      .expect(200);
    expect(res.body.booking.status).toBe("ACCEPTED");
    expect(res.body.booking.providerId).toBe(providerAId);
  });

  it("Provider A accepting the overlapping second booking gets 409", async () => {
    const res = await request(app)
      .patch(`/api/bookings/${secondBookingId}/accept`)
      .set("Authorization", `Bearer ${providerAToken}`)
      .expect(409);
    expect(res.body.error).toBe("You already have an overlapping booking in this time slot");
  });
});

describe("Post-Completion Review Guards", () => {
  let bookingId = "";

  beforeAll(async () => {
    bookingId = await createBooking("14:00-16:00");
    await request(app)
      .patch(`/api/bookings/${bookingId}/accept`)
      .set("Authorization", `Bearer ${providerAToken}`)
      .expect(200);
  });

  it("customer reviewing an ACCEPTED (not completed) booking gets 400", async () => {
    const res = await request(app)
      .post(`/api/bookings/${bookingId}/review`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ rating: 5, comment: "Too soon to review" })
      .expect(400);
    expect(res.body.error).toBe("You can only review a completed booking");
  });

  it("provider transitions ACCEPTED -> IN_PROGRESS", async () => {
    const res = await request(app)
      .patch(`/api/bookings/${bookingId}/status`)
      .set("Authorization", `Bearer ${providerAToken}`)
      .send({ status: "IN_PROGRESS" })
      .expect(200);
    expect(res.body.booking.status).toBe("IN_PROGRESS");
  });

  it("provider transitions IN_PROGRESS -> COMPLETED", async () => {
    const res = await request(app)
      .patch(`/api/bookings/${bookingId}/status`)
      .set("Authorization", `Bearer ${providerAToken}`)
      .send({ status: "COMPLETED" })
      .expect(200);
    expect(res.body.booking.status).toBe("COMPLETED");
  });

  it("customer submits a 5-star review", async () => {
    const res = await request(app)
      .post(`/api/bookings/${bookingId}/review`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ rating: 5, comment: "Excellent service" })
      .expect(201);
    expect(res.body.review.rating).toBe(5);
    expect(res.body.review.bookingId).toBe(bookingId);
  });

  it("customer submitting a second review gets 409", async () => {
    const res = await request(app)
      .post(`/api/bookings/${bookingId}/review`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ rating: 5, comment: "Reviewing twice" })
      .expect(409);
    expect(res.body.error).toBe("This booking has already been reviewed");
  });
});
