import type {
  AutomationConfig,
  AutomationRunStatus,
  AutomationTrigger,
  AutomationType,
} from "@/lib/db/schema";

export type AutomationActionResult = {
  ok: boolean;
  runId: string;
  message: string;
};

export type AutomationRunOutcome = {
  ok: boolean;
  runId: string;
  status: AutomationRunStatus;
  message: string;
  skipped: boolean;
};

export type AutomationHandlerContext = {
  automation: {
    id: string;
    key: string;
    type: AutomationType;
    trigger: AutomationTrigger;
    intervalMinutes: number;
    config: AutomationConfig;
  };
  config: AutomationConfig;
  trigger: AutomationTrigger;
  now: Date;
};

export type AutomationHandlerResult = {
  itemsAffected: number;
  summary: AutomationConfig;
};

export type AutomationHandler = (context: AutomationHandlerContext) => Promise<AutomationHandlerResult>;
