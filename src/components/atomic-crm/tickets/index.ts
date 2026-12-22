import React from "react";

const TicketList = React.lazy(() => import("./TicketList"));

export default {
  list: TicketList,
};
