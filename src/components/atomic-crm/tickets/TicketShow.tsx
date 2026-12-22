import {
  InfiniteListBase,
  ShowBase,
  useRecordContext,
  useRedirect,
  useTranslate,
} from "ra-core";
import { DeleteButton } from "@/components/admin/delete-button";
import { EditButton } from "@/components/admin/edit-button";
import { ReferenceField } from "@/components/admin/reference-field";
import { TextField } from "@/components/admin/text-field";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Ticket } from "../types";
import { formatISODateString } from "./ticketUtils";
import { TicketNoteCreate } from "./TicketNoteCreate";
import { TicketNotesIterator } from "./TicketNotesIterator";

export const TicketShow = ({ open, id }: { open: boolean; id?: string }) => {
  const redirect = useRedirect();
  const handleClose = () => {
    redirect("list", "tickets");
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="lg:max-w-3xl p-4 overflow-y-auto max-h-9/10 top-1/20 translate-y-0">
        {id ? (
          <ShowBase id={id}>
            <TicketShowContent />
          </ShowBase>
        ) : null}
      </DialogContent>
    </Dialog>
  );
};

const TicketShowContent = () => {
  const translate = useTranslate();
  const { ticketStatuses, ticketPriorities } = useConfigurationContext();
  const record = useRecordContext<Ticket>();
  if (!record) return null;

  const statusObj = ticketStatuses.find((s) => s.value === record.status);
  const priorityObj = ticketPriorities.find((p) => p.value === record.priority);

  return (
    <div className="space-y-2">
      <div className="flex-1">
        <div className="flex justify-between items-start mb-6">
          <h2 className="text-xl font-semibold">{record.title}</h2>
          <div className="flex gap-2 pr-12">
            <EditButton />
            <DeleteButton />
          </div>
        </div>

        <div className="flex gap-8 m-4 flex-wrap">
          <div className="flex flex-col mr-4">
            <span className="text-xs text-muted-foreground tracking-wide">
              {translate("resources.tickets.fields.status")}
            </span>
            <Badge
              variant="outline"
              style={{
                borderColor: statusObj?.color,
                color: statusObj?.color,
              }}
            >
              {statusObj?.label ?? record.status}
            </Badge>
          </div>

          <div className="flex flex-col mr-4">
            <span className="text-xs text-muted-foreground tracking-wide">
              {translate("resources.tickets.fields.priority")}
            </span>
            <span className="text-sm">
              {priorityObj?.label ?? record.priority}
            </span>
          </div>

          <div className="flex flex-col mr-4">
            <span className="text-xs text-muted-foreground tracking-wide">
              {translate("resources.tickets.fields.contact_id")}
            </span>
            <span className="text-sm">
              <ReferenceField
                source="contact_id"
                reference="contacts"
                link="show"
              >
                <TextField source="first_name" />
              </ReferenceField>
            </span>
          </div>

          {record.company_id && (
            <div className="flex flex-col mr-4">
              <span className="text-xs text-muted-foreground tracking-wide">
                {translate("resources.tickets.fields.company_id")}
              </span>
              <span className="text-sm">
                <ReferenceField
                  source="company_id"
                  reference="companies"
                  link={false}
                >
                  <TextField source="name" />
                </ReferenceField>
              </span>
            </div>
          )}

          {record.product_id && (
            <div className="flex flex-col mr-4">
              <span className="text-xs text-muted-foreground tracking-wide">
                {translate("resources.tickets.fields.product_id")}
              </span>
              <span className="text-sm">
                <ReferenceField
                  source="product_id"
                  reference="products"
                  link={false}
                >
                  <TextField source="name" />
                </ReferenceField>
              </span>
            </div>
          )}

          <div className="flex flex-col mr-4">
            <span className="text-xs text-muted-foreground tracking-wide">
              {translate("resources.tickets.fields.sales_id")}
            </span>
            <span className="text-sm">
              <ReferenceField source="sales_id" reference="sales" link={false}>
                <TextField source="first_name" />
              </ReferenceField>
            </span>
          </div>

          <div className="flex flex-col mr-4">
            <span className="text-xs text-muted-foreground tracking-wide">
              {translate("resources.tickets.fields.created_at")}
            </span>
            <span className="text-sm">
              {formatISODateString(record.created_at)}
            </span>
          </div>

          {record.resolved_at && (
            <div className="flex flex-col mr-4">
              <span className="text-xs text-muted-foreground tracking-wide">
                {translate("resources.tickets.fields.resolved_at")}
              </span>
              <span className="text-sm">
                {formatISODateString(record.resolved_at)}
              </span>
            </div>
          )}
        </div>

        {record.description && (
          <div className="m-4 whitespace-pre-line">
            <span className="text-xs text-muted-foreground tracking-wide">
              {translate("resources.tickets.fields.description")}
            </span>
            <p className="text-sm leading-6">{record.description}</p>
          </div>
        )}

        {record.resolution && (
          <div className="m-4 whitespace-pre-line">
            <span className="text-xs text-muted-foreground tracking-wide">
              {translate("resources.tickets.fields.resolution")}
            </span>
            <p className="text-sm leading-6">{record.resolution}</p>
          </div>
        )}

        <div className="m-4">
          <Separator className="mb-4" />
          <InfiniteListBase
            resource="ticket_notes"
            filter={{ ticket_id: record.id }}
            sort={{ field: "date", order: "DESC" }}
            perPage={25}
            disableSyncWithLocation
            storeKey={false}
            empty={<TicketNoteCreate />}
          >
            <TicketNotesIterator />
          </InfiniteListBase>
        </div>
      </div>
    </div>
  );
};
