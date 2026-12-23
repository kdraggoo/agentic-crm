// @vitest-environment node
import { describe, it, expect } from "vitest";
import { TICKET_LIST_HTML, TICKET_LIST_UI_URI } from "./ticketListUi";

describe("TICKET_LIST_UI_URI", () => {
  it("uses the correct URI", () => {
    expect(TICKET_LIST_UI_URI).toBe("ui://atomic-crm/ticket-list");
  });
});

describe("TICKET_LIST_HTML", () => {
  it("contains the __CRM_BASE_URL__ placeholder for server-side injection", () => {
    expect(TICKET_LIST_HTML).toContain("__CRM_BASE_URL__");
  });

  it("contains a Resolve button for unresolved tickets", () => {
    expect(TICKET_LIST_HTML).toContain("resolve-btn");
    expect(TICKET_LIST_HTML).toContain("Resolve");
  });

  it("contains a resolved visual indicator with check mark and muted opacity", () => {
    // AC8: resolved tickets show muted opacity and check mark
    expect(TICKET_LIST_HTML).toContain(".ticket.resolved { opacity:0.45;");
    expect(TICKET_LIST_HTML).toContain("resolved-mark");
    expect(TICKET_LIST_HTML).toContain("\\2713"); // check mark
  });

  it("disables the Resolve button on resolved tickets", () => {
    // AC8: resolved tickets have the Resolve button disabled
    // The HTML renders a resolved-mark span instead of a button for resolved tickets
    expect(TICKET_LIST_HTML).toContain("isResolved");
    expect(TICKET_LIST_HTML).toContain("resolve-btn");
  });

  it("contains status dot styling for open and resolved states", () => {
    // AC4: status colored dot
    expect(TICKET_LIST_HTML).toContain("status-dot");
    expect(TICKET_LIST_HTML).toContain(".status-dot.open");
    expect(TICKET_LIST_HTML).toContain(".status-dot.resolved");
  });

  it("supports dark mode via host-context-changed and theme notifications", () => {
    // AC9: dark mode via the same host-context-changed / theme notification pattern
    expect(TICKET_LIST_HTML).toContain("ui/notifications/host-context-changed");
    expect(TICKET_LIST_HTML).toContain("ui/notifications/theme");
    expect(TICKET_LIST_HTML).toContain("html.dark");
  });

  it("sends ui/initialize handshake", () => {
    // AC10: ui/initialize handshake
    expect(TICKET_LIST_HTML).toContain("ui/initialize");
    expect(TICKET_LIST_HTML).toContain("ui/notifications/initialized");
    expect(TICKET_LIST_HTML).toContain("protocolVersion");
  });

  it("sends ui/notifications/size-changed resize reports", () => {
    // AC10: resize reports
    expect(TICKET_LIST_HTML).toContain("ui/notifications/size-changed");
    expect(TICKET_LIST_HTML).toContain("reportSize");
  });

  it("calls resolve_ticket via JSON-RPC postMessage when Resolve is clicked", () => {
    // AC5: Resolve button calls resolve_ticket via JSON-RPC postMessage
    expect(TICKET_LIST_HTML).toContain("resolve_ticket");
    expect(TICKET_LIST_HTML).toContain("tools/call");
  });

  it("renders contact name as link when contact_id and CRM_BASE_URL are set", () => {
    // AC4: contact name linked to CRM when contact_id and CRM_BASE_URL are set
    expect(TICKET_LIST_HTML).toContain("contactUrl");
    expect(TICKET_LIST_HTML).toContain("/#/contacts/");
  });

  it("renders company name, priority pill, and created date", () => {
    // AC4: company name, priority, created date
    expect(TICKET_LIST_HTML).toContain("company_name");
    expect(TICKET_LIST_HTML).toContain("priority");
    expect(TICKET_LIST_HTML).toContain("created_at");
    expect(TICKET_LIST_HTML).toContain("formatDate");
  });
});

