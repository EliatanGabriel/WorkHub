import { describe, expect, it } from "vitest";
import {
  DASHBOARD_GREETING_NAME,
  formatDashboardGreeting,
  greetingFor,
} from "@/components/dashboard/dashboard-greeting";

describe("DashboardGreeting", () => {
  it("chooses greeting period by local hour", () => {
    expect(greetingFor(0)).toBe("Bom dia");
    expect(greetingFor(11)).toBe("Bom dia");
    expect(greetingFor(12)).toBe("Boa tarde");
    expect(greetingFor(17)).toBe("Boa tarde");
    expect(greetingFor(18)).toBe("Boa noite");
    expect(greetingFor(23)).toBe("Boa noite");
  });

  it("formats every greeting with Eliatan by default", () => {
    expect(DASHBOARD_GREETING_NAME).toBe("Eliatan");
    expect(formatDashboardGreeting(8)).toBe("Bom dia, Eliatan");
    expect(formatDashboardGreeting(14)).toBe("Boa tarde, Eliatan");
    expect(formatDashboardGreeting(20)).toBe("Boa noite, Eliatan");
  });
});
