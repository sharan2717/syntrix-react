import { expect, test } from "vitest";
import { setupStatus } from "./setupStatus";
const row = {
  state: "MONITORING",
  reason: "",
  confirmed_at: "",
  effective_tp: "",
  expires_at: "",
};
test("optional fields do not stop monitoring", () => {
  for (const fields of [
    {},
    { effective_tp: "1.5" },
    { expires_at: "2026-12-30T08:00Z" },
  ]) {
    expect(setupStatus({ ...row, ...fields })).toMatchObject({
      tone: "pending",
      tracking: true,
    });
  }
  expect(
    setupStatus({
      ...row,
      effective_tp: "1.5",
      expires_at: "2026-12-30T08:00Z",
    }),
  ).toMatchObject({ tone: "normal", tracking: true });
  expect(setupStatus({ ...row, state: "CONFIRMED" })).toMatchObject({
    label: "Confirmation given",
    tracking: true,
  });
  expect(setupStatus({ ...row, state: "SL_BREACH_DETECTED" })).toMatchObject({
    tracking: true,
    tone: "pending",
  });
});
test.each([
  [
    "INVALIDATED",
    "TP_BEFORE_CONFIRMATION",
    "failed",
    "TP hit before confirmation",
  ],
  [
    "INVALIDATED",
    "TP_AFTER_CONFIRMATION",
    "success",
    "Confirmation given, then TP hit",
  ],
  [
    "INVALIDATED",
    "SL_AFTER_CONFIRMATION",
    "failed",
    "Confirmation given, then SL hit",
  ],
  ["EXPIRED", "EXPIRED", "failed", "Expiration window breached"],
  ["CANCELLED", "USER_CANCELLED", "normal", "Cancelled"],
  [
    "REQUIRES_REVIEW",
    "AMBIGUOUS_TOUCH_ORDER",
    "normal",
    "Needs review / SL and TP order unknown",
  ],
])(
  "presents %s %s without a monitoring badge",
  (state, reason, tone, label) => {
    expect(setupStatus({ ...row, state, reason })).toMatchObject({
      label,
      tone,
      tracking: false,
      incomplete: false,
    });
  },
);
