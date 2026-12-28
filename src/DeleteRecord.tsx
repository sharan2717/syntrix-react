import { Trash2 } from "lucide-react";
import { useState } from "react";
import { request } from "./api";
import { Button } from "./components/ui/button";

export function DeleteRecord({
  iconOnly = false,
  path,
  label,
  message,
  onDeleted,
}: {
  iconOnly?: boolean;
  path: string;
  label: string;
  message: string;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function remove() {
    if (!window.confirm(message)) return;
    setBusy(true);
    setError("");
    try {
      await request(path, "DELETE");
      onDeleted();
    } catch (e) {
      setError("Could not delete. " + String(e));
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
        aria-busy={busy}
        className={
          iconOnly
            ? "setup-delete"
            : "red mt-3 border-red-400/40 hover:bg-red-500/10"
        }
        disabled={busy}
        onClick={remove}
      >
        <Trash2 size={iconOnly ? 17 : 15} aria-hidden="true" />
        {!iconOnly && (busy ? "Deleting..." : label)}
      </Button>
      {error && (
        <p role="alert" className="red">
          {error}
        </p>
      )}
    </>
  );
}
