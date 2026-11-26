import React from 'react';

export function LoadingSpinner() {
  return (
    <div className="loading-center">
      <div className="spinner" />
    </div>
  );
}

export function ErrorMessage({ message }: { message: string }) {
  return (
    <div className="error-banner">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>

      {message}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
}) {
  return (
    <div className="empty-state">
      {icon && (
        <div style={{ fontSize: "3rem" }}>
          {icon}
        </div>
      )}

      <h3>{title}</h3>

      {description && <p>{description}</p>}
    </div>
  );
}

const STATUS_MAP: Record<string, string> = {
  OPEN: "badge-open",
  PARTIALLY_MATCHED: "badge-partial",
  MATCHED: "badge-matched",
  COMPLETED: "badge-completed",
  CANCELLED: "badge-cancelled",
  FAILED: "badge-failed",
  INITIATED: "badge-partial",
  PROCESSING: "badge-matched",
  VALID: "badge-valid",
  INVALID: "badge-failed",
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_MAP[status] || "badge-open";

  return (
    <span className={`badge ${cls}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}