import { RecordContextProvider, useListContext, useTranslate } from "ra-core";
import { useNavigate } from "react-router";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ListPagination } from "@/components/admin/list-pagination";
import { ReferenceField } from "@/components/admin/reference-field";
import { TextField } from "@/components/admin/text-field";

import type { Ticket } from "../types";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { formatISODateString } from "./ticketUtils";

export const TicketListContent = () => {
  const translate = useTranslate();
  const navigate = useNavigate();
  const { data: tickets, isPending } = useListContext<Ticket>();
  const { ticketStatuses, ticketPriorities } = useConfigurationContext();

  if (isPending || !tickets) return null;

  const getStatusLabel = (value: string) =>
    ticketStatuses.find((s) => s.value === value)?.label ?? value;

  const getStatusColor = (value: string) =>
    ticketStatuses.find((s) => s.value === value)?.color;

  const getPriorityLabel = (value: string) =>
    ticketPriorities.find((p) => p.value === value)?.label ?? value;

  return (
    <>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                {translate("resources.tickets.fields.title")}
              </TableHead>
              <TableHead>
                {translate("resources.tickets.fields.contact_id")}
              </TableHead>
              <TableHead>
                {translate("resources.tickets.fields.company_id")}
              </TableHead>
              <TableHead>
                {translate("resources.tickets.fields.product_id")}
              </TableHead>
              <TableHead>
                {translate("resources.tickets.fields.status")}
              </TableHead>
              <TableHead>
                {translate("resources.tickets.fields.priority")}
              </TableHead>
              <TableHead>
                {translate("resources.tickets.fields.created_at")}
              </TableHead>
              <TableHead>
                {translate("resources.tickets.fields.sales_id")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tickets.map((ticket) => (
              <RecordContextProvider key={ticket.id} value={ticket}>
                <TableRow
                  className="cursor-pointer"
                  onClick={() => navigate(`/tickets/${ticket.id}/show`)}
                >
                  <TableCell className="font-medium">{ticket.title}</TableCell>
                  <TableCell>
                    <ReferenceField
                      source="contact_id"
                      reference="contacts"
                      link={false}
                    >
                      <TextField source="first_name" />
                    </ReferenceField>
                  </TableCell>
                  <TableCell>
                    {ticket.company_id ? (
                      <ReferenceField
                        source="company_id"
                        reference="companies"
                        link={false}
                      >
                        <TextField source="name" />
                      </ReferenceField>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {ticket.product_id ? (
                      <ReferenceField
                        source="product_id"
                        reference="products"
                        link={false}
                      >
                        <TextField source="name" />
                      </ReferenceField>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      style={{
                        borderColor: getStatusColor(ticket.status),
                        color: getStatusColor(ticket.status),
                      }}
                    >
                      {getStatusLabel(ticket.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>{getPriorityLabel(ticket.priority)}</TableCell>
                  <TableCell>
                    {formatISODateString(ticket.created_at)}
                  </TableCell>
                  <TableCell>
                    <ReferenceField
                      source="sales_id"
                      reference="sales"
                      link={false}
                    >
                      <TextField source="first_name" />
                    </ReferenceField>
                  </TableCell>
                </TableRow>
              </RecordContextProvider>
            ))}
          </TableBody>
        </Table>
      </Card>
      <ListPagination />
    </>
  );
};
