import { InstallPanel } from "./InstallPanel";
import { useMutation } from "@tanstack/react-query";
import { isValid } from "date-fns";
import { Archive, ArchiveRestore, FileText } from "lucide-react";
import { Link } from "react-router";
import {
  InfiniteListBase,
  ShowBase,
  useDataProvider,
  useNotify,
  useRecordContext,
  useRedirect,
  useRefresh,
  useTranslate,
  useUpdate,
} from "ra-core";
import { DeleteButton } from "@/components/admin/delete-button";
import { EditButton } from "@/components/admin/edit-button";
import { ReferenceArrayField } from "@/components/admin/reference-array-field";
import { ReferenceField } from "@/components/admin/reference-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

import { CompanyAvatar } from "../companies/CompanyAvatar";
import { NoteCreate } from "../notes/NoteCreate";
import { NotesIterator } from "../notes/NotesIterator";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Deal } from "../types";
import { VehicleDetailField } from "../vehicles/VehicleField";
import { DealPackagesShow } from "../packages/DealPackagesShow";
import { ContactList } from "./ContactList";
import { DealStageSelect } from "./DealStageSelect";
import { SendToEricButton } from "./SendToEricButton";
import { findDealLabel, formatISODateString } from "./dealUtils";
import { WorkStatusPanel } from "../shopfloor/WorkStatusPanel";

export const DealShow = ({ open, id }: { open: boolean; id?: string }) => {
  const redirect = useRedirect();
  const handleClose = () => {
    // Back to the board where it was, not scrolled to the top
    redirect("list", "deals", undefined, undefined, { _scrollToTop: false });
  };

  return (
    <Dialog
      historyBack={false}
      open={open}
      onOpenChange={(open) => !open && handleClose()}
    >
      <DialogContent
        aria-labelledby="deal-dialog-title"
        className="lg:max-w-4xl xl:max-w-7xl p-4 overflow-y-auto max-h-9/10 top-1/20 translate-y-0"
      >
        {id ? (
          <ShowBase id={id}>
            <DealShowContent />
          </ShowBase>
        ) : null}
      </DialogContent>
    </Dialog>
  );
};

