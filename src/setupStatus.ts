import type { Setup } from "./api";

const labels: Record<string, string> = {
  CONFIRMED: "Confirmation given",
  EXPIRED: "Expiration window breached",
  TP_AFTER_CONFIRMATION: "Confirmation given, then TP hit",
  TP_BEFORE_CONFIRMATION: "TP hit before confirmation",
  SL_AFTER_CONFIRMATION: "Confirmation given, then SL hit",
  BREACH_OBSERVED: "SL touched, reset pending",
  LEVELS_RESET: "Levels reset",
  USER_CANCELLED: "Cancelled",
  MANUALLY_ENTERED: "Manual entry recorded",
  EXPIRY_DURING_OUTAGE: "Expiry during outage",
  AMBIGUOUS_TOUCH_ORDER: "SL and TP order unknown",
};
export function eventLabel(reason: string) {
  return labels[reason] ?? reason?.replaceAll("_", " ").toLowerCase();
}
type Summary = Pick<
  Setup,
  "state" | "reason" | "confirmed_at" | "effective_tp" | "expires_at"
>;
export function setupStatus(x: Summary) {
  const tracking = ["MONITORING", "SL_BREACH_DETECTED", "CONFIRMED"].includes(
    x.state,
  );
  const incomplete = tracking && (!x.effective_tp || !x.expires_at);
  let tone = incomplete ? "pending" : "normal";
  let label = "Waiting for confirmation";
  switch (x.state) {
    case "CONFIRMED":
      label = labels.CONFIRMED;
      break;
    case "SL_BREACH_DETECTED":
      label = labels.BREACH_OBSERVED;
      break;
    case "MONITORING":
      if (x.reason === "LEVELS_RESET")
        label = "Levels reset, waiting for confirmation";
      break;
    case "EXPIRED":
      label =
        (x.confirmed_at ? "Confirmation given, then " : "") + labels.EXPIRED;
      tone = "failed";
      break;
    case "INVALIDATED":
      label = eventLabel(x.reason) || "Setup invalidated";
      tone = x.reason === "TP_AFTER_CONFIRMATION" ? "success" : "failed";
      break;
    case "REQUIRES_REVIEW":
      label = "Needs review / " + eventLabel(x.reason);
      break;
    case "MANUALLY_ENTERED":
      label = labels.MANUALLY_ENTERED;
      break;
    case "CANCELLED":
      label = "Cancelled";
      break;
    case "CREATED":
      label = "Draft";
      break;
    default:
      label = eventLabel(x.state);
  }
  return { label, tone, tracking, incomplete };
}
