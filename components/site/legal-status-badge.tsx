import {
  FlaskConical,
  Microscope,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * D7 canonical legal-status categories.
 * Regulators are named only inside cited sources, never in status badge labels.
 */
export type LegalStatus =
  | "approved"
  | "compoundable"
  | "research-only"
  | "restricted";

interface StatusConfig {
  label: string;
  className: string;
  Icon: typeof ShieldCheck;
}

export const LEGAL_STATUS_CONFIG: Readonly<Record<LegalStatus, StatusConfig>> = {
  approved: {
    label: "Approved",
    className:
      "bg-status-approved-bg border-status-approved-border text-status-approved-fg",
    Icon: ShieldCheck,
  },
  compoundable: {
    label: "Compoundable",
    className:
      "bg-status-compoundable-bg border-status-compoundable-border text-status-compoundable-fg",
    Icon: FlaskConical,
  },
  "research-only": {
    label: "Research only",
    className:
      "bg-status-research-bg border-status-research-border text-status-research-fg",
    Icon: Microscope,
  },
  restricted: {
    label: "Restricted",
    className:
      "bg-status-restricted-bg border-status-restricted-border text-status-restricted-fg",
    Icon: ShieldAlert,
  },
};

export interface LegalStatusBadgeProps {
  status: LegalStatus;
  size?: "sm" | "md";
  className?: string;
}

export function LegalStatusBadge({
  status,
  size = "md",
  className,
}: LegalStatusBadgeProps) {
  const { label, className: toneClass, Icon } = LEGAL_STATUS_CONFIG[status];

  return (
    <span
      className={cn(
        "status-badge",
        size === "sm" && "status-badge-sm",
        toneClass,
        className,
      )}
    >
      <Icon
        className={cn(size === "sm" ? "h-3.5 w-3.5" : "h-3.5 w-3.5", "shrink-0")}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}
