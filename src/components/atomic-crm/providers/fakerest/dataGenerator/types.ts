import type {
  Company,
  Contact,
  ContactNote,
  Deal,
  DealNote,
  DealProduct,
  Product,
  Sale,
  Tag,
  Task,
  Ticket,
  TicketNote,
} from "../../../types";
import type { ConfigurationContextValue } from "../../../root/ConfigurationContext";

export interface Db {
  companies: Company[];
  contacts: Contact[];
  contact_notes: ContactNote[];
  deals: Deal[];
  deal_notes: DealNote[];
  deal_products: DealProduct[];
  products: Product[];
  sales: Sale[];
  tags: Tag[];
  tasks: Task[];
  tickets: Ticket[];
  ticket_notes: TicketNote[];
  configuration: Array<{ id: number; config: ConfigurationContextValue }>;
}
