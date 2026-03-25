import type {
  EvaluateResponse,
  ConfirmResponse,
  VoidResponse,
  BudgetResponse,
  EscalationResponse,
} from "./client.js";

function formatAmount(minorUnits: number, currency: string): string {
  const major = minorUnits / 100;
  return `$${major.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

export function formatEvaluateResponse(res: EvaluateResponse): string {
  if (res.decision === "allow" && res.authorization) {
    const lines = [
      "AUTHORIZED: You may proceed with this payment.",
      `- Transaction ID: ${res.authorization.tx_id} (IMPORTANT: pass this as metadata.agentgate_tx_id on the payment)`,
      `- Authorization Token: ${res.authorization.token}`,
      `- Token expires: ${res.authorization.expires_at} (complete payment before this time)`,
      `- Budget spent today: ${formatAmount(res.agent_context.spend_today, "USD")}`,
    ];
    if (res.agent_context.remaining_daily_budget !== undefined) {
      lines.push(
        `- Remaining daily budget: ${formatAmount(res.agent_context.remaining_daily_budget, "USD")}`
      );
    }
    lines.push(
      "- After payment, call confirm_payment with the tx_id, the authorization token, and the rail's reference ID."
    );
    return lines.join("\n");
  }

  if (res.decision === "deny") {
    const lines = [
      "DENIED: This payment is not authorized.",
    ];
    if (res.matched_policy) {
      lines.push(`- Policy: ${res.matched_policy.name}`);
    }
    if (res.reason) {
      lines.push(`- Reason: ${res.reason}`);
    }
    lines.push(
      "- Action: Do not proceed with this payment. Inform the user of the denial reason."
    );
    return lines.join("\n");
  }

  if (res.decision === "escalate") {
    const lines = [
      "ESCALATED: This payment requires human approval.",
      `- Escalation ID: ${res.escalation_id}`,
    ];
    if (res.matched_policy) {
      lines.push(`- Policy: ${res.matched_policy.name}`);
    }
    if (res.reason) {
      lines.push(`- Reason: ${res.reason}`);
    }
    if (res.resolve_url) {
      lines.push(`- Approval URL: ${res.resolve_url}`);
    }
    if (res.expires_at) {
      lines.push(`- Expires: ${res.expires_at}`);
    }
    lines.push(
      "- Action: Inform the user that this payment needs approval. Do NOT proceed until resolved. Use check_escalation_status to poll."
    );
    return lines.join("\n");
  }

  return `UNKNOWN DECISION: ${res.decision}`;
}

export function formatConfirmResponse(res: ConfirmResponse): string {
  const lines: string[] = [];

  if (res.authorization_violations.length > 0) {
    lines.push(
      "WARNING: Payment recorded, but authorization violations detected."
    );
    lines.push(`- Violations: ${res.authorization_violations.join(", ")}`);
    lines.push("- This has been flagged for review.");
  } else if (res.state === "reconciled" && res.reconciliation) {
    lines.push("RECONCILED: Payment fully verified.");
    lines.push(`- Amount match: ${res.reconciliation.delta_amount === 0 ? "yes" : "NO (delta: " + res.reconciliation.delta_amount + ")"}`);
    lines.push(`- Counterparty match: ${res.reconciliation.counterparty_match ? "yes" : "NO"}`);
    if (res.reconciliation.anomaly_flags.length > 0) {
      lines.push(`- Anomalies: ${res.reconciliation.anomaly_flags.join(", ")}`);
      lines.push(`- Severity: ${res.reconciliation.anomaly_severity}`);
    } else {
      lines.push("- No anomalies detected.");
    }
  } else {
    lines.push("CONFIRMED: Payment recorded successfully.");
    lines.push(`- State: ${res.state} (awaiting rail confirmation)`);
    lines.push("- Authorization violations: none");
    lines.push(
      "- The payment rail will independently confirm this transaction."
    );
  }

  if (res.idempotent) {
    lines.push("- Note: This is a duplicate confirmation (idempotent).");
  }

  return lines.join("\n");
}

export function formatVoidResponse(res: VoidResponse): string {
  const lines = ["VOIDED: Payment authorization released."];
  lines.push(`- Budget released: ${formatAmount(res.budget_released, "USD")}`);

  if (res.anomaly_flags.length > 0) {
    lines.push(
      `- Warning: Anomalies detected: ${res.anomaly_flags.join(", ")}`
    );
    if (res.anomaly_flags.includes("claim_then_void")) {
      lines.push(
        "- You previously reported this payment as successful. This mismatch has been logged."
      );
    }
  } else {
    lines.push(
      "- This amount is now available for other transactions."
    );
    lines.push(
      "- You may retry the payment by calling check_payment_authorization again."
    );
  }

  return lines.join("\n");
}

export function formatBudgetResponse(res: BudgetResponse): string {
  const lines = [`BUDGET STATUS for ${res.agent_id}:`];

  if (res.limits.daily) {
    const pct = Math.round((res.spend_today / res.limits.daily) * 100);
    lines.push(
      `- Spent today: ${formatAmount(res.spend_today, res.currency)} / ${formatAmount(res.limits.daily, res.currency)} daily limit (${pct}%)`
    );
    const remaining = Math.max(0, res.limits.daily - res.spend_today);
    lines.push(`- Remaining today: ${formatAmount(remaining, res.currency)}`);
  } else {
    lines.push(
      `- Spent today: ${formatAmount(res.spend_today, res.currency)} (no daily limit configured)`
    );
  }

  if (res.limits.monthly) {
    const pct = Math.round((res.spend_this_month / res.limits.monthly) * 100);
    lines.push(
      `- Spent this month: ${formatAmount(res.spend_this_month, res.currency)} / ${formatAmount(res.limits.monthly, res.currency)} monthly limit (${pct}%)`
    );
  } else {
    lines.push(
      `- Spent this month: ${formatAmount(res.spend_this_month, res.currency)}`
    );
  }

  lines.push(`- Transactions today: ${res.transaction_count_today}`);
  if (res.last_transaction_at) {
    lines.push(`- Last transaction: ${res.last_transaction_at}`);
  }

  if (res.limits.daily) {
    const remaining = Math.max(0, res.limits.daily - res.spend_today);
    lines.push(
      `- Recommendation: You have ${formatAmount(remaining, res.currency)} remaining today. Purchases above this amount will be denied.`
    );
  }

  return lines.join("\n");
}

export function formatEscalationResponse(res: EscalationResponse): string {
  if (res.status === "pending") {
    const expiresAt = new Date(res.expires_at);
    const now = new Date();
    const minutesRemaining = Math.max(
      0,
      Math.round((expiresAt.getTime() - now.getTime()) / 60000)
    );
    return [
      "ESCALATION PENDING:",
      `- Status: pending`,
      `- Expires: ${res.expires_at} (${minutesRemaining} minutes remaining)`,
      "- Action: Wait and check again later. Do not proceed with the payment.",
    ].join("\n");
  }

  if (res.status === "approved") {
    return [
      "ESCALATION APPROVED:",
      `- Approved by: ${res.resolved_by} at ${res.resolved_at}`,
      "- Action: You may now proceed. Call check_payment_authorization again to get a fresh authorization token. The escalation approval will be recognized.",
    ].join("\n");
  }

  if (res.status === "denied") {
    return [
      "ESCALATION DENIED:",
      `- Denied by: ${res.resolved_by} at ${res.resolved_at}`,
      "- Action: Do not proceed with this payment. Inform the user that the request was denied.",
    ].join("\n");
  }

  if (res.status === "expired") {
    return [
      "ESCALATION EXPIRED:",
      "- The approval window has closed.",
      "- Action: The payment was automatically denied. If still needed, inform the user to contact their administrator.",
    ].join("\n");
  }

  return `ESCALATION STATUS: ${res.status}`;
}
