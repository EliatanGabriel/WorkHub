/**
 * Reparo de integridade (controlado): cria bug_details + histórico para bugs
 * legados sem detalhes. Padrão: apenas diagnóstico (dry-run).
 * Uso: npx tsx scripts/repair-integrity.ts [--apply]
 */
import { createClient } from "@libsql/client";
import path from "node:path";

async function main() {

  const apply = process.argv.includes("--apply");
  const dbPath = path.resolve(process.env.DATABASE_URL?.replace(/^file:/, "") ?? "./data/workhub.db");
  const client = createClient({ url: `file:${dbPath}` });

  const result = await client.execute(
    `SELECT d.id, d.title, d.status FROM demands d
     WHERE d.type = 'BUG' AND NOT EXISTS (SELECT 1 FROM bug_details b WHERE b.demand_id = d.id)`,
  );
  const rows = result.rows as unknown as Array<{ id: string; title: string; status: string }>;

  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", db: dbPath, bugsWithoutDetails: rows.length, sample: rows.slice(0, 10) }, null, 2));

  if (apply) {
    for (const bug of rows) {
      const now = Date.now();
      await client.execute({
        sql: "INSERT INTO bug_details (demand_id, status, created_at, updated_at) VALUES (?, 'ABERTO', ?, ?)",
        args: [bug.id, now, now],
      });
      await client.execute({
        sql: "INSERT INTO bug_history (id, demand_id, action, from_status, to_status, created_at) VALUES (?, ?, 'CREATED', NULL, 'ABERTO', ?)",
        args: [crypto.randomUUID(), bug.id, now],
      });
    }
    console.log(JSON.stringify({ repaired: rows.length }));
  } else {
    console.log("Dry-run: nenhuma alteração feita. Para aplicar: npx tsx scripts/repair-integrity.ts --apply");
  }
  client.close();
}

void main();
