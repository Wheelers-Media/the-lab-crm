import { supabaseDataProvider } from "ra-supabase-core";
import {
  withLifecycleCallbacks,
  type DataProvider,
  type GetListParams,
  type Identifier,
  type ResourceCallbacks,
} from "ra-core";
import {
  QuoteCheckoutError,
  type QuoteCheckoutMode,
  type QuoteCheckoutResult,
} from "../commons/quoteCheckout";
import {
  CatalogSyncError,
  type CatalogSyncResult,
} from "../commons/catalogSync";
import {
  TrafficSyncError,
  type TrafficSyncResult,
} from "../commons/trafficSync";
import {
  SearchConsoleSyncError,
  type SearchConsoleSyncResult,
} from "../commons/searchConsoleSync";
import {
  GoogleCalendarSyncError,
  type GoogleCalendarSyncResult,
} from "../commons/googleCalendarSync";
import type {
  ContactNote,
  Deal,
  DealNote,
  RAFile,
  Sale,
  SalesFormData,
  SignUpData,
} from "../../types";
import type { ConfigurationContextValue } from "../../root/ConfigurationContext";
import { ATTACHMENTS_BUCKET } from "../commons/attachments";
import { getIsInitialized } from "./authProvider";
import { getSupabaseClient } from "./supabase";

const getBaseDataProvider = () =>
  supabaseDataProvider({
    instanceUrl: import.meta.env.VITE_SUPABASE_URL,
    apiKey: import.meta.env.VITE_SB_PUBLISHABLE_KEY,
    supabaseClient: getSupabaseClient(),
    sortOrder: "asc,desc.nullslast" as any,
  });

const processCompanyLogo = async (params: any) => {
  const logo = params.data.logo;

  if (logo?.rawFile instanceof File) {
    await uploadToBucket(logo);
  }

  return {
    ...params,
    data: {
      ...params.data,
      logo,
    },
  };
};

