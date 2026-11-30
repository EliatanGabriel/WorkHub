import { toDateInputValue } from "@/lib/dates";
import { assertAccess } from "@/lib/security/access";
import { getSettings } from "@/modules/settings/service";

export async function GET() {
  await assertAccess();
  const values = await getSettings();
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), values }, null, 2);
  const stamp = toDateInputValue(new Date());
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="workhub-settings-${stamp}.json"`,
    },
  });
}
