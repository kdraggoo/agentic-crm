import { format } from "date-fns";

import type { TicketStatus } from "../types";

const isoDateStringRegex = /^\d{4}-\d{2}-\d{2}$/;

export function formatISODateString(dateString: string) {
  // Handle full ISO datetime strings by extracting just the date part
  const datePart = dateString.slice(0, 10);
  if (!isoDateStringRegex.test(datePart)) {
    return dateString;
  }
  const [year, month, day] = datePart.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return format(date, "PP");
}

/**
 * AC8: When saving a ticket, auto-fill resolved_at if the status is in the
 * 'complete' group and it was not already set; clear resolved_at when the
 * status moves away from the 'complete' group.
 */
export function applyResolvedAtLogic(
  data: Record<string, unknown>,
  ticketStatuses: TicketStatus[],
): Record<string, unknown> {
  const statusValue = data.status as string | undefined;
  const statusObj = ticketStatuses.find((s) => s.value === statusValue);
  const isComplete = statusObj?.group === "complete";

  if (isComplete) {
    return {
      ...data,
      resolved_at: data.resolved_at || new Date().toISOString(),
    };
  }

  return {
    ...data,
    resolved_at: null,
  };
}
