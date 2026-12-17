import { createContext, useContext } from "react";

export type CreateKind = "customer" | "booking" | "job" | "task" | "note";

/** Opens the form for a new record from anywhere in the app. */
export const CreateContext = createContext<(kind: CreateKind) => void>(
  () => {},
);

export const useCreate = () => useContext(CreateContext);