const getDataProviderWithCustomMethods = () => {
  const baseDataProvider = getBaseDataProvider();

  return {
    ...baseDataProvider,
    async getList(resource: string, params: GetListParams) {
      if (resource === "companies") {
        return baseDataProvider.getList("companies_summary", params);
      }
      if (resource === "contacts") {
        return baseDataProvider.getList("contacts_summary", params);
      }
      if (resource === "activity_log") {
        const { data, total } = await baseDataProvider.getList(
          "activity_log",
          params,
        );
        // Rename snake_case view columns to camelCase to match Activity type
        return {
          data: data.map((row: any) => ({
            ...row,
            contactNote: row.contact_note ?? undefined,
            dealNote: row.deal_note ?? undefined,
            contact_note: undefined,
            deal_note: undefined,
          })),
          total,
        };
      }

      return baseDataProvider.getList(resource, params);
    },
    async create(resource: string, params: any) {
      if (resource === "tags") {
        // Reuses a tag that only differs by capitals or spacing instead of
        // making a duplicate (imports, the tag picker and settings all land here)
        const { data, error } = await getSupabaseClient().rpc(
          "get_or_create_tag",
          { p_name: params.data.name, p_color: params.data.color },
        );
        if (error) throw new Error(error.message);
        return { data };
      }
      return baseDataProvider.create(resource, params);
    },
    async getOne(resource: string, params: any) {
      if (resource === "companies") {
        return baseDataProvider.getOne("companies_summary", params);
      }
      if (resource === "contacts") {
        return baseDataProvider.getOne("contacts_summary", params);
      }

      return baseDataProvider.getOne(resource, params);
    },

    async signUp({ email, password, first_name, last_name }: SignUpData) {
      const response = await getSupabaseClient().auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name,
            last_name,
          },
        },
      });

      if (!response.data?.user || response.error) {
        console.error("signUp.error", response.error);
        throw new Error(response?.error?.message || "Failed to create account");
      }

      // Update the is initialized cache
      (getIsInitialized as any)._is_initialized_cache = true;

      return {
        id: response.data.user.id,
        email,
        password,
      };
    },
    async salesCreate(body: SalesFormData) {
      const { data, error } = await getSupabaseClient().functions.invoke<{
        data: Sale;
      }>("users", {
        method: "POST",
        body,
      });

      if (!data || error) {
        console.error("salesCreate.error", error);
        const errorDetails = await (async () => {
          try {
            return (await error?.context?.json()) ?? {};
          } catch {
            return {};
          }
        })();
        throw Object.assign(
          new Error(errorDetails?.message || "Failed to create the user"),
          { code: errorDetails?.code, email: errorDetails?.email },
        );
      }

      return data.data;
    },
    async salesUpdate(
      id: Identifier,
      data: Partial<Omit<SalesFormData, "password">>,
    ) {
      const {
        email,
        secondary_emails,
        first_name,
        last_name,
        administrator,
        avatar,
        disabled,
      } = data;

      const { data: updatedData, error } =
        await getSupabaseClient().functions.invoke<{
          data: Sale;
        }>("users", {
          method: "PATCH",
          body: {
            sales_id: id,
            email,
            secondary_emails,
            first_name,
            last_name,
            administrator,
            disabled,
            avatar,
          },
        });

      if (!updatedData || error) {
        console.error("salesUpdate.error", error);
        const errorDetails = await (async () => {
          try {
            return (await error?.context?.json()) ?? {};
          } catch {
            return {};
          }
        })();
        throw Object.assign(
          new Error(
            errorDetails?.message || "Failed to update account manager",
          ),
          { code: errorDetails?.code, email: errorDetails?.email },
        );
      }

      return updatedData.data;
    },
    /** An administrator sets another user's password, no email needed. */
    async salesSetPassword(id: Identifier, password: string) {
      const { data, error } = await getSupabaseClient().functions.invoke(
        "users",
        {
          method: "PATCH",
          body: { action: "set_password", sales_id: id, password },
        },
      );
      if (!data || error) {
        const details = await (async () => {
          try {
            return (await error?.context?.json()) ?? {};
          } catch {
            return {};
          }
        })();
        throw new Error(details?.message || "Could not set the password");
      }
      return true;
    },
    /** Sets the signed-in user's password directly, no email needed. */
    async setOwnPassword(password: string) {
      const { error } = await getSupabaseClient().auth.updateUser({
        password,
      });
      if (error) throw new Error(error.message);
      return true;
    },
    async updatePassword(id: Identifier) {
      const { data: passwordUpdated, error } =
        await getSupabaseClient().functions.invoke<boolean>("update_password", {
          method: "PATCH",
          body: {
            sales_id: id,
          },
        });

      if (!passwordUpdated || error) {
        console.error("update_password.error", error);
        throw new Error("Failed to update password");
      }

      return passwordUpdated;
    },
    async unarchiveDeal(deal: Deal) {
      // get all deals where stage is the same as the deal to unarchive
      const { data: deals } = await baseDataProvider.getList<Deal>("deals", {
        filter: { stage: deal.stage },
        pagination: { page: 1, perPage: 1000 },
        sort: { field: "index", order: "ASC" },
      });

      // set index for each deal starting from 1, if the deal to unarchive is found, set its index to the last one
      const updatedDeals = deals.map((d, index) => ({
        ...d,
        index: d.id === deal.id ? 0 : index + 1,
        archived_at: d.id === deal.id ? null : d.archived_at,
      }));

      return await Promise.all(
        updatedDeals.map((updatedDeal) =>
          baseDataProvider.update("deals", {
            id: updatedDeal.id,
            data: updatedDeal,
            previousData: deals.find((d) => d.id === updatedDeal.id),
          }),
        ),
      );
    },
    async isInitialized() {
      return getIsInitialized();
    },
    // Creates follow-up tasks (quotes waiting, unpaid deposits, big abandoned
    // carts). Safe to call often: each rule fires once per deal.
    async runAutomations(): Promise<number> {
      const { data, error } = await getSupabaseClient().rpc("run_automations");
      if (error) throw new Error(`run_automations: ${error.message}`);
      return (data as number) ?? 0;
    },
    // A Shopify checkout link for a job's quote, under the customer's name
    async createQuoteCheckout(
      dealId: Identifier,
      mode: QuoteCheckoutMode,
      email: boolean,
    ): Promise<QuoteCheckoutResult> {
      const { data, error } = await getSupabaseClient().functions.invoke(
        "quote_checkout",
        { method: "POST", body: { dealId, mode, email } },
      );
      if (error) {
        const body = await (error as { context?: Response }).context
          ?.json()
          .catch(() => null);
        throw new QuoteCheckoutError(
          body?.message ?? "Could not create the checkout link.",
          body?.code,
        );
      }
      return data as QuoteCheckoutResult;
    },
    // Copies the whole Shopify catalog (descriptions, pictures, tags, cost)
    async syncCatalog(): Promise<CatalogSyncResult> {
      const { data, error } = await getSupabaseClient().functions.invoke(
        "catalog_sync",
        { method: "POST", body: {} },
      );
      if (error) {
        const body = await (error as { context?: Response }).context
          ?.json()
          .catch(() => null);
        throw new CatalogSyncError(
          body?.message ?? "Could not sync the catalog.",
          body?.code,
        );
      }
      return data as CatalogSyncResult;
    },
    // Copies the store's online traffic from Shopify's reports (read_reports)
    async syncTraffic(): Promise<TrafficSyncResult> {
      const { data, error } = await getSupabaseClient().functions.invoke(
        "traffic_sync",
        { method: "POST", body: {} },
      );
      if (error) {
        const body = await (error as { context?: Response }).context
          ?.json()
          .catch(() => null);
        throw new TrafficSyncError(
          body?.message ?? "Could not update traffic from Shopify.",
          body?.code,
        );
      }
      return data as TrafficSyncResult;
    },
    // Copies the website's Google search figures from Search Console
    async syncSearchConsole(): Promise<SearchConsoleSyncResult> {
      const { data, error } = await getSupabaseClient().functions.invoke(
        "search_console_sync",
        { method: "POST", body: {} },
      );
      if (error) {
        const body = await (error as { context?: Response }).context
          ?.json()
          .catch(() => null);
        throw new SearchConsoleSyncError(
          body?.message ?? "Could not update Google search.",
          body?.code,
          typeof body?.email === "string" ? body.email : undefined,
        );
      }
      return data as SearchConsoleSyncResult;
    },
    // Brings events typed into the shop's Google calendars into the CRM and
    // sends CRM appointments to them (see google_calendar_sync)
    async syncGoogleCalendar(): Promise<GoogleCalendarSyncResult> {
      const { data, error } = await getSupabaseClient().functions.invoke(
        "google_calendar_sync",
        { method: "POST", body: {} },
      );
      if (error) {
        const body = await (error as { context?: Response }).context
          ?.json()
          .catch(() => null);
        throw new GoogleCalendarSyncError(
          body?.message ?? "Could not sync Google Calendar.",
        );
      }
      return data as GoogleCalendarSyncResult;
    },
    async mergeContacts(sourceId: Identifier, targetId: Identifier) {
      const { data, error } = await getSupabaseClient().functions.invoke(
        "merge_contacts",
        {
          method: "POST",
          body: { loserId: sourceId, winnerId: targetId },
        },
      );

      if (error) {
        console.error("merge_contacts.error", error);
        throw new Error("Failed to merge contacts");
      }

      return data;
    },
    async getConfiguration(): Promise<ConfigurationContextValue> {
      const { data } = await baseDataProvider.getOne("configuration", {
        id: 1,
      });
      return (data?.config as ConfigurationContextValue) ?? {};
    },
    async updateConfiguration(
      config: ConfigurationContextValue,
    ): Promise<ConfigurationContextValue> {
      const { data } = await baseDataProvider.update("configuration", {
        id: 1,
        data: { config },
        previousData: { id: 1 },
      });
      return data.config as ConfigurationContextValue;
    },
  } satisfies DataProvider;
};

