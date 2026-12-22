import { generateCompanies } from "./companies";
import { generateContactNotes } from "./contactNotes";
import { generateContacts } from "./contacts";
import { generateDealNotes } from "./dealNotes";
import { generateDealProducts } from "./dealProducts";
import { generateDeals } from "./deals";
import { generateProducts } from "./products";
import { finalize } from "./finalize";
import { generateSales } from "./sales";
import { generateTags } from "./tags";
import { generateTasks } from "./tasks";
import { generateTickets } from "./tickets";
import { generateTicketNotes } from "./ticketNotes";
import type { Db } from "./types";

export default (): Db => {
  const db = {} as Db;
  db.sales = generateSales(db);
  db.tags = generateTags(db);
  db.companies = generateCompanies(db);
  db.contacts = generateContacts(db);
  db.contact_notes = generateContactNotes(db);
  db.products = generateProducts(db);
  db.deals = generateDeals(db);
  db.deal_notes = generateDealNotes(db);
  db.deal_products = generateDealProducts(db);
  db.tasks = generateTasks(db);
  db.tickets = generateTickets(db);
  db.ticket_notes = generateTicketNotes(db);
  db.configuration = [
    {
      id: 1,
      config: {} as Db["configuration"][number]["config"],
    },
  ];
  finalize(db);

  return db;
};
