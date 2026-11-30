import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";

describe("csv export", () => {
  it("includes UTF-8 BOM, headers, escaping and formatting", () => {
    const csv = toCsv([{ name: 'Proj, "A"', date: "2026-01-01", notes: "linha1\nlinha2" }], [
      { key: "name", header: "Nome" },
      { key: "date", header: "Data" },
      { key: "notes", header: "Notas" },
    ]);
    expect(csv.startsWith("\uFEFFNome,Data,Notas\n")).toBe(true);
    expect(csv).toContain('"Proj, ""A"""');
    expect(csv).toContain('"linha1\nlinha2"');
  });

  it("neutralizes spreadsheet formula prefixes", () => {
    const csv = toCsv([{ value: "=SUM(A1:A9)" }, { value: "@cmd" }, { value: "+1+1" }, { value: "-2" }], [
      { key: "value", header: "Valor" },
    ]);
    expect(csv).toContain("'=SUM(A1:A9)");
    expect(csv).toContain("'@cmd");
    expect(csv).toContain("'+1+1");
    expect(csv).toContain("'-2");
  });
});
