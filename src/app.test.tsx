// @vitest-environment jsdom
import { test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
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
