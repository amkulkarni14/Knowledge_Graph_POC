import { createContext } from "react";

export const CreateWorkspaceContext = createContext<{
  open: boolean;
  setOpen: (open: boolean) => void;
} | null>(null);
