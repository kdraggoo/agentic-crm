import {
  CreateBase,
  Form,
  useGetIdentity,
  useListContext,
  useNotify,
  useRecordContext,
  useResourceContext,
  useTranslate,
} from "ra-core";
import { useFormContext } from "react-hook-form";
import { SaveButton } from "@/components/admin/form";
import { TextInput } from "@/components/admin/text-input";

import type { Ticket } from "../types";

export const TicketNoteCreate = ({ className }: { className?: string }) => {
  const resource = useResourceContext();
  const record = useRecordContext<Ticket>();
  const { identity } = useGetIdentity();

  if (!record || !identity) return null;

  return (
    <CreateBase resource={resource} redirect={false}>
      <Form>
        <div className={className ?? "space-y-3"}>
          <TicketNoteTextInput />
          <TicketNoteCreateButton />
        </div>
      </Form>
    </CreateBase>
  );
};

const TicketNoteTextInput = () => {
  const translate = useTranslate();
  return (
    <TextInput
      source="text"
      label={false}
      multiline
      helperText={false}
      placeholder={translate("resources.ticket_notes.inputs.add_note")}
      rows={3}
    />
  );
};

const TicketNoteCreateButton = () => {
  const notify = useNotify();
  const translate = useTranslate();
  const { identity } = useGetIdentity();
  const { reset } = useFormContext();
  const { refetch } = useListContext();
  const record = useRecordContext<Ticket>();

  if (!record || !identity) return null;

  const handleSuccess = () => {
    reset({ text: null }, { keepValues: false });
    refetch();
    notify("resources.ticket_notes.added", {
      messageArgs: { _: "Note added" },
    });
  };

  return (
    <div className="flex justify-end">
      <SaveButton
        type="button"
        label={translate("resources.ticket_notes.action.add_this")}
        transform={(data) => ({
          ...data,
          ticket_id: record.id,
          sales_id: identity.id,
          date: new Date().toISOString(),
        })}
        mutationOptions={{
          onSuccess: handleSuccess,
        }}
      />
    </div>
  );
};
