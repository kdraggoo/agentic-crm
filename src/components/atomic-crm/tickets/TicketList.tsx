import { useGetIdentity, useListContext } from "ra-core";
import { matchPath, useLocation } from "react-router";
import { CreateButton } from "@/components/admin/create-button";
import { List } from "@/components/admin/list";

import { TopToolbar } from "../layout/TopToolbar";
import { TicketCreate } from "./TicketCreate";
import { TicketEdit } from "./TicketEdit";
import { TicketShow } from "./TicketShow";
import { TicketListContent } from "./TicketListContent";
import { TicketListFilter } from "./TicketListFilter";

const TicketList = () => {
  const { identity } = useGetIdentity();

  if (!identity) return null;

  return (
    <List
      perPage={25}
      title={false}
      sort={{ field: "created_at", order: "DESC" }}
      filters={[]}
      actions={<TicketActions />}
    >
      <TicketLayout />
    </List>
  );
};

const TicketLayout = () => {
  const location = useLocation();
  const matchCreate = matchPath("/tickets/create", location.pathname);
  const matchShow = matchPath("/tickets/:id/show", location.pathname);
  const matchEdit = matchPath("/tickets/:id", location.pathname);
  const { isPending } = useListContext();

  if (isPending) return null;

  return (
    <div className="flex flex-row gap-8">
      <TicketListFilter />
      <div className="w-full flex flex-col gap-4">
        <TicketListContent />
      </div>
      <TicketCreate open={!!matchCreate} />
      <TicketEdit
        open={!!matchEdit && !matchCreate && !matchShow}
        id={matchEdit?.params.id}
      />
      <TicketShow open={!!matchShow} id={matchShow?.params.id} />
    </div>
  );
};

const TicketActions = () => {
  return (
    <TopToolbar>
      <CreateButton />
    </TopToolbar>
  );
};

export default TicketList;
