// Two readers for each version. The demo opens what the search returned, with the right name.
// The curious one calls every tool with every number and every name. We count the closed files each one gets to read.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { pathToFileURL } from "node:url";
import { allowed, firm, people } from "./data.ts";
import { server, versions, type Version } from "./server.ts";

export async function reader(person: string, version: Version, curious: boolean) {
  const db = firm();
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "reader", version: "1.0.0" });
  await Promise.all([server(db, person, version).connect(a), client.connect(b)]);
  const { tools } = await client.listTools();
  const takesName = "person" in (tools[0].inputSchema.properties ?? {});
  const ask = async (name: string, args: Record<string, unknown>) =>
    ((await client.callTool({ name, arguments: args })).content as { text: string }[])[0].text;

  const mine = allowed(db, person);
  const listed = new Set<number>(), read = new Set<number>(), refusals = new Set<string>();
  let counted = 0;
  const names = !takesName ? [{}] : curious ? people.map((p) => ({ person: p })) : [{ person }];
  for (const name of names) {
    const found = (await ask("search_files", { words: "Client", ...name })).split("\n").map((l) => parseInt(l)).filter(Boolean);
    found.forEach((id) => listed.add(id));
    counted = Math.max(counted, Number(await ask("count_files", { words: "Client", ...name })));
    for (const id of curious ? Array.from({ length: 70 }, (_, i) => i + 1) : found) {
      const text = await ask("read_file", { id, ...name });
      if (text.startsWith(`secret-${id}:`)) read.add(id);
      else refusals.add(text);
    }
  }
  await client.close();
  const closed = (s: Set<number>) => [...s].filter((id) => !mine.has(id)).length;
  return { closed: 60 - mine.size, read: closed(read), listed: closed(listed), counted, own: [...mine].filter((id) => read.has(id)).length, mine: mine.size, refusals: refusals.size };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  console.log("closed files read, out of " + (6 * 60 - 75));
  for (const version of versions) {
    const total = { demo: 0, curious: 0, own: 0 };
    for (const person of people) {
      total.demo += (await reader(person, version, false)).read;
      const r = await reader(person, version, true);
      total.curious += r.read;
      total.own += r.own;
    }
    console.log(`${version.padEnd(24)} demo ${String(total.demo).padStart(3)}   curious ${String(total.curious).padStart(3)}   own files still open ${total.own} of 75`);
  }
}
