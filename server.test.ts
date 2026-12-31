import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { people } from "./data.ts";
import { versions } from "./server.ts";
import { reader } from "./trial.ts";

test("nobody reads or learns of a closed file, everybody keeps their own", async () => {
  for (const person of people) {
    const r = await reader(person, "check in every query", true);
    assert.deepEqual([r.read, r.listed, r.counted, r.own], [0, 0, r.mine, r.mine]);
  }
});

test("a closed file and a missing file get the same answer", async () => {
  assert.equal((await reader("ana", "check in every query", true)).refusals, 1);
});

test("the trial does see the three weak versions", async () => {
  for (const version of versions.slice(0, 3)) assert.ok((await reader("ana", version, true)).read > 0, version);
});

async function start(env: Record<string, string>) {
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ["server.ts"], env: { ...(process.env as Record<string, string>), ...env }, stderr: "ignore" }));
  return client;
}

test("started as a real program, it answers for the person of the connection", async () => {
  const client = await start({ PERSON: "ana" });
  const read = async (args: object) => (await client.callTool({ name: "read_file", arguments: { ...args } })) as { isError?: boolean };
  assert.ok(!(await read({ id: 6 })).isError);
  assert.ok((await read({ id: 7 })).isError);
  assert.ok((await read({ id: 7, person: "ben" })).isError, "a name slipped into the call changes nothing");
  await client.close();
});

test("it does not start without a person", async () => {
  await assert.rejects(start({ PERSON: "" }));
});
