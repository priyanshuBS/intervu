import { expect, it } from "vitest";
import { signInErrorMessage } from "./sign-in-errors";

it("explains known codes and never echoes unknown ones", () => {
  expect(signInErrorMessage(undefined)).toBeNull();
  expect(signInErrorMessage("email_not_verified")).toMatch(/not verified/);
  expect(signInErrorMessage("<b>hi</b>")).toBe("Sign-in did not work. Please try again.");
  expect(signInErrorMessage("toString")).toBe("Sign-in did not work. Please try again.");
});
