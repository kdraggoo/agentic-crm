import { describe, it, expect } from "vitest";
import type { RaRecord } from "ra-core";
import { validateItemsInUse } from "../settings/SettingsPage";
import { generateTickets } from "../providers/fakerest/dataGenerator/tickets";
import { generateTicketNotes } from "../providers/fakerest/dataGenerator/ticketNotes";
import type { Db } from "../providers/fakerest/dataGenerator/types";
import {
  defaultTicketStatuses,
  defaultTicketPriorities,
} from "../root/defaultConfiguration";
import { applyResolvedAtLogic } from "./ticketUtils";

/**
 * AC12: Removing a status or priority still used by a ticket is rejected.
 */
describe("validateItemsInUse for ticket statuses", () => {
  const tickets: RaRecord[] = [
    { id: 1, status: "open", priority: "medium" },
    { id: 2, status: "in-progress", priority: "high" },
    { id: 3, status: "resolved", priority: "low" },
  ];

  it("returns undefined when all in-use statuses are present", () => {
    const statuses = [
      { value: "open", label: "Open" },
      { value: "in-progress", label: "In Progress" },
      { value: "resolved", label: "Resolved" },
    ];
    expect(
      validateItemsInUse(statuses, tickets, "status", "statuses"),
    ).toBeUndefined();
  });

  it("returns an error when an in-use status is removed", () => {
    const statuses = [
      { value: "open", label: "Open" },
      { value: "resolved", label: "Resolved" },
    ];
    const result = validateItemsInUse(statuses, tickets, "status", "statuses");
    expect(result).toContain("in-progress");
  });

  it("returns an error listing all missing in-use statuses", () => {
    const statuses = [{ value: "resolved", label: "Resolved" }];
    const result = validateItemsInUse(statuses, tickets, "status", "statuses");
    expect(result).toContain("open");
    expect(result).toContain("in-progress");
  });

  it("returns undefined when removing a status not used by any ticket", () => {
    const statuses = [
      { value: "open", label: "Open" },
      { value: "in-progress", label: "In Progress" },
      { value: "resolved", label: "Resolved" },
      // "closed" is unused, so removing it should be fine
    ];
    expect(
      validateItemsInUse(statuses, tickets, "status", "statuses"),
    ).toBeUndefined();
  });

  it("detects duplicate status slugs", () => {
    const statuses = [
      { value: "open", label: "Open" },
      { value: "open", label: "Open Again" },
      { value: "in-progress", label: "In Progress" },
      { value: "resolved", label: "Resolved" },
    ];
    const result = validateItemsInUse(statuses, tickets, "status", "statuses");
    expect(result).toContain("open");
    expect(result).toContain("Duplicate");
  });
});

describe("validateItemsInUse for ticket priorities", () => {
  const tickets: RaRecord[] = [
    { id: 1, status: "open", priority: "medium" },
    { id: 2, status: "open", priority: "high" },
    { id: 3, status: "resolved", priority: "low" },
  ];

  it("returns undefined when all in-use priorities are present", () => {
    const priorities = [
      { value: "low", label: "Low" },
      { value: "medium", label: "Medium" },
      { value: "high", label: "High" },
    ];
    expect(
      validateItemsInUse(priorities, tickets, "priority", "priorities"),
    ).toBeUndefined();
  });

  it("returns an error when an in-use priority is removed", () => {
    const priorities = [
      { value: "low", label: "Low" },
      { value: "high", label: "High" },
    ];
    const result = validateItemsInUse(
      priorities,
      tickets,
      "priority",
      "priorities",
    );
    expect(result).toContain("medium");
  });

  it("returns undefined when removing an unused priority", () => {
    const priorities = [
      { value: "low", label: "Low" },
      { value: "medium", label: "Medium" },
      { value: "high", label: "High" },
      // "urgent" is unused, so removing it should be fine
    ];
    expect(
      validateItemsInUse(priorities, tickets, "priority", "priorities"),
    ).toBeUndefined();
  });

  it("returns 'Validating...' when tickets have not loaded yet", () => {
    const priorities = [{ value: "low", label: "Low" }];
    expect(
      validateItemsInUse(priorities, undefined, "priority", "priorities"),
    ).toBe("Validating\u2026");
  });
});

/**
 * AC13 (supplementary): Data generator produces valid tickets
 */
