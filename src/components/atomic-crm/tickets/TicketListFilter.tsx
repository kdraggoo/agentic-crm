import { CircleAlert, Users } from "lucide-react";
import { useGetIdentity, useTranslate } from "ra-core";
import { ToggleFilterButton } from "@/components/admin/toggle-filter-button";

import { FilterCategory } from "../filters/FilterCategory";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { ResponsiveFilters } from "../misc/ResponsiveFilters";
import { AccountManagerFilter } from "../sales/AccountManagerInput";

export const TicketListFilter = () => {
  const { ticketStatuses, ticketPriorities } = useConfigurationContext();
  const { identity } = useGetIdentity();
  const translate = useTranslate();

  return (
    <ResponsiveFilters
      searchInput={{
        placeholder: translate("resources.tickets.filters.search"),
      }}
    >
      <FilterCategory
        label="resources.tickets.filters.state"
        icon={<CircleAlert />}
      >
        {ticketStatuses.map((status) => (
          <ToggleFilterButton
            key={status.value}
            className="w-auto md:w-full justify-between h-10 md:h-8"
            label={status.label}
            value={{ status: status.value }}
          />
        ))}
      </FilterCategory>

      <FilterCategory
        label="resources.tickets.filters.urgency"
        icon={<CircleAlert />}
      >
        {ticketPriorities.map((priority) => (
          <ToggleFilterButton
            key={priority.value}
            className="w-auto md:w-full justify-between h-10 md:h-8"
            label={priority.label}
            value={{ priority: priority.value }}
          />
        ))}
      </FilterCategory>

      <FilterCategory
        icon={<Users />}
        label="resources.tickets.filters.assigned_to"
      >
        <ToggleFilterButton
          className="w-auto md:w-full max-w-full justify-between h-10 md:h-8"
          label="crm.common.me"
          value={{ sales_id: identity?.id }}
        />
        <AccountManagerFilter className="w-auto md:w-full max-w-full justify-between h-10 md:h-8" />
      </FilterCategory>
    </ResponsiveFilters>
  );
};
