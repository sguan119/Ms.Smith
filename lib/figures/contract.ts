import type { ComponentType } from "react";
import type { z } from "zod";

export type FigureComponentProps<Props = unknown> = {
  props: Props;
  highlightedPart?: string;
};

export type FigureRegistration = {
  component: ComponentType<FigureComponentProps<any>>;
  propsSchema: z.ZodType;
  parts: readonly string[];
  expandable: boolean;
  source: string;
};
