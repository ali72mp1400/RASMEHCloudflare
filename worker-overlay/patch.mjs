import fs from "node:fs";
let source = fs.readFileSync("index.js", "utf8");
const anchor = '  if (path === "/api/v1/bootstrap" && method === "GET") {';
if (!source.includes(anchor)) throw new Error("Bootstrap route anchor missing");
if (!source.includes('path === "/api/v1/app-state"')) {
 const route = [
 '  // Safe whole-app snapshot sync with optimistic revision control.',
 '  if (path === "/api/v1/app-state" && (method === "GET" || method === "PUT")) {',
 '    if (!["admin", "principal"].includes(auth.role)) return json({ error: "Forbidden" }, 403);',
 '    if (method === "GET") {',
 '      const row = await env.DB.prepare("SELECT snapshot_json, revision, updated_at FROM app_state WHERE school_id = ?").bind(schoolId).first();',
 '      let snapshot = { students: [], schoolName: "", academicYear: "" };',
 '      if (row && row.snapshot_json) { try { snapshot = JSON.parse(row.snapshot_json); } catch { return json({ error: "Stored app snapshot is invalid" }, 500); } }',
 '      return json({ ok: true, revision: row ? row.revision : 0, snapshot, updated_at: row ? row.updated_at : null });',
 '    }',
 '    let body; try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }',
 '    if (!body || !Number.isSafeInteger(body.expected_revision) || body.expected_revision < 0 || !body.snapshot || typeof body.snapshot !== "object" || Array.isArray(body.snapshot) || !Array.isArray(body.snapshot.students) || typeof (body.snapshot.schoolName || "") !== "string" || typeof (body.snapshot.academicYear || "") !== "string") return json({ error: "expected_revision and a valid snapshot are required" }, 400);',
 '    const snapshot = { students: body.snapshot.students, schoolName: String(body.snapshot.schoolName || "").slice(0,200), academicYear: String(body.snapshot.academicYear || "").slice(0,80) };',
 '    const serialized = JSON.stringify(snapshot);',
 '    if (new TextEncoder().encode(serialized).byteLength > 4*1024*1024) return json({ error: "Snapshot exceeds 4 MiB limit" }, 413);',
 '    const result = await env.DB.prepare("INSERT INTO app_state (school_id,snapshot_json,revision,updated_by,updated_at) VALUES (?, ?, 1, ?, CURRENT_TIMESTAMP) ON CONFLICT(school_id) DO UPDATE SET snapshot_json=excluded.snapshot_json, revision=app_state.revision+1, updated_by=excluded.updated_by, updated_at=CURRENT_TIMESTAMP WHERE app_state.revision=?").bind(schoolId,serialized,auth.userId,body.expected_revision).run();',
 '    if (!result || !result.meta || !result.meta.changes) { const current = await env.DB.prepare("SELECT revision FROM app_state WHERE school_id=?").bind(schoolId).first(); return json({ error:"Revision conflict", conflict:true, current_revision:current ? current.revision : 0 },409); }',
 '    const current = await env.DB.prepare("SELECT revision,updated_at FROM app_state WHERE school_id=?").bind(schoolId).first();',
 '    return json({ ok:true, revision:current.revision, updated_at:current.updated_at });',
 '  }',
 ''
 ].join("\n");
 source = source.replace(anchor, route + anchor);
 fs.writeFileSync("index.js", source);
}
fs.mkdirSync("migrations", { recursive: true });
fs.writeFileSync("migrations/0005_app_state_snapshot.sql", "-- Additive snapshot storage; existing records remain untouched.\nCREATE TABLE IF NOT EXISTS app_state (school_id TEXT PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE, snapshot_json TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, updated_by TEXT, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);\n");
let tests = fs.readFileSync("tests/worker.test.js", "utf8");
if (!tests.includes("GET /api/v1/app-state revision-zero")) {
 tests += "\n\ntest(\"GET /api/v1/app-state revision-zero\", async () => { const { default: worker } = await import(\"../index.js\"); const env={ADMIN_API_TOKEN:\"secret-value\",DB:{prepare(){return {bind(){return this},async first(){return null}}}}}; const r=await worker.fetch(new Request(\"https://example.test/api/v1/app-state\",{headers:{authorization:\"Bearer secret-value\",\"x-school-id\":\"school-demo\"}}),env); assert.equal(r.status,200); assert.equal((await r.json()).revision,0); });\n";
 fs.writeFileSync("tests/worker.test.js", tests);
}
