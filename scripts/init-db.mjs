import "dotenv/config";
import Database from "better-sqlite3";
import fs from "node:fs";

const rawUrl = process.env.DATABASE_URL ?? "file:./dev.db";
const dbPath = rawUrl.startsWith("file:") ? rawUrl.slice(5) : rawUrl;
const sql = fs.readFileSync("prisma/init.sql", "utf8");
const db = new Database(dbPath);

db.exec("PRAGMA foreign_keys = ON;");
db.exec(sql);
db.close();

console.log(`Initialized database at ${dbPath}`);