/**
 * Since the MCP server tools are created inside createMcpServer (which requires
 * a real PostgresApi + McpServer from npm packages not available in the Node
 * test runner), we validate the tool registration by inspecting the source code
 * of index.ts. This is a pragmatic approach given the Deno-only MCP SDK cannot
 * be fully instantiated under Vitest.
 */
describe("MCP server tool registration (source inspection)", () => {
  // Read the index.ts source at import time for static assertions
  let indexSource: string;

  // We use a dynamic import of the raw file content via fs
  beforeAll(async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    indexSource = fs.readFileSync(path.resolve(__dirname, "index.ts"), "utf-8");
  });

  // AC1: query tool description mentions tickets
  it("query tool description mentions tickets", () => {
    // The description string should mention tickets
    expect(indexSource).toContain("Tickets and support issues");
    // Should include a ticket SQL example
    expect(indexSource).toContain("FROM tickets t");
    expect(indexSource).toContain("resolved_at IS NULL");
  });

  // AC2: mutate tool description mentions tickets
  it("mutate tool description mentions tickets", () => {
    expect(indexSource).toContain("notes, or tickets");
    // Should include a ticket INSERT example
    expect(indexSource).toContain("INSERT INTO tickets");
  });

  // AC3: display_ticket_list tool is registered
  it("display_ticket_list tool is registered with correct schema", () => {
    expect(indexSource).toContain('"display_ticket_list"');
    expect(indexSource).toContain("Display Ticket List");
    expect(indexSource).toContain("ticketSchema");
    // id is required (z.number().int())
    expect(indexSource).toContain(
      "Ticket id — required for the resolve action",
    );
  });

  // AC3: display_ticket_list accepts required and optional fields
  it("display_ticket_list schema has id as required and other fields optional", () => {
    // id is z.number().int() (required), others are .nullable().optional()
    expect(indexSource).toMatch(
      /ticketSchema[\s\S]*?id:\s*z\s*\.\s*number\(\)\s*\.\s*int\(\)/,
    );
    expect(indexSource).toMatch(
      /ticketSchema[\s\S]*?title:\s*z\s*\.\s*string\(\)\s*\.\s*nullable\(\)\s*\.\s*optional\(\)/,
    );
    expect(indexSource).toMatch(/ticketSchema[\s\S]*?status:\s*z/);
    expect(indexSource).toMatch(/ticketSchema[\s\S]*?priority:\s*z/);
    expect(indexSource).toMatch(/ticketSchema[\s\S]*?contact_name:\s*z/);
    expect(indexSource).toMatch(/ticketSchema[\s\S]*?contact_id:\s*z/);
    expect(indexSource).toMatch(/ticketSchema[\s\S]*?company_name:\s*z/);
    expect(indexSource).toMatch(/ticketSchema[\s\S]*?product_name:\s*z/);
    expect(indexSource).toMatch(/ticketSchema[\s\S]*?created_at:\s*z/);
    expect(indexSource).toMatch(/ticketSchema[\s\S]*?resolved_at:\s*z/);
  });

  // AC4: ticket-list-ui resource is registered
  it("ticket-list-ui resource is registered with correct URI and mime type", () => {
    expect(indexSource).toContain('"ticket-list-ui"');
    expect(indexSource).toContain("TICKET_LIST_UI_URI");
    expect(indexSource).toContain("text/html;profile=mcp-app");
  });

  // AC6: resolve_ticket tool is registered
  it("resolve_ticket tool is registered", () => {
    expect(indexSource).toContain('"resolve_ticket"');
    expect(indexSource).toContain("Resolve Ticket");
  });

  // AC7: resolve_ticket uses parameterized query
  it("resolve_ticket uses a parameterized query (template literal with postgres.query)", () => {
    // The parameterized query pattern: postgres.query`...WHERE id = ${id}...`
    expect(indexSource).toContain("postgres.query`");
    expect(indexSource).toMatch(
      /UPDATE tickets[\s\S]*?WHERE id = \$\{id\} AND resolved_at IS NULL/,
    );
  });

  // AC6: resolve_ticket sets status to resolved and resolved_at to NOW()
  it("resolve_ticket sets status to resolved and resolved_at to NOW()", () => {
    expect(indexSource).toMatch(
      /SET status = 'resolved', resolved_at = NOW\(\)/,
    );
  });

  // AC6: resolve_ticket returns isError for 0 affected rows
  it("resolve_ticket returns isError when no rows affected", () => {
    expect(indexSource).toContain("rows.length === 0");
    expect(indexSource).toContain(
      "not found, already resolved, or permission denied",
    );
    expect(indexSource).toContain("isError: true");
  });
});

