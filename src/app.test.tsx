// @vitest-environment jsdom
import { test, expect } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App, { TimezoneButtons } from "./App";
import { local, instant } from "./api";
test("workspace selector", () => {
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  expect(screen.getByText("Ajith").getAttribute("href")).toBe("/ajith");
  expect(screen.getByText("Malai").getAttribute("href")).toBe("/malai");
  expect(screen.queryByText("friend3")).toBeNull();
});
test("IST boundary roundtrip", () => {
  const utc = "2026-12-25T20:00:00.000Z";
  expect(local(utc)).toBe("2026-12-26T01:30");
  expect(instant(local(utc), "Asia/Kolkata")).toBe(utc);
});
test("EST stays five hours behind UTC in summer and winter", () => {
  for (const month of ["01", "07"]) {
    const utc = `2026-${month}-02T03:15:00.000Z`;
    const est = local(utc, "Etc/GMT+5");
    expect(est).toBe(`2026-${month}-01T22:15`);
    expect(instant(est, "Etc/GMT+5")).toBe(utc);
  }
});

test("timezone buttons select the value saved by the settings form", () => {
  const view = render(
    <form>
      <TimezoneButtons zone="Asia/Kolkata" />
    </form>,
  );
  const ist = screen.getByRole("button", { name: "IST" });
  const est = screen.getByRole("button", { name: "EST" });
  expect(ist.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(est);
  expect(est.getAttribute("aria-pressed")).toBe("true");
  expect(ist.getAttribute("aria-pressed")).toBe("false");
  expect(
    new FormData(view.container.querySelector("form")!).get("timezone"),
  ).toBe("Etc/GMT+5");
});
