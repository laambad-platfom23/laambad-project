import { describe, expect, it } from "vitest";
import { clientSchemaProblem } from "./harness/prisma-client-check.mjs";

const schema = 'model User {\n  id String @id\n}\n';

describe("the generated Prisma client must come from this checkout's schema", () => {
  it("passes when the client was generated from the same schema, whatever the line endings", () => {
    expect(clientSchemaProblem(schema, schema.replace(/\n/g, "\r\n"))).toBeNull();
  });

  it("explains a client generated from another schema (another worktree's prisma generate)", () => {
    const other = schema.replace("}", "  tokenVersion Int\n}");
    expect(clientSchemaProblem(schema, other)).toMatch(/npx prisma generate/);
  });

  it("explains a missing client", () => {
    expect(clientSchemaProblem(schema, null)).toMatch(/npx prisma generate/);
  });
});
