import { describe, expect, it } from "vitest";
import { getNavbarLinks } from "../../src/components/navbar-links.js";

describe("navbar links by authentication state", () => {
  it("shows Masuk and Daftar only for unauthenticated visitors", () => {
    const guestLinks = getNavbarLinks(false);
    expect(guestLinks.map((l) => l.href)).toEqual(["/login", "/register"]);
  });

  it("hides Masuk and Daftar and shows app navigation for authenticated users", () => {
    const authLinks = getNavbarLinks(true);
    const hrefs = authLinks.map((l) => l.href);
    expect(hrefs).not.toContain("/login");
    expect(hrefs).not.toContain("/register");
    expect(hrefs).toEqual(["/dashboard", "/shop", "/uploads/new", "/settings"]);
  });
});
