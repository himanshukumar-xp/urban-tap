import bcrypt from "bcryptjs";

import { prisma } from "../src/lib/prisma";

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const demoUsers = [
  {
    name: "Admin User",
    email: "admin@urbanmvp.com",
    password: "Admin@123",
    role: "ADMIN" as const,
    providerStatus: null,
  },
  {
    name: "Demo Customer",
    email: "customer@urbanmvp.com",
    password: "Customer@123",
    role: "CUSTOMER" as const,
    providerStatus: null,
  },
  {
    name: "Provider One",
    email: "provider1@urbanmvp.com",
    password: "Provider@123",
    role: "PROVIDER" as const,
    providerStatus: "APPROVED" as const,
  },
  {
    name: "Provider Two",
    email: "provider2@urbanmvp.com",
    password: "Provider@123",
    role: "PROVIDER" as const,
    providerStatus: "APPROVED" as const,
  },
  {
    name: "Provider Three",
    email: "provider3@urbanmvp.com",
    password: "Provider@123",
    role: "PROVIDER" as const,
    providerStatus: "PENDING" as const,
  },
];

const demoServices = [
  {
    name: "Full Home Deep Cleaning",
    category: "Home Cleaning",
    description: "Complete deep cleaning of the home including all rooms, kitchen and bathrooms.",
    basePrice: 1499,
    durationMins: 180,
  },
  {
    name: "Bathroom Deep Clean",
    category: "Home Cleaning",
    description: "Deep cleaning and descaling of bathroom tiles, fittings and fixtures.",
    basePrice: 499,
    durationMins: 60,
  },
  {
    name: "Tap & Mixer Repair",
    category: "Plumbing",
    description: "Repair or replacement of taps, mixers and related minor plumbing faults.",
    basePrice: 299,
    durationMins: 45,
  },
  {
    name: "Drain & Sink Unclogging",
    category: "Plumbing",
    description: "Clearing blocked sinks, drains and pipelines and checking for leaks.",
    basePrice: 399,
    durationMins: 60,
  },
  {
    name: "Switchboard & Socket Repair",
    category: "Electrician",
    description: "Repair and replacement of switchboards, sockets and small electrical fittings.",
    basePrice: 249,
    durationMins: 45,
  },
  {
    name: "Ceiling Fan Installation",
    category: "Electrician",
    description: "Installation of a ceiling fan including safe mounting and wiring checks.",
    basePrice: 349,
    durationMins: 60,
  },
  {
    name: "Split AC Foam-Jet Service",
    category: "AC Repair",
    description: "Foam-jet deep cleaning and servicing for a split air conditioner.",
    basePrice: 599,
    durationMins: 60,
  },
  {
    name: "AC Gas Refill & Checkup",
    category: "AC Repair",
    description: "Air-conditioner gas refill with a general cooling checkup.",
    basePrice: 2199,
    durationMins: 90,
  },
];

async function main(): Promise<void> {
  const SALT_ROUNDS = 10;

  const usersByEmail = new Map<string, { id: string }>();
  for (const user of demoUsers) {
    const passwordHash = await bcrypt.hash(user.password, SALT_ROUNDS);
    const upserted = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        passwordHash,
        role: user.role,
        providerStatus: user.providerStatus,
      },
      create: {
        name: user.name,
        email: user.email,
        passwordHash,
        role: user.role,
        providerStatus: user.providerStatus,
      },
    });
    usersByEmail.set(user.email, upserted);
  }
  console.log(`Upserted ${usersByEmail.size} demo users.`);

  const servicesByName = new Map<string, { id: string; basePrice: number }>();
  for (const service of demoServices) {
    const upserted = await prisma.service.upsert({
      where: { name: service.name },
      update: {
        category: service.category,
        description: service.description,
        basePrice: service.basePrice,
        durationMins: service.durationMins,
        isActive: true,
      },
      create: { ...service, isActive: true },
    });
    servicesByName.set(service.name, upserted);
  }
  console.log(`Upserted ${servicesByName.size} services.`);

  const bookingCount = await prisma.booking.count();
  if (bookingCount === 0) {
    const customer = usersByEmail.get("customer@urbanmvp.com");
    const provider1 = usersByEmail.get("provider1@urbanmvp.com");
    const fullHomeCleaning = servicesByName.get("Full Home Deep Cleaning");
    const tapRepair = servicesByName.get("Tap & Mixer Repair");
    const acFoamJet = servicesByName.get("Split AC Foam-Jet Service");

    if (!customer || !provider1 || !fullHomeCleaning || !tapRepair || !acFoamJet) {
      throw new Error("Seed prerequisite records are missing; cannot create sample bookings.");
    }

    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    await prisma.booking.createMany({
      data: [
        {
          customerId: customer.id,
          providerId: null,
          serviceId: fullHomeCleaning.id,
          address: "Flat 101, Demo Heights, Pune",
          scheduledDate: formatDate(tomorrow),
          timeSlot: "09:00-11:00",
          status: "PENDING",
          priceSnapshot: fullHomeCleaning.basePrice,
          notes: "Sample pending booking (seed).",
        },
        {
          customerId: customer.id,
          providerId: provider1.id,
          serviceId: tapRepair.id,
          address: "Flat 101, Demo Heights, Pune",
          scheduledDate: formatDate(tomorrow),
          timeSlot: "11:00-13:00",
          status: "ACCEPTED",
          priceSnapshot: tapRepair.basePrice,
          notes: "Sample accepted booking (seed).",
        },
        {
          customerId: customer.id,
          providerId: provider1.id,
          serviceId: acFoamJet.id,
          address: "Flat 101, Demo Heights, Pune",
          scheduledDate: formatDate(yesterday),
          timeSlot: "14:00-16:00",
          status: "COMPLETED",
          priceSnapshot: acFoamJet.basePrice,
          notes: "Sample completed booking (seed).",
        },
      ],
    });
    console.log("Seeded 3 sample bookings.");
  } else {
    console.log(`Skipped sample bookings (prisma.booking.count() = ${bookingCount}).`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
