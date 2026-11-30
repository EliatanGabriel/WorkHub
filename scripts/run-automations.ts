#!/usr/bin/env tsx
import { automationTriggerValues, type AutomationTrigger } from "../src/lib/db/schema";
import { ensureDbReady } from "../src/lib/db/client";
import { DEFAULT_AUTOMATIONS } from "../src/modules/automations/rules";
import { listAutomations, runAutomationById, runDueAutomations } from "../src/modules/automations/service";
import type { AutomationRunOutcome } from "../src/modules/automations/types";

type CliArgs = {
  trigger: AutomationTrigger;
  automation?: string;
  dryRun: boolean;
};

function readOption(argv: string[], name: string): string | undefined {
  const prefix = `--${name}=`;
  const option = argv.find((arg) => arg.startsWith(prefix));
  return option?.slice(prefix.length);
}

function parseArgs(argv: string[]): CliArgs {
  const raw = (readOption(argv, "trigger") ?? "manual").toUpperCase();
  if (!automationTriggerValues.includes(raw as AutomationTrigger)) {
    throw new Error(`Trigger inválido: ${raw}. Use schedule, manual ou ci.`);
  }
  return {
    trigger: raw as AutomationTrigger,
    automation: readOption(argv, "automation"),
    dryRun: argv.includes("--dry-run"),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.dryRun) {
    console.log(JSON.stringify({
      dryRun: true,
      trigger: args.trigger,
      automation: args.automation ?? null,
      automations: DEFAULT_AUTOMATIONS.map(({ key, type, trigger, enabled, intervalMinutes }) => ({
        key, type, trigger, enabled, intervalMinutes,
      })),
    }, null, 2));
    return;
  }
  await ensureDbReady();
  const outcomes: AutomationRunOutcome[] = [];
  if (args.automation) {
    outcomes.push(await runAutomationById(args.automation, args.trigger));
  } else if (args.trigger === "MANUAL") {
    for (const automation of await listAutomations()) {
      outcomes.push(await runAutomationById(automation.id, args.trigger));
    }
  } else {
    outcomes.push(...await runDueAutomations(args.trigger));
  }
  console.log(JSON.stringify({ trigger: args.trigger, automation: args.automation ?? null, outcomes }, null, 2));
  if (outcomes.some((outcome) => !outcome.ok)) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
