import React, { createContext, useContext } from "react";

export const WorkbenchContext = createContext({
  insideMultiHost: false,
  activeToolId: null,
  splitToolId: null,
  openedTools: [],
  openSplitTool: () => {},
  closeSplit: () => {},
});

export function useWorkbench() {
  return useContext(WorkbenchContext);
}
