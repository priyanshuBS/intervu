import { expect, it } from "vitest";
import { NOT_INVITED } from "@/server/auth/allowlist";
import { signInErrorMessage } from "./sign-in-errors";

it("explains known codes and never echoes unknown ones", () => {
  expect(signInErrorMessage(undefined)).toBeNull();
  expect(signInErrorMessage(NOT_INVITED)).toMatch(/invite list/);
  expect(signInErrorMessage("<b>hi</b>")).toBe("Sign-in did not work. Please try again.");
  expect(signInErrorMessage("toString")).toBe("Sign-in did not work. Please try again.");
});