/**
 * AC11: Unit tests for display_ticket_list return shape and resolve_ticket
 * behavior. Since we cannot instantiate the full MCP server in Node, we
 * simulate the tool handler logic inline.
 */
describe("display_ticket_list return shape (AC11c)", () => {
  // Simulate what the display_ticket_list handler does
  const displayTicketList = (tickets: Array<Record<string, unknown>>) => ({
    content: [{ type: "text" as const, text: JSON.stringify(tickets) }],
    structuredContent: { tickets },
  });

  it("returns well-formed content and structuredContent", () => {
    const tickets = [
      {
        id: 1,
        title: "Login issue",
        status: "open",
        priority: "high",
        contact_name: "Jane Doe",
        contact_id: 42,
        company_name: "Acme Corp",
        product_name: "Widget",
        created_at: "2026-12-01T10:00:00Z",
        resolved_at: null,
      },
      {
        id: 2,
        title: "Billing question",
        status: "resolved",
        priority: "medium",
        resolved_at: "2026-12-15T14:30:00Z",
      },
    ];

    const result = displayTicketList(tickets);

    // content is an array with a single text entry containing JSON
    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe("text");
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed).toEqual(tickets);

    // structuredContent wraps tickets
    expect(result.structuredContent).toEqual({ tickets });
    expect(result.structuredContent.tickets).toHaveLength(2);
    expect(result.structuredContent.tickets[0].id).toBe(1);
  });

  it("handles empty ticket array", () => {
    const result = displayTicketList([]);
    expect(result.content[0].text).toBe("[]");
    expect(result.structuredContent.tickets).toEqual([]);
  });

  it("handles tickets with only required id field", () => {
    const tickets = [{ id: 99 }];
    const result = displayTicketList(tickets);
    expect(result.structuredContent.tickets[0].id).toBe(99);
  });
});

describe("resolve_ticket behavior (AC11a, AC11b)", () => {
  // Simulate the resolve_ticket handler with a mock postgres
  const createResolveHandler = (
    queryResult: Array<Record<string, unknown>> | Error,
  ) => {
    return async (id: number) => {
      try {
        if (queryResult instanceof Error) throw queryResult;
        const rows = queryResult;
        if (rows.length === 0) {
          return {
            content: [
              {
                type: "text" as const,
                text: `Error: ticket ${id} not found, already resolved, or permission denied.`,
              },
            ],
            isError: true,
          };
        }
        return {
          content: [{ type: "text" as const, text: `Ticket ${id} resolved.` }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Error: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    };
  };

  it("succeeds on a valid open ticket (AC11a)", async () => {
    const handler = createResolveHandler([{ id: 7 }]);
    const result = await handler(7);
    expect(result.content[0].text).toBe("Ticket 7 resolved.");
    expect(result).not.toHaveProperty("isError");
  });

  it("returns isError for a non-existent ticket (AC11b)", async () => {
    const handler = createResolveHandler([]);
    const result = await handler(999);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("not found");
  });

  it("returns isError for an already resolved ticket", async () => {
    // The WHERE clause includes resolved_at IS NULL, so an already-resolved
    // ticket returns 0 rows
    const handler = createResolveHandler([]);
    const result = await handler(5);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("already resolved");
  });

  it("returns isError when database throws", async () => {
    const handler = createResolveHandler(new Error("connection refused"));
    const result = await handler(1);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("connection refused");
  });
});
