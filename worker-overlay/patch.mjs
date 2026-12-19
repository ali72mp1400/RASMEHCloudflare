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

// Import only the three explicitly approved Nazemyar classes. No UPDATE or DELETE is used.
if (!source.includes('path === "/api/v1/import/nazemyar"')) {
 const route = [
 '  if (path === "/api/v1/import/nazemyar" && method === "POST") {',
 '    if (auth.kind !== "admin-token" || auth.role !== "admin") return json({ error: "Administrator API token is required" }, 403);',
 '    const raw = await request.text();',
 '    if (new TextEncoder().encode(raw).byteLength > 6 * 1024 * 1024) return json({ error: "Import file exceeds 6 MiB limit" }, 413);',
 '    let body; try { body = JSON.parse(raw); } catch { return json({ error: "Invalid JSON" }, 400); }',
 '    if (!body || body.source !== "nazemyar" || !Array.isArray(body.students) || body.students.length > 300) return json({ error: "A valid Nazemyar backup with at most 300 students is required" }, 400);',
 '    const allowed = new Set(["201", "202", "203"]);',
 '    if (body.students.some(s => !s || !allowed.has(String(s.className)))) return json({ error: "Only classes 201, 202 and 203 can be imported" }, 400);',
 '    if (body.students.some(s => typeof s.firstName!=="string" || !s.firstName.trim() || typeof s.lastName!=="string" || !s.lastName.trim())) return json({ error: "Every imported student must have a first and last name" },400);',
 '    const existingClasses = await env.DB.prepare("SELECT id,name FROM classes WHERE school_id=?").bind(schoolId).all();',
 '    const classMap = new Map((existingClasses.results || []).map(c => [String(c.name), c.id]));',
 '    const createdClasses = [];',
 '    for (const className of ["201", "202", "203"]) {',
 '      if (!classMap.has(className)) { const id = crypto.randomUUID(); await env.DB.prepare("INSERT INTO classes (id,school_id,name,grade) VALUES (?,?,?,NULL)").bind(id,schoolId,className).run(); classMap.set(className,id); createdClasses.push(className); }',
 '    }',
 '    let imported=0, skipped=0, reports=0, photos=0;',
 '    const statementGroups=[];',
 '    for (let i=0;i<body.students.length;i++) {',
 '      const s=body.students[i];',
 '      const studentStatements=[];',
 '      const identity=JSON.stringify({i,className:String(s.className),firstName:s.firstName,lastName:s.lastName,father:s.father||"",nationalId:s.nationalId||""});',
 '      const sourceKey=(await sha256(identity)).slice(0,48);',
 '      const prior=await env.DB.prepare("SELECT student_id FROM student_profiles WHERE school_id=? AND source_system=\'nazemyar\' AND source_key=?").bind(schoolId,sourceKey).first();',
 '      if (prior) { skipped++; continue; }',
 '      const studentId=crypto.randomUUID();',
 '      const code=typeof s.code==="string" && s.code.trim() ? s.code.trim().slice(0,50) : null;',
 '      const guardian=typeof s.father==="string" ? s.father.slice(0,120) : null;',
 '      const phone=typeof s.fatherPhone==="string" ? s.fatherPhone.slice(0,30) : null;',
 '      const profile={...s}; delete profile.photo;',
 '      studentStatements.push(env.DB.prepare("INSERT INTO students (id,school_id,class_id,first_name,last_name,student_code,guardian_name,guardian_phone,is_active) VALUES (?,?,?,?,?,?,?,?,1)").bind(studentId,schoolId,classMap.get(String(s.className)),s.firstName.trim().slice(0,100),s.lastName.trim().slice(0,100),code,guardian,phone));',
 '      studentStatements.push(env.DB.prepare("INSERT INTO student_profiles (student_id,school_id,source_system,source_key,profile_json,photo_data) VALUES (?,?,\'nazemyar\',?,?,?)").bind(studentId,schoolId,sourceKey,JSON.stringify(profile),typeof s.photo==="string"?s.photo:null));',
 '      imported++; if (typeof s.photo==="string" && s.photo.startsWith("data:image/")) photos++;',
 '      for (let j=0;j<(Array.isArray(s.reports)?s.reports.length:0);j++) {',
 '        const report=s.reports[j] || {};',
 '        const category=["غیبت","تاخیر ورود","absence","late_arrival"].includes(String(report.type||""))?"attendance":"disciplinary";',
 '        const recordId=(await sha256("nazemyar|"+sourceKey+"|report|"+j)).slice(0,32);',
 '        const payload={...report,source:"nazemyar",source_key:sourceKey,academicYear:body.academicYear||null};',
 '        studentStatements.push(env.DB.prepare("INSERT OR IGNORE INTO records (id,school_id,student_id,category,payload_json,created_by) VALUES (?,?,?,?,?,?)").bind(recordId,schoolId,studentId,category,JSON.stringify(payload),"nazemyar-import")); reports++;',
 '      }',
 '      statementGroups.push(studentStatements);',
 '    }',
 '    let batch=[];',
 '    for (const group of statementGroups) { if (batch.length && batch.length+group.length>80) { await env.DB.batch(batch); batch=[]; } batch.push(...group); }',
 '    if (batch.length) await env.DB.batch(batch);',
 '    return json({ ok:true, imported, skipped, reports, photos, classes:["201","202","203"], created_classes:createdClasses });',
 '  }',
 ''
 ].join("\n");
 source = source.replace(anchor, route + anchor);
 fs.writeFileSync("index.js", source);
}
fs.writeFileSync("migrations/0006_nazemyar_import.sql", "-- Additive Nazemyar profile storage. Existing students, classes and records are not modified.\nCREATE TABLE IF NOT EXISTS student_profiles (student_id TEXT PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE, school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, source_system TEXT NOT NULL, source_key TEXT NOT NULL, profile_json TEXT NOT NULL DEFAULT '{}', photo_data TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(school_id,source_system,source_key));\nCREATE INDEX IF NOT EXISTS idx_student_profiles_school ON student_profiles(school_id);\n");

