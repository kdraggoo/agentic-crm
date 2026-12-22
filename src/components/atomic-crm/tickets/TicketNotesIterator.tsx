import { useListContext } from "ra-core";
import { Fragment } from "react";
import { Separator } from "@/components/ui/separator";

import { TicketNoteCreate } from "./TicketNoteCreate";
import { TicketNoteItem } from "./TicketNoteItem";
import { InfinitePagination } from "../misc/InfinitePagination";

export const TicketNotesIterator = () => {
  const { isPending, error, data = [] } = useListContext();

  if (isPending || error) return null;

  return (
    <div className="mt-4">
      <TicketNoteCreate />
      {data.length > 0 && (
        <div className="mt-4 space-y-4">
          {data.map((note, index) => (
            <Fragment key={note.id}>
              <TicketNoteItem note={note} />
              {index < data.length - 1 && <Separator />}
            </Fragment>
          ))}
        </div>
      )}
      <InfinitePagination />
    </div>
  );
};
