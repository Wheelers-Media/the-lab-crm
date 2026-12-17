import { createContext, useContext } from "react";

export type CreateKind = "customer" | "booking" | "job" | "task" | "note";

export interface CreateOptions {
  /** The shop day a new booking starts on. */
  day?: string;
}

/** Opens the form for a new record from anywhere in the app. */
export const CreateContext = createContext<
  (kind: CreateKind, options?: CreateOptions) => void
>(() => {});

export const useCreate = () => useContext(CreateContext);
