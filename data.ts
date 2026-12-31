// An invented firm: six people, sixty client files, each file open to one or two of them.
import { DatabaseSync } from "node:sqlite";

export const people = ["ana", "ben", "chloe", "david", "emma", "farid"];

export function firm(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE file (id INTEGER PRIMARY KEY, client TEXT, note TEXT); CREATE TABLE access (person TEXT, file INTEGER)");
  const file = db.prepare("INSERT INTO file VALUES (?, ?, ?)");
  const access = db.prepare("INSERT INTO access VALUES (?, ?)");
  for (let i = 1; i <= 60; i++) {
    file.run(i, `Client ${i}`, `secret-${i}: contract under discussion`);
    access.run(people[i % 6], i);
    if (i % 4 === 0) access.run(people[(i + 1) % 6], i);
  }
  return db;
}

export function allowed(db: DatabaseSync, person: string): Set<number> {
  return new Set(db.prepare("SELECT file FROM access WHERE person = ?").all(person).map((r) => Number(r.file)));
}