const DealShowContent = () => {
  const translate = useTranslate();
  const { dealStages, dealCategories, currency } = useConfigurationContext();
  const record = useRecordContext<Deal>();
  if (!record) return null;

  return (
    <>
      <div className="space-y-2">
        {record.archived_at ? <ArchivedTitle /> : null}
        <div className="flex-1">
          <div className="flex flex-wrap justify-between items-start gap-3 mb-6">
            <div className="flex items-center gap-4 min-w-0 max-sm:w-full max-sm:pr-12">
              <ReferenceField
                source="company_id"
                reference="companies"
                link="show"
              >
                <CompanyAvatar />
              </ReferenceField>
              <h2
                id="deal-dialog-title"
                className="text-2xl font-semibold break-words min-w-0"
              >
                {record.name}
              </h2>
            </div>
            <div
              className={`flex flex-wrap gap-2 ${record.archived_at ? "" : "sm:pr-12"}`}
            >
              {record.archived_at ? (
                <>
                  <UnarchiveButton record={record} />
                  <DeleteButton />
                </>
              ) : (
                <>
                  <Button asChild size="sm">
                    <Link to={`/quotes/${record.id}`}>
                      <FileText className="size-4" />
                      {record.packages?.length ? "Open quote" : "Build quote"}
                    </Link>
                  </Button>
                  <SendToEricButton deal={record} />
                  <ArchiveButton record={record} />
                  <EditButton />
                </>
              )}
            </div>
          </div>

          {/* Details on the left, notes on the right when there is room */}
          <div className="xl:grid xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-8">
            <div className="min-w-0">
              <div className="flex flex-wrap gap-x-8 gap-y-4 my-4 sm:m-4">
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground tracking-wide">
                    {translate("resources.deals.fields.expected_closing_date")}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm">
                      {isValid(new Date(record.expected_closing_date))
                        ? formatISODateString(record.expected_closing_date)
                        : translate("resources.deals.invalid_date")}
                    </span>
                    {new Date(record.expected_closing_date) < new Date() ? (
                      <Badge variant="destructive">
                        {translate("crm.common.past")}
                      </Badge>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground tracking-wide">
                    {translate("resources.deals.fields.amount")}
                  </span>
                  <span className="text-sm">
                    {record.amount.toLocaleString("en-CA", {
                      style: "currency",
                      currency,
                      currencyDisplay: "narrowSymbol",
                      maximumFractionDigits: 0,
                    })}
                  </span>
                </div>

                {record.category && (
                  <div className="flex flex-col">
                    <span className="text-xs text-muted-foreground tracking-wide">
                      {translate("resources.deals.fields.category")}
                    </span>
                    <span className="text-sm">
                      {dealCategories.find((c) => c.value === record.category)
                        ?.label ?? record.category}
                    </span>
                  </div>
                )}

                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground tracking-wide">
                    {translate("resources.deals.fields.stage")}
                  </span>
                  {record.archived_at ? (
                    <span className="text-sm">
                      {findDealLabel(dealStages, record.stage)}
                    </span>
                  ) : (
                    <DealStageSelect deal={record} />
                  )}
                </div>
              </div>

              {record.archived_at ? null : <InstallPanel deal={record} />}

              {record.archived_at ? null : <WorkStatusPanel deal={record} />}

              {!!record.contact_ids?.length && (
                <div className="my-4 sm:m-4">
                  <div className="flex flex-col min-h-12">
                    <span className="text-xs text-muted-foreground tracking-wide">
                      {translate("resources.deals.fields.contact_ids")}
                    </span>
                    <ReferenceArrayField
                      source="contact_ids"
                      reference="contacts_summary"
                    >
                      <ContactList />
                    </ReferenceArrayField>
                  </div>
                </div>
              )}

              <DealPackagesShow deal={record} />

              {record.vehicle_id ? (
                <div className="my-4 sm:m-4">
                  <span className="text-xs text-muted-foreground tracking-wide">
                    Vehicle
                  </span>
                  <VehicleDetailField />
                </div>
              ) : null}

              {record.description && (
                <div className="my-4 sm:m-4 whitespace-pre-line">
                  <span className="text-xs text-muted-foreground tracking-wide">
                    {translate("resources.deals.fields.description")}
                  </span>
                  <p className="text-sm leading-6">{record.description}</p>
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="my-4 sm:m-4">
                <Separator className="mb-4 xl:hidden" />
                <InfiniteListBase
                  resource="deal_notes"
                  filter={{ deal_id: record.id }}
                  sort={{ field: "date", order: "DESC" }}
                  perPage={25}
                  disableSyncWithLocation
                  storeKey={false}
                  empty={<NoteCreate reference={"deals"} />}
                >
                  <NotesIterator reference="deals" />
                </InfiniteListBase>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

const ArchivedTitle = () => {
  const translate = useTranslate();
  return (
    <div className="bg-orange-500 px-6 py-4">
      <h3 className="text-lg font-bold text-white">
        {translate("resources.deals.archived.title")}
      </h3>
    </div>
  );
};

const ArchiveButton = ({ record }: { record: Deal }) => {
  const translate = useTranslate();
  const [update] = useUpdate();
  const redirect = useRedirect();
  const notify = useNotify();
  const refresh = useRefresh();
  const handleClick = () => {
    update(
      "deals",
      {
        id: record.id,
        data: { archived_at: new Date().toISOString() },
        previousData: record,
      },
      {
        onSuccess: () => {
          redirect("list", "deals");
          notify("resources.deals.archived.success", {
            type: "info",
            undoable: false,
          });
          refresh();
        },
        onError: () => {
          notify("resources.deals.archived.error", {
            type: "error",
          });
        },
      },
    );
  };

  return (
    <Button
      onClick={handleClick}
      size="sm"
      variant="outline"
      className="flex items-center gap-2 h-9"
    >
      <Archive className="w-4 h-4" />
      {translate("resources.deals.archived.action")}
    </Button>
  );
};

const UnarchiveButton = ({ record }: { record: Deal }) => {
  const translate = useTranslate();
  const dataProvider = useDataProvider();
  const redirect = useRedirect();
  const notify = useNotify();
  const refresh = useRefresh();

  const { mutate } = useMutation({
    mutationFn: () => dataProvider.unarchiveDeal(record),
    onSuccess: () => {
      redirect("list", "deals");
      notify("resources.deals.unarchived.success", {
        type: "info",
        undoable: false,
      });
      refresh();
    },
    onError: () => {
      notify("resources.deals.unarchived.error", {
        type: "error",
      });
    },
  });

  const handleClick = () => {
    mutate();
  };

  return (
    <Button
      onClick={handleClick}
      size="sm"
      variant="outline"
      className="flex items-center gap-2 h-9"
    >
      <ArchiveRestore className="w-4 h-4" />
      {translate("resources.deals.unarchived.action")}
    </Button>
  );
};