export type CrmDataProvider = ReturnType<
  typeof getDataProviderWithCustomMethods
>;

const processConfigLogo = async (logo: any): Promise<string> => {
  if (typeof logo === "string") return logo;
  if (logo?.rawFile instanceof File) {
    await uploadToBucket(logo);
    return logo.src;
  }
  return logo?.src ?? "";
};

const lifeCycleCallbacks: ResourceCallbacks[] = [
  {
    resource: "configuration",
    beforeUpdate: async (params) => {
      const config = params.data.config;
      if (config) {
        config.lightModeLogo = await processConfigLogo(config.lightModeLogo);
        config.darkModeLogo = await processConfigLogo(config.darkModeLogo);
      }
      return params;
    },
  },
  {
    resource: "contact_notes",
    beforeSave: async (data: ContactNote, _, __) => {
      if (data.attachments) {
        data.attachments = await Promise.all(
          data.attachments.map((fi) => uploadToBucket(fi)),
        );
      }
      return data;
    },
  },
  {
    resource: "deal_notes",
    beforeSave: async (data: DealNote, _, __) => {
      if (data.attachments) {
        data.attachments = await Promise.all(
          data.attachments.map((fi) => uploadToBucket(fi)),
        );
      }
      return data;
    },
  },
  {
    resource: "sales",
    beforeGetList: async (params) => {
      return applyFullTextSearch(["first_name", "last_name"])(params);
    },
    beforeSave: async (data: Sale, _, __) => {
      if (data.avatar) {
        await uploadToBucket(data.avatar);
      }
      return data;
    },
  },
  {
    resource: "contacts",
    beforeGetList: async (params) => {
      return applyFullTextSearch([
        "first_name",
        "last_name",
        "company_name",
        "title",
        "email",
        "phone",
        "background",
        "city",
        "vehicles_fts",
      ])(params);
    },
  },
  {
    resource: "companies",
    beforeGetList: async (params) => {
      return applyFullTextSearch([
        "name",
        "phone_number",
        "website",
        "zipcode",
        "city",
        "state_abbr",
      ])(params);
    },
    beforeCreate: async (params) => {
      const createParams = await processCompanyLogo(params);

      return {
        ...createParams,
        data: {
          created_at: new Date().toISOString(),
          ...createParams.data,
        },
      };
    },
    beforeUpdate: async (params) => {
      return await processCompanyLogo(params);
    },
  },
  {
    resource: "packages",
    beforeGetList: async (params) => {
      return applyFullTextSearch([
        "title",
        "shopify_title",
        "vendor",
        "product_type",
      ])(params);
    },
  },
  {
    resource: "contacts_summary",
    beforeGetList: async (params) => {
      return applyFullTextSearch(["first_name", "last_name"])(params);
    },
  },
  {
    resource: "orders",
    beforeGetList: async (params, dataProvider) =>
      searchOrders(params, dataProvider),
  },
  {
    resource: "deals",
    beforeGetList: async (params) => {
      return applyFullTextSearch(["name", "category", "description"])(params);
    },
  },
];

