import { afterEach, expect, test, vi } from "vitest";
import { savePreferences } from "./api";
afterEach(() => vi.unstubAllGlobals());
const prefs = { timezone: "Etc/GMT+5", default_spread: "0" };
const lost = new TypeError("Failed to fetch");
test("verifies a lost response before retrying", async () => {
  const fetcher = vi
    .fn()
    .mockRejectedValueOnce(lost)
    .mockResolvedValueOnce(Response.json(prefs));
  vi.stubGlobal("fetch", fetcher);
  expect(await savePreferences("/workspaces/owner", prefs)).toEqual(prefs);
  expect(fetcher.mock.calls.map((c) => c[1].method)).toEqual(["PATCH", "GET"]);
});
test("uses POST when PATCH fails and the readback shows the previous settings", async () => {
  const fetcher = vi
    .fn()
    .mockRejectedValueOnce(lost)
    .mockResolvedValueOnce(
      Response.json({ ...prefs, timezone: "Asia/Kolkata" }),
    )
    .mockResolvedValueOnce(Response.json(prefs));
  vi.stubGlobal("fetch", fetcher);
  expect(await savePreferences("/workspaces/owner", prefs)).toEqual(prefs);
  expect(fetcher.mock.calls.map((c) => c[1].method)).toEqual([
    "PATCH",
    "GET",
    "POST",
  ]);
});
