import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import {
  db,
  usersTable,
  projectsTable,
  projectFilesTable,
  generationsTable,
} from "@workspace/db";

import app from "../src/app";
import { makeToken } from "../src/middleware/auth";

interface TestUser {
  id: number;
  email: string;
  cookie: string;
}

let server: http.Server;
let baseUrl: string;
let userA: TestUser;
let userB: TestUser;
let projectId: number;
let fileId: number;

async function makeUser(email: string): Promise<TestUser> {
  const passwordHash = await bcrypt.hash("password123", 4);
  const [row] = await db
    .insert(usersTable)
    .values({
      email,
      passwordHash,
      emailVerified: true,
      active: true,
    })
    .returning();
  const token = makeToken({ id: row.id, email: row.email });
  return { id: row.id, email: row.email, cookie: `token=${token}` };
}

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;

  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  userA = await makeUser(`xacc-a-${stamp}@test.local`);
  userB = await makeUser(`xacc-b-${stamp}@test.local`);

  const [project] = await db
    .insert(projectsTable)
    .values({
      userId: userA.id,
      name: "User A's Project",
      purpose: "purpose",
      toneOfVoice: "tone",
      audience: "audience",
      brandGuidelines: "guidelines",
      ctaStyle: "cta",
    })
    .returning();
  projectId = project.id;

  const [file] = await db
    .insert(projectFilesTable)
    .values({
      projectId,
      filename: "source.txt",
      mimeType: "text/plain",
      textContent: "hello world",
    })
    .returning();
  fileId = file.id;
});

after(async () => {
  try {
    await db.delete(generationsTable).where(eq(generationsTable.projectId, projectId));
    await db.delete(projectFilesTable).where(eq(projectFilesTable.projectId, projectId));
    await db.delete(projectsTable).where(eq(projectsTable.id, projectId));
    await db.delete(usersTable).where(eq(usersTable.id, userA.id));
    await db.delete(usersTable).where(eq(usersTable.id, userB.id));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

async function asUserB(
  method: string,
  path: string,
  body?: unknown,
): Promise<Response> {
  const headers: Record<string, string> = { Cookie: userB.cookie };
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  return fetch(`${baseUrl}${path}`, { method, headers, body: payload });
}

async function expect404(res: Response, label: string): Promise<void> {
  const text = await res.text();
  assert.equal(
    res.status,
    404,
    `Expected 404 from ${label}, got ${res.status}. Body: ${text}`,
  );
}

const projectScopedJsonCases: Array<{
  name: string;
  method: string;
  path: () => string;
  body?: unknown;
}> = [
  {
    name: "GET /projects/:id",
    method: "GET",
    path: () => `/api/projects/${projectId}`,
  },
  {
    name: "PATCH /projects/:id",
    method: "PATCH",
    path: () => `/api/projects/${projectId}`,
    body: { name: "hijacked" },
  },
  {
    name: "DELETE /projects/:id",
    method: "DELETE",
    path: () => `/api/projects/${projectId}`,
  },
  {
    name: "GET /projects/:id/files",
    method: "GET",
    path: () => `/api/projects/${projectId}/files`,
  },
  {
    name: "POST /projects/:id/files/redraft",
    method: "POST",
    path: () => `/api/projects/${projectId}/files/redraft`,
    body: { language: "english" },
  },
  {
    name: "DELETE /projects/:id/files/:fileId",
    method: "DELETE",
    path: () => `/api/projects/${projectId}/files/${fileId}`,
  },
  {
    name: "POST /content/generate",
    method: "POST",
    path: () => `/api/content/generate`,
    body: {
      projectId: 0, // placeholder, replaced below
      inputText: "hello",
      language: "english",
      outputs: [{ type: "x_post", count: 1 }],
    },
  },
  {
    name: "POST /content/adjust",
    method: "POST",
    path: () => `/api/content/adjust`,
    body: {
      projectId: 0,
      type: "x_post",
      inputText: "hello",
      language: "english",
      lengthPercent: 0,
    },
  },
  {
    name: "POST /content/danishify",
    method: "POST",
    path: () => `/api/content/danishify`,
    body: {
      projectId: 0,
      type: "x_post",
      currentContent: "hello",
      language: "english",
    },
  },
  {
    name: "POST /content/suggest-topics",
    method: "POST",
    path: () => `/api/content/suggest-topics`,
    body: {
      projectId: 0,
      channel: "linkedin",
      language: "english",
      count: 1,
    },
  },
  {
    name: "POST /generations",
    method: "POST",
    path: () => `/api/generations`,
    body: {
      projectId: 0,
      projectName: "stolen",
      inputText: "hello",
      language: "english",
      outputs: [],
    },
  },
];

for (const c of projectScopedJsonCases) {
  test(`user B cannot access user A's project via ${c.name}`, async () => {
    const body =
      c.body && typeof c.body === "object"
        ? { ...(c.body as Record<string, unknown>), projectId }
        : c.body;
    const finalBody =
      body && typeof body === "object" && "projectId" in body
        ? // ensure projectId is always the real one if the field exists
          { ...(body as Record<string, unknown>), projectId }
        : body;
    const res = await asUserB(c.method, c.path(), finalBody);
    await expect404(res, c.name);
  });
}

test("user B cannot access user A's project via POST /projects/:id/files (multipart)", async () => {
  const fd = new FormData();
  fd.append(
    "file",
    new Blob(["hello from user B"], { type: "text/plain" }),
    "intruder.txt",
  );
  const res = await asUserB("POST", `/api/projects/${projectId}/files`, fd);
  await expect404(res, "POST /projects/:id/files");
});