export const getDataProvider = () => {
  if (import.meta.env.VITE_SUPABASE_URL === undefined) {
    throw new Error("Please set the VITE_SUPABASE_URL environment variable");
  }
  if (import.meta.env.VITE_SB_PUBLISHABLE_KEY === undefined) {
    throw new Error(
      "Please set the VITE_SB_PUBLISHABLE_KEY environment variable",
    );
  }
  return withLifecycleCallbacks(
    getDataProviderWithCustomMethods(),
    lifeCycleCallbacks,
  ) as CrmDataProvider;
};

/** Past this many customers a name is too common to narrow orders down. */
const ORDER_SEARCH_CUSTOMERS = 50;

/** Orders are found by their number or by the name of who bought. */
const searchOrders = async (
  params: GetListParams,
  dataProvider: DataProvider,
) => {
  if (!params.filter?.q) return params;
  const { q, ...filter } = params.filter;
  const { data: customers } = await dataProvider.getList(
    "contacts_summary",
    applyFullTextSearch(["first_name", "last_name", "company_name"])({
      pagination: { page: 1, perPage: ORDER_SEARCH_CUSTOMERS },
      sort: { field: "id", order: "DESC" },
      filter: { q },
    }),
  );
  const ids = customers.map((c) => c.id).join(",");
  return {
    ...params,
    filter: {
      ...filter,
      "@or": {
        "order_number@ilike": String(q).replace(/^#/, ""),
        ...(ids ? { "contact_id@in": `(${ids})` } : {}),
      },
    },
  };
};

const applyFullTextSearch = (columns: string[]) => (params: GetListParams) => {
  if (!params.filter?.q) {
    return params;
  }
  const { q, ...filter } = params.filter;
  return {
    ...params,
    filter: {
      ...filter,
      "@or": columns.reduce((acc, column) => {
        if (column === "email")
          return {
            ...acc,
            [`email_fts@ilike`]: q,
          };
        if (column === "phone")
          return {
            ...acc,
            [`phone_fts@ilike`]: q,
          };
        else
          return {
            ...acc,
            [`${column}@ilike`]: q,
          };
      }, {}),
    },
  };
};

const uploadToBucket = async (fi: RAFile) => {
  if (!fi.src.startsWith("blob:") && !fi.src.startsWith("data:")) {
    // Sign URL check if path exists in the bucket
    if (fi.path) {
      const { error } = await getSupabaseClient()
        .storage.from(ATTACHMENTS_BUCKET)
        .createSignedUrl(fi.path, 60);

      if (!error) {
        return fi;
      }
    }
  }

  const dataContent = fi.src
    ? await fetch(fi.src)
        .then((res) => {
          if (res.status !== 200) {
            return null;
          }
          return res.blob();
        })
        .catch(() => null)
    : fi.rawFile;

  if (dataContent == null) {
    // We weren't able to download the file from its src (e.g. user must be signed in on another website to access it)
    // or the file has no content (not probable)
    // In that case, just return it as is: when trying to download it, users should be redirected to the other website
    // and see they need to be signed in. It will then be their responsibility to upload the file back to the note.
    return fi;
  }

  const file = fi.rawFile;
  const fileParts = file.name.split(".");
  const fileExt = fileParts.length > 1 ? `.${file.name.split(".").pop()}` : "";
  const fileName = `${Math.random()}${fileExt}`;
  const filePath = `${fileName}`;
  const { error: uploadError } = await getSupabaseClient()
    .storage.from(ATTACHMENTS_BUCKET)
    .upload(filePath, dataContent);

  if (uploadError) {
    console.error("uploadError", uploadError);
    throw new Error("Failed to upload attachment");
  }

  const { data } = getSupabaseClient()
    .storage.from(ATTACHMENTS_BUCKET)
    .getPublicUrl(filePath);

  fi.path = filePath;
  fi.src = data.publicUrl;

  // save MIME type
  const mimeType = file.type;
  fi.type = mimeType;

  return fi;
};
