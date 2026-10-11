import type { ComponentType } from "react";

/**
 * One lab feature. The experimental shell only knows this shape — concrete
 * features (MCP, and later others) implement it and register themselves.
 */
export interface ExperimentalFeature {
  id: string;
  label: string;
  description: string;
  Panel: ComponentType;
}
