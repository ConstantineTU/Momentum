import { expect, test, vi } from "vitest";
import { z } from "./zod.ts";

test("schemas validate data without generating code", () => {
  const generateCode = vi.fn(function blockedByCsp() {
    throw new EvalError("Blocked by the extension CSP");
  });
  vi.stubGlobal("Function", generateCode);

  const placeSchema = z.object({ name: z.string(), latitude: z.number() });
  const valid = placeSchema.safeParse({ name: "Minsk", latitude: 53.9 });
  const invalid = placeSchema.safeParse({ name: "Minsk", latitude: "53.9" });
  vi.unstubAllGlobals();

  expect(valid.success).toBe(true);
  expect(invalid.success).toBe(false);
  expect(generateCode).not.toHaveBeenCalled();
});
