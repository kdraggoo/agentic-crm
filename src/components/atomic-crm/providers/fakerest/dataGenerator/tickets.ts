import { datatype, lorem, random } from "faker/locale/en_US";

import type { Db } from "./types";
import { randomDate, weightedArrayElement } from "./utils";

const STATUSES = ["open", "in-progress", "waiting", "resolved", "closed"];
const PRIORITIES = ["low", "medium", "high", "urgent"];

export const generateTickets = (db: Db) => {
  const count = datatype.number({ min: 18, max: 25 });
  return Array.from(Array(count).keys()).map((id) => {
    const contact = random.arrayElement(db.contacts);
    const sale = random.arrayElement(db.sales);
    const status = weightedArrayElement(
      STATUSES,
      [25, 30, 15, 20, 10],
    ) as string;
    const priority = weightedArrayElement(
      PRIORITIES,
      [20, 40, 25, 15],
    ) as string;
    const createdAt = randomDate().toISOString();
    const isComplete = status === "resolved" || status === "closed";

    return {
      id,
      title: lorem.sentence(datatype.number({ min: 3, max: 8 })),
      description: lorem.paragraphs(datatype.number({ min: 1, max: 3 })),
      contact_id: contact.id,
      company_id: contact.company_id ?? null,
      product_id:
        db.products.length > 0 && datatype.boolean()
          ? random.arrayElement(db.products).id
          : null,
      status,
      priority,
      resolution: isComplete ? lorem.paragraph() : null,
      resolved_at: isComplete
        ? randomDate(new Date(createdAt)).toISOString()
        : null,
      sales_id: sale.id,
      created_at: createdAt,
      updated_at: randomDate(new Date(createdAt)).toISOString(),
    };
  });
};
