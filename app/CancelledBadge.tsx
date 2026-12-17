import { CircleX } from "lucide-react";

export default function CancelledBadge({ kind }: { kind: string }) {
  return (
    <span className="cancelBadge">
      <CircleX aria-hidden="true" />
      {kind === "Prova" ? "Cancelada" : "Cancelado"}
    </span>
  );
}
