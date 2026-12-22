import { ReferenceField } from "@/components/admin/reference-field";
import { TextField } from "@/components/admin/text-field";
import { RecordContextProvider } from "ra-core";
import { formatDistanceToNow } from "date-fns";

import type { TicketNote } from "../types";

export const TicketNoteItem = ({ note }: { note: TicketNote }) => {
  const dateLabel = note.date
    ? formatDistanceToNow(new Date(note.date), { addSuffix: true })
    : "";

  return (
    <RecordContextProvider value={note}>
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <ReferenceField source="sales_id" reference="sales" link={false}>
            <TextField source="first_name" />
          </ReferenceField>
          <span>{dateLabel}</span>
        </div>
        <p className="text-sm whitespace-pre-line">{note.text}</p>
      </div>
    </RecordContextProvider>
  );
};
