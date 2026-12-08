import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Minimal, SAFE Markdown renderer.
 * - Produces React elements; never uses dangerouslySetInnerHTML.
 * - Raw HTML in source is rendered as plain text (not executed).
 * - Links are sanitized (http/https/mailto/tel/relative only; no javascript:/data:).
 * Supports: headings, paragraphs, bold, italic, inline code,
 * fenced code blocks, blockquotes, ordered/unordered lists, tables, hr, links.
 */

function safeHref(url: string): string | null {
  const u = url.trim();
  if (!u) return null;
  // reject dangerous schemes
  const lower = u.toLowerCase().replace(/\s+/g, "");
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:") || lower.startsWith("file:")) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) {
    if (/^(https?|mailto|tel):/i.test(u)) return u;
    return null;
  }
  return u; // relative
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // tokenize inline: code, link, bold, italic
  const regex = /(`[^`]+`)|(\[[^\]]+\]\([^)]+\))|(\*\*[^*]+\*\*)|(\*[^*]+\*)|(_[^_]+_)/g;
  let last = 0; let m: RegExpExecArray | null; let i = 0;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("`") && tok.endsWith("`")) {
      nodes.push(<code key={`${keyPrefix}-c${i}`} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">{tok.slice(1, -1)}</code>);
    } else if (tok.startsWith("[")) {
      const lm = /\[([^\]]+)\]\(([^)]+)\)/.exec(tok);
      const label = lm?.[1] ?? tok;
      const href = lm ? safeHref(lm[2]) : null;
      if (href) nodes.push(<a key={`${keyPrefix}-l${i}`} href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline underline-offset-2 hover:no-underline">{label}</a>);
      else nodes.push(label);
    } else if (tok.startsWith("**")) {
      nodes.push(<strong key={`${keyPrefix}-b${i}`} className="font-semibold">{tok.slice(2, -2)}</strong>);
    } else if (tok.startsWith("*") || tok.startsWith("_")) {
      nodes.push(<em key={`${keyPrefix}-i${i}`}>{tok.slice(1, -1)}</em>);
    } else nodes.push(tok);
    last = m.index + tok.length; i++;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

type Block =
  | { type: "h"; level: number; text: string }
  | { type: "p"; text: string }
  | { type: "code"; lang?: string; code: string }
  | { type: "quote"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "table"; header: string[]; rows: string[][] }
  | { type: "hr" };

function splitRow(line: string): string[] {
  return line.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
}

function parseBlocks(src: string): Block[] {
  const lines = (src ?? "").replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") { i++; continue; }

    // fenced code
    const fence = /^```(\w*)\s*$/.exec(line.trim());
    if (fence) {
      const lang = fence[1]; const buf: string[] = []; i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) { buf.push(lines[i]); i++; }
      i++; blocks.push({ type: "code", lang, code: buf.join("\n") }); continue;
    }
    // hr
    if (/^(-\s*){3,}$|^(\*\s*){3,}$|^(_\s*){3,}$/.test(line.trim())) { blocks.push({ type: "hr" }); i++; continue; }
    // heading
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) { blocks.push({ type: "h", level: h[1].length, text: h[2].trim() }); i++; continue; }
    // table
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}.*$/.test(lines[i + 1])) {
      const header = splitRow(line); const rows: string[][] = []; i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") { rows.push(splitRow(lines[i])); i++; }
      blocks.push({ type: "table", header, rows }); continue;
    }
    // blockquote
    if (/^\s*>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^\s*>\s?/, "")); i++; }
      blocks.push({ type: "quote", text: buf.join(" ") }); continue;
    }
    // unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*+]\s+/, "")); i++; }
      blocks.push({ type: "ul", items }); continue;
    }
    // ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+\.\s+/, "")); i++; }
      blocks.push({ type: "ol", items }); continue;
    }
    // paragraph
    const buf: string[] = [line]; i++;
    while (i < lines.length && lines[i].trim() !== "" && !/^(#{1,6}\s|```|>\s?|\s*[-*+]\s|\s*\d+\.\s)/.test(lines[i]) && !(lines[i].includes("|") && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] ?? ""))) { buf.push(lines[i]); i++; }
    blocks.push({ type: "p", text: buf.join(" ") });
  }
  return blocks;
}

const H_CLASS: Record<number, string> = {
  1: "mt-6 mb-3 text-2xl font-semibold tracking-tight",
  2: "mt-6 mb-3 text-xl font-semibold tracking-tight",
  3: "mt-5 mb-2 text-lg font-semibold",
  4: "mt-4 mb-2 text-base font-semibold",
  5: "mt-4 mb-1.5 text-sm font-semibold",
  6: "mt-4 mb-1.5 text-sm font-medium text-muted-foreground",
};

export function Markdown({ content, className }: { content?: string | null; className?: string }) {
  const blocks = parseBlocks(content ?? "");
  if (blocks.length === 0) return <p className="text-sm text-muted-foreground">Sem conteúdo.</p>;
  return (
    <div className={cn("space-y-3 text-sm leading-7 text-foreground/90 [&_a]:break-words", className)}>
      {blocks.map((b, idx) => {
        const key = `b${idx}`;
        if (b.type === "h") {
          const Tag = (`h${Math.min(6, b.level)}`) as keyof React.JSX.IntrinsicElements;
          return <Tag key={key} className={H_CLASS[b.level] ?? H_CLASS[4]}>{renderInline(b.text, key)}</Tag>;
        }
        if (b.type === "p") return <p key={key}>{renderInline(b.text, key)}</p>;
        if (b.type === "code") return (
          <pre key={key} className="overflow-x-auto rounded-lg border border-border/60 bg-muted/50 p-3 font-mono text-xs leading-6">
            <code>{b.code}</code>
          </pre>
        );
        if (b.type === "quote") return <blockquote key={key} className="border-l-2 border-border pl-3 italic text-muted-foreground">{renderInline(b.text, key)}</blockquote>;
        if (b.type === "hr") return <hr key={key} className="border-border" />;
        if (b.type === "ul") return <ul key={key} className="list-disc space-y-1 pl-5">{b.items.map((it, j) => <li key={j}>{renderInline(it, `${key}-${j}`)}</li>)}</ul>;
        if (b.type === "ol") return <ol key={key} className="list-decimal space-y-1 pl-5">{b.items.map((it, j) => <li key={j}>{renderInline(it, `${key}-${j}`)}</li>)}</ol>;
        if (b.type === "table") return (
          <div key={key} className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead><tr>{b.header.map((h, j) => <th key={j} className="border border-border bg-muted/50 px-2 py-1.5 text-left font-semibold">{renderInline(h, `${key}-h${j}`)}</th>)}</tr></thead>
              <tbody>{b.rows.map((r, ri) => <tr key={ri}>{r.map((c, ci) => <td key={ci} className="border border-border px-2 py-1.5">{renderInline(c, `${key}-${ri}-${ci}`)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        );
        return null;
      })}
    </div>
  );
}