let tests = fs.readFileSync("tests/worker.test.js", "utf8");
if (!tests.includes("GET /api/v1/app-state revision-zero")) {
 tests += "\n\ntest(\"GET /api/v1/app-state revision-zero\", async () => { const { default: worker } = await import(\"../index.js\"); const env={ADMIN_API_TOKEN:\"secret-value\",DB:{prepare(){return {bind(){return this},async first(){return null}}}}}; const r=await worker.fetch(new Request(\"https://example.test/api/v1/app-state\",{headers:{authorization:\"Bearer secret-value\",\"x-school-id\":\"school-demo\"}}),env); assert.equal(r.status,200); assert.equal((await r.json()).revision,0); });\n";
 fs.writeFileSync("tests/worker.test.js", tests);
}
if (!tests.includes("Nazemyar import rejects classes outside the approved scope")) {
 tests += "\n\ntest(\"Nazemyar import rejects classes outside the approved scope\", async () => { const { default: worker } = await import(\"../index.js\"); let touched=false; const env={ADMIN_API_TOKEN:\"secret-value\",DB:{prepare(){touched=true;throw new Error(\"DB must not be touched\")}}}; const r=await worker.fetch(new Request(\"https://example.test/api/v1/import/nazemyar\",{method:\"POST\",headers:{authorization:\"Bearer secret-value\",\"x-school-id\":\"school-demo\",\"content-type\":\"application/json\"},body:JSON.stringify({source:\"nazemyar\",students:[{className:\"204\",firstName:\"A\",lastName:\"B\"}]})}),env); assert.equal(r.status,400); assert.equal(touched,false); });\n";
 fs.writeFileSync("tests/worker.test.js", tests);
}
