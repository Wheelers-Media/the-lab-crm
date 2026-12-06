import { IosRow } from "../layout/ios";
import { MobileListPage, MobileSearch } from "../layout/MobileListPage";
import type { Company } from "../types";

const CompanyRow = ({ company }: { company: Company }) => (
  <IosRow
    to={`/companies/${company.id}/show`}
    title={company.name}
    subtitle={
      [company.city, company.phone_number].filter(Boolean).join(" · ") ||
      undefined
    }
    value={
      company.nb_contacts
        ? `${company.nb_contacts} customer${company.nb_contacts === 1 ? "" : "s"}`
        : undefined
    }
  />
);

/** Businesses and fleets on the phone. */
export const MobileCompanyList = () => (
  <MobileListPage<Company>
    resource="companies"
    title="Businesses"
    sort={{ field: "name", order: "ASC" }}
    empty="No businesses yet."
    toolbar={<MobileSearch placeholder="Search businesses" />}
    grouped
    renderItem={(company) => <CompanyRow company={company} />}
  />
);
