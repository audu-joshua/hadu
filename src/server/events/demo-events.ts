import type { EventRecord } from "@/features/events/types";

function dateInYola(daysFromToday: number, hour: number): string {
  const today = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Africa/Lagos",
  })
    .format(new Date())
    .split("-")
    .map(Number);
  const [year, month, day] = today;
  const timestamp = Date.UTC(year, month - 1, day + daysFromToday, hour - 1);

  return new Date(timestamp).toISOString();
}

export function createDemoEvents(): EventRecord[] {
  return [
    {
      id: "demo-rhythm-yola",
      slug: "rhythm-in-yola",
      title: "Rhythm in Yola",
      summary: "An easy-going evening of live music and local sounds.",
      description:
        "A made-up example event for the product preview: a warm evening of live sets, new sounds, and good company. Event details and venue are illustrative only.",
      category: "Music & live",
      startsAt: dateInYola(8, 18),
      endsAt: dateInYola(8, 22),
      venue: { name: "Sample venue", area: "Jimeta" },
      organizerName: "Sample Yola Collective",
      ticketTypes: [
        {
          name: "General entry",
          price: 2500,
          quantity: 100,
          salesStartAt: null,
          salesEndAt: null,
          minPerOrder: 1,
          maxPerOrder: 10,
        },
        {
          name: "Front row",
          price: 5000,
          quantity: 30,
          salesStartAt: null,
          salesEndAt: null,
          minPerOrder: 1,
          maxPerOrder: 10,
        },
      ],
      posterTheme: "sunset",
      posterEyebrow: "An evening of",
      posterTitle: ["Good", "Rhythm"],
      payoutReady: false,
      status: "published",
      isDemo: true,
    },
    {
      id: "demo-makers-market",
      slug: "makers-market",
      title: "The Makers Market",
      summary: "Meet local makers, browse small-batch finds, and slow down.",
      description:
        "A fictional community market created to demonstrate an event detail page. The listing, organiser, venue, ticket options, and schedule are sample content.",
      category: "Arts & culture",
      startsAt: dateInYola(13, 11),
      endsAt: dateInYola(13, 17),
      venue: { name: "Sample garden", area: "Yola North" },
      organizerName: "Sample Makers Club",
      ticketTypes: [
        {
          name: "Market entry",
          price: 0,
          quantity: 100,
          salesStartAt: null,
          salesEndAt: null,
          minPerOrder: 1,
          maxPerOrder: 10,
        },
      ],
      posterTheme: "garden",
      posterEyebrow: "Gather, browse,",
      posterTitle: ["Meet", "Your Makers"],
      payoutReady: false,
      status: "published",
      isDemo: true,
    },
    {
      id: "demo-create-connect",
      slug: "create-and-connect",
      title: "Create & Connect",
      summary: "A creative afternoon for ideas, people, and fresh starts.",
      description:
        "A fictional creative workshop to showcase the event discovery experience. This sample listing is not accepting reservations.",
      category: "Workshops",
      startsAt: dateInYola(20, 14),
      endsAt: dateInYola(20, 17),
      venue: { name: "Sample studio", area: "Jimeta" },
      organizerName: "Sample Creative Yola",
      ticketTypes: [
        {
          name: "Workshop seat",
          price: 3000,
          quantity: 40,
          salesStartAt: null,
          salesEndAt: null,
          minPerOrder: 1,
          maxPerOrder: 10,
        },
        {
          name: "Student seat",
          price: 1500,
          quantity: 20,
          salesStartAt: null,
          salesEndAt: null,
          minPerOrder: 1,
          maxPerOrder: 10,
        },
      ],
      posterTheme: "sky",
      posterEyebrow: "Make room for",
      posterTitle: ["New", "Ideas"],
      payoutReady: false,
      status: "published",
      isDemo: true,
    },
    {
      id: "demo-weekend-social",
      slug: "weekend-social",
      title: "The Weekend Social",
      summary: "Good company, easy conversation, and a reason to dress up.",
      description:
        "An illustrative nightlife listing for the product preview. Times, venue and ticket prices are sample details, not a real event offer.",
      category: "Nightlife",
      startsAt: dateInYola(26, 19),
      endsAt: dateInYola(27, 1),
      venue: { name: "Sample rooftop", area: "Yola North" },
      organizerName: "Sample Social Club",
      ticketTypes: [
        {
          name: "General entry",
          price: 3500,
          quantity: 100,
          salesStartAt: null,
          salesEndAt: null,
          minPerOrder: 1,
          maxPerOrder: 10,
        },
        {
          name: "Group of four",
          price: 12000,
          quantity: 25,
          salesStartAt: null,
          salesEndAt: null,
          minPerOrder: 1,
          maxPerOrder: 10,
        },
      ],
      posterTheme: "night",
      posterEyebrow: "Make a night of",
      posterTitle: ["Your", "Weekend"],
      payoutReady: false,
      status: "published",
      isDemo: true,
    },
  ];
}
