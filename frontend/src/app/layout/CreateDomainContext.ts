import { createContext } from "react";

export const CreateDomainContext = createContext<{
  open: boolean;
  setOpen: (open: boolean) => void;
} | null>(null);
