import {
  EditBase,
  Form,
  useEditContext,
  useRecordContext,
  useRedirect,
  useTranslate,
} from "ra-core";
import { Link } from "react-router";
import { DeleteButton } from "@/components/admin/delete-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

import { FormToolbar } from "../layout/FormToolbar";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Ticket } from "../types";
import { TicketInputs } from "./TicketInputs";
import { applyResolvedAtLogic } from "./ticketUtils";

export const TicketEdit = ({ open, id }: { open: boolean; id?: string }) => {
  const redirect = useRedirect();
  const { ticketStatuses } = useConfigurationContext();

  const handleClose = () => {
    redirect("/tickets", undefined, undefined, undefined, {
      _scrollToTop: false,
    });
  };

  const transformData = (data: Record<string, unknown>) =>
    applyResolvedAtLogic(data, ticketStatuses);

  return (
    <Dialog open={open} onOpenChange={() => handleClose()}>
      <DialogContent className="lg:max-w-2xl overflow-y-auto max-h-9/10 top-1/20 translate-y-0">
        {id ? (
          <EditBase
            id={id}
            mutationMode="pessimistic"
            transform={transformData}
            mutationOptions={{
              onSuccess: () => {
                redirect(
                  `/tickets/${id}/show`,
                  undefined,
                  undefined,
                  undefined,
                  {
                    _scrollToTop: false,
                  },
                );
              },
            }}
          >
            <EditHeader />
            <Form>
              <TicketInputs showResolution />
              <FormToolbar />
            </Form>
          </EditBase>
        ) : null}
      </DialogContent>
    </Dialog>
  );
};

const EditHeader = () => {
  const translate = useTranslate();
  const { defaultTitle } = useEditContext<Ticket>();
  const ticket = useRecordContext<Ticket>();
  if (!ticket) return null;

  return (
    <DialogTitle className="pb-0">
      <div className="flex justify-between items-start">
        <h2 className="text-xl font-semibold">{defaultTitle}</h2>
        <div className="flex gap-2 pr-12">
          <DeleteButton />
          <Link
            to={`/tickets/${ticket.id}/show`}
            className={cn(buttonVariants({ variant: "outline" }), "h-9")}
          >
            {translate("resources.tickets.action.back_to_ticket")}
          </Link>
        </div>
      </div>
    </DialogTitle>
  );
};
