import { useEffect } from "react";
import { required, useGetOne, useTranslate } from "ra-core";
import { useFormContext, useWatch } from "react-hook-form";
import { ReferenceInput } from "@/components/admin/reference-input";
import { TextInput } from "@/components/admin/text-input";
import { SelectInput } from "@/components/admin/select-input";

import { useConfigurationContext } from "../root/ConfigurationContext";
import { contactOptionText } from "../misc/ContactOption";
import type { Contact } from "../types";

export const TicketInputs = ({
  showResolution = false,
}: {
  showResolution?: boolean;
}) => {
  const translate = useTranslate();
  const { ticketStatuses, ticketPriorities } = useConfigurationContext();

  const firstStatus = ticketStatuses[0]?.value;
  const firstPriority = ticketPriorities[0]?.value;

  return (
    <div className="flex flex-col gap-4 p-1">
      <TextInput
        source="title"
        label={translate("resources.tickets.fields.title")}
        validate={required()}
        helperText={false}
      />
      <TextInput
        source="description"
        label={translate("resources.tickets.fields.description")}
        multiline
        rows={3}
        helperText={false}
      />

      <ReferenceInput source="contact_id" reference="contacts">
        <SelectInput
          label={translate("resources.tickets.fields.contact_id")}
          optionText={contactOptionText}
          validate={required()}
          helperText={false}
        />
      </ReferenceInput>

      <CompanyAutoFill />

      <ReferenceInput source="company_id" reference="companies">
        <SelectInput
          label={translate("resources.tickets.fields.company_id")}
          optionText="name"
          helperText={false}
        />
      </ReferenceInput>

      <ReferenceInput
        source="product_id"
        reference="products"
        filter={{ "is_archived@eq": false }}
      >
        <SelectInput
          label={translate("resources.tickets.fields.product_id")}
          optionText="name"
          helperText={false}
        />
      </ReferenceInput>

      <SelectInput
        source="status"
        label={translate("resources.tickets.fields.status")}
        choices={ticketStatuses}
        optionText="label"
        optionValue="value"
        defaultValue={firstStatus}
        helperText={false}
        validate={required()}
      />

      <SelectInput
        source="priority"
        label={translate("resources.tickets.fields.priority")}
        choices={ticketPriorities}
        optionText="label"
        optionValue="value"
        defaultValue={firstPriority}
        helperText={false}
        validate={required()}
      />

      {showResolution && (
        <TextInput
          source="resolution"
          label={translate("resources.tickets.fields.resolution")}
          multiline
          rows={3}
          helperText={false}
        />
      )}
    </div>
  );
};

/**
 * Watches the contact_id field and auto-fills company_id when a contact
 * with a company is selected, unless the user has already set a company.
 */
const CompanyAutoFill = () => {
  const contactId = useWatch({ name: "contact_id" });
  const { setValue, getValues } = useFormContext();

  const { data: contact } = useGetOne<Contact>(
    "contacts",
    { id: contactId },
    { enabled: !!contactId },
  );

  useEffect(() => {
    if (contact?.company_id) {
      const currentCompany = getValues("company_id");
      if (!currentCompany) {
        setValue("company_id", contact.company_id);
      }
    }
  }, [contact, setValue, getValues]);

  return null;
};
