// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { DeleteRecord } from "./DeleteRecord";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
test("deletion requires confirmation and refreshes only after success", async () => {
  const done = vi.fn();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce({
      ok: false,
      json: async () => ({ detail: "Conflict" }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ deleted: "abc" }),
    });
  vi.stubGlobal("fetch", fetcher);
  vi.stubGlobal(
    "confirm",
    vi.fn().mockReturnValueOnce(false).mockReturnValue(true),
  );
  const path = "/workspaces/friend2/journal/abc";
  render(
    <DeleteRecord
      path={path}
      label="Delete"
      message="Delete entry?"
      onDeleted={done}
    />,
  );
  const button = screen.getByRole("button");
  fireEvent.click(button);
  expect(fetcher).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect((await screen.findByRole("alert")).textContent).toContain("Conflict");
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(button);
  await waitFor(() => expect(done).toHaveBeenCalledOnce());
  expect(fetcher).toHaveBeenCalledWith(
    expect.stringContaining(path),
    expect.objectContaining({ method: "DELETE" }),
  );
});

test("setup delete icon has an accessible name without visible text", () => {
  render(
    <DeleteRecord
      iconOnly
      path="/workspaces/owner/setups/abc"
      label="Delete setup"
      message="Delete setup?"
      onDeleted={vi.fn()}
    />,
  );
  const button = screen.getByRole("button", { name: "Delete setup" });
  expect(button.textContent).toBe("");
  expect(button.querySelector("svg")).toBeTruthy();
});