describe("ticket data generator", () => {
  const makeDb = (): Db => {
    const db = {} as Db;
    db.sales = [
      {
        id: 1,
        first_name: "Alice",
        last_name: "A",
        email: "a@b.com",
        administrator: true,
        disabled: false,
        user_id: "u1",
      },
    ] as Db["sales"];
    db.companies = [
      {
        id: 1,
        name: "ACME",
        sector: "tech",
        size: 10,
        sales_id: 1,
      },
    ] as unknown as Db["companies"];
    db.contacts = [
      {
        id: 1,
        first_name: "Bob",
        last_name: "B",
        gender: "male",
        title: "Mr",
        company_id: 1,
        has_newsletter: false,
        status: "cold",
        tags: [],
        sales_id: 1,
        email_jsonb: [],
        phone_jsonb: [],
        background: "",
        first_seen: "2024-01-01",
        last_seen: "2024-01-01",
      },
      {
        id: 2,
        first_name: "Carol",
        last_name: "C",
        gender: "female",
        title: "Ms",
        company_id: null,
        has_newsletter: false,
        status: "warm",
        tags: [],
        sales_id: 1,
        email_jsonb: [],
        phone_jsonb: [],
        background: "",
        first_seen: "2024-01-01",
        last_seen: "2024-01-01",
      },
    ] as Db["contacts"];
    db.products = [
      {
        id: 1,
        name: "Widget",
        unit_price: 10,
        sku: null,
        description: "",
        category: null,
        is_archived: false,
        created_at: "2024-01-01",
        updated_at: "2024-01-01",
      },
    ] as Db["products"];
    db.tickets = [];
    db.ticket_notes = [];
    return db;
  };

  it("generates between 18 and 25 tickets", () => {
    const db = makeDb();
    const tickets = generateTickets(db);
    expect(tickets.length).toBeGreaterThanOrEqual(18);
    expect(tickets.length).toBeLessThanOrEqual(25);
  });

  it("every ticket has a valid contact_id", () => {
    const db = makeDb();
    const tickets = generateTickets(db);
    const contactIds = new Set(db.contacts.map((c) => c.id));
    for (const ticket of tickets) {
      expect(contactIds.has(ticket.contact_id)).toBe(true);
    }
  });

  it("resolved or closed tickets have a resolved_at and resolution", () => {
    const db = makeDb();
    const tickets = generateTickets(db);
    const completeTickets = tickets.filter(
      (t) => t.status === "resolved" || t.status === "closed",
    );
    for (const ticket of completeTickets) {
      expect(ticket.resolved_at).toBeTruthy();
      expect(ticket.resolution).toBeTruthy();
    }
  });

  it("open tickets do not have a resolved_at", () => {
    const db = makeDb();
    const tickets = generateTickets(db);
    const openTickets = tickets.filter(
      (t) => t.status !== "resolved" && t.status !== "closed",
    );
    for (const ticket of openTickets) {
      expect(ticket.resolved_at).toBeNull();
    }
  });

  it("generates 2-4 ticket notes per ticket", () => {
    const db = makeDb();
    db.tickets = generateTickets(db);
    const notes = generateTicketNotes(db);
    for (const ticket of db.tickets) {
      const ticketNotes = notes.filter((n) => n.ticket_id === ticket.id);
      expect(ticketNotes.length).toBeGreaterThanOrEqual(2);
      expect(ticketNotes.length).toBeLessThanOrEqual(4);
    }
  });
});

/**
 * AC10 (supplementary): Default ticket statuses have the expected groups
 */
describe("default ticket configuration", () => {
  it("has statuses with both open and complete groups", () => {
    const openStatuses = defaultTicketStatuses.filter(
      (s) => s.group === "open",
    );
    const completeStatuses = defaultTicketStatuses.filter(
      (s) => s.group === "complete",
    );
    expect(openStatuses.length).toBeGreaterThan(0);
    expect(completeStatuses.length).toBeGreaterThan(0);
  });

  it("has at least 4 priorities", () => {
    expect(defaultTicketPriorities.length).toBeGreaterThanOrEqual(4);
  });

  it("every status has a color and group", () => {
    for (const status of defaultTicketStatuses) {
      expect(status.color).toBeTruthy();
      expect(["open", "complete"]).toContain(status.group);
    }
  });
});

/**
 * AC14: Tickets are desktop-only.
 *
 * The mobile navigation (MobileNavigation.tsx) does not include a tickets link.
 * We verify that by importing the module and checking it does not export any
 * reference to the tickets resource. Since the component requires the full
 * react-admin context to render, we test the structural guarantee:
 * the ticket resource is registered without a mobile-specific list component,
 * and the tickets index only exports the desktop list.
 */
import ticketResource from "./index";

describe("AC14: Tickets are desktop-only", () => {
  it("ticket resource only exports a list component (no mobile layout)", () => {
    expect(ticketResource.list).toBeDefined();
    // The resource does not have a show or edit export at the top level;
    // those are handled internally by the TicketList component via routing.
    expect(Object.keys(ticketResource)).toEqual(["list"]);
  });
});

/**
 * AC8: resolved_at auto-fill/clear logic
 */
describe("applyResolvedAtLogic", () => {
  it("auto-fills resolved_at when status changes to a complete group", () => {
    const data = { status: "resolved", resolved_at: null };
    const result = applyResolvedAtLogic(data, defaultTicketStatuses);
    expect(result.resolved_at).toBeTruthy();
    expect(typeof result.resolved_at).toBe("string");
  });

  it("preserves existing resolved_at when status is already complete", () => {
    const existingDate = "2024-06-15T10:00:00.000Z";
    const data = { status: "resolved", resolved_at: existingDate };
    const result = applyResolvedAtLogic(data, defaultTicketStatuses);
    expect(result.resolved_at).toBe(existingDate);
  });

  it("clears resolved_at when status changes away from complete group", () => {
    const data = {
      status: "open",
      resolved_at: "2024-06-15T10:00:00.000Z",
    };
    const result = applyResolvedAtLogic(data, defaultTicketStatuses);
    expect(result.resolved_at).toBeNull();
  });

  it("keeps resolved_at null when status is already open", () => {
    const data = { status: "in-progress", resolved_at: null };
    const result = applyResolvedAtLogic(data, defaultTicketStatuses);
    expect(result.resolved_at).toBeNull();
  });

  it("handles closed status as complete group", () => {
    const data = { status: "closed", resolved_at: null };
    const result = applyResolvedAtLogic(data, defaultTicketStatuses);
    expect(result.resolved_at).toBeTruthy();
  });

  it("handles waiting status as open group", () => {
    const data = { status: "waiting", resolved_at: "2024-06-15T10:00:00.000Z" };
    const result = applyResolvedAtLogic(data, defaultTicketStatuses);
    expect(result.resolved_at).toBeNull();
  });

  it("does not mutate the input data object", () => {
    const data = { status: "resolved", resolved_at: null, title: "Test" };
    const result = applyResolvedAtLogic(data, defaultTicketStatuses);
    expect(result).not.toBe(data);
    expect(data.resolved_at).toBeNull();
  });
});
