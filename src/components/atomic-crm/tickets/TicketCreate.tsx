import { useCallback } from "react";
import {
  CreateBase,
  Form,
  useCreateContext,
  useGetIdentity,
  useRedirect,
} from "ra-core";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

import { FormToolbar } from "../layout/FormToolbar";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { TicketInputs } from "./TicketInputs";

export const TicketCreate = ({ open }: { open: boolean }) => {
  const redirect = useRedirect();
  const { identity } = useGetIdentity();
  const { ticketStatuses, ticketPriorities } = useConfigurationContext();

  const handleClose = useCallback(() => {
    redirect("/tickets");
  }, [redirect]);

  return (
    <Dialog open={open} onOpenChange={() => handleClose()}>
      <DialogContent className="lg:max-w-2xl overflow-y-auto max-h-9/10 top-1/20 translate-y-0">
        <CreateBase
          resource="tickets"
          redirect="list"
          transform={(data: Record<string, unknown>) => ({
            ...data,
            sales_id: data.sales_id ?? identity?.id,
          })}
        >
          <CreateHeader />
          <Form
            defaultValues={{
              sales_id: identity?.id,
              status: ticketStatuses[0]?.value,
              priority: ticketPriorities[0]?.value,
            }}
          >
            <TicketInputs />
            <FormToolbar />
          </Form>
        </CreateBase>
      </DialogContent>
    </Dialog>
  );
};

const CreateHeader = () => {
  const { defaultTitle } = useCreateContext();
  return (
    <DialogTitle className="text-xl font-semibold">{defaultTitle}</DialogTitle>
  );
};
