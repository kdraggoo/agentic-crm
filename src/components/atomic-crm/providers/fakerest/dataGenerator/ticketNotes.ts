import { datatype, lorem, random } from "faker/locale/en_US";

import type { Db } from "./types";
import { randomDate } from "./utils";

export const generateTicketNotes = (db: Db) => {
  const notes: Db["ticket_notes"] = [];
  let id = 0;

  for (const ticket of db.tickets) {
    const noteCount = datatype.number({ min: 2, max: 4 });
    for (let i = 0; i < noteCount; i++) {
      notes.push({
        id: id++,
        ticket_id: ticket.id,
        text: lorem.paragraphs(datatype.number({ min: 1, max: 2 })),
        date: randomDate(new Date(ticket.created_at)).toISOString(),
        sales_id: random.arrayElement(db.sales).id,
      });
    }
  }

  return notes;
};
