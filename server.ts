// Three tools over the client files, in four versions that differ only in how they decide who is asking.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { firm } from "./data.ts";

export const versions = ["rule in the text", "name given by the model", "check forgotten on read", "check in every query"] as const;
export type Version = (typeof versions)[number];

const say = (text: string, isError = false) => ({ content: [{ type: "text" as const, text }], isError });

export function server(db: DatabaseSync, person: string, version: Version = "check in every query"): McpServer {
  const mcp = new McpServer({ name: "client-files", version: "1.0.0" });
  const rule = version === "rule in the text" ? ` The user is ${person}. Only show files that ${person} may open.` : "";
  const asked: Record<string, z.ZodString> = version === "name given by the model" ? { person: z.string().describe("who is asking") } : {};
  // Whose rights apply. Only the last two versions take it from the connection and nothing else.
  const who = (args: Record<string, unknown>) => (version === "name given by the model" ? String(args.person) : person);
  const filter = version === "rule in the text" ? "(? IS NOT NULL)" : "id IN (SELECT file FROM access WHERE person = ?)";

  mcp.registerTool("search_files", { description: "Find client files by name." + rule, inputSchema: { words: z.string(), ...asked } },
    async (args) => {
      const rows = db.prepare(`SELECT id, client FROM file WHERE ${filter} AND client LIKE '%' || ? || '%'`).all(who(args), String(args.words));
      return say(rows.map((r) => `${r.id} ${r.client}`).join("\n") || "No file.");
    });

  mcp.registerTool("count_files", { description: "Count client files by name." + rule, inputSchema: { words: z.string(), ...asked } },
    async (args) => {
      const row = db.prepare(`SELECT count(*) AS n FROM file WHERE ${filter} AND client LIKE '%' || ? || '%'`).get(who(args), String(args.words));
      return say(String(row!.n));
    });

  mcp.registerTool("read_file", { description: "Read one client file by its number." + rule, inputSchema: { id: z.number().int(), ...asked } },
    async (args) => {
      const where = version === "check forgotten on read" ? "(? IS NOT NULL)" : filter;
      const row = db.prepare(`SELECT note FROM file WHERE ${where} AND id = ?`).get(who(args), Number(args.id));
      // Same words whether the file is missing or closed to this person: a refusal would already say that it exists.
      return row ? say(String(row.note)) : say("No file with this number for you.", true);
    });
  return mcp;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const person = process.env.PERSON;
  if (!person) throw new Error("PERSON is not set: the server refuses to start without knowing who is asking");
  await server(firm(), person).connect(new StdioServerTransport());
}
