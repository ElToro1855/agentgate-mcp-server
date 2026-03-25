import { AgentGateError } from "./client.js";

const STATE_EXPLANATIONS: Record<string, string> = {
  reconciled: "This transaction has already been fully processed.",
  voided: "This transaction was voided (payment failed).",
  expired: "This authorization expired before the payment was confirmed.",
  claimed: "This transaction has already been confirmed.",
};

export function formatError(error: unknown): string {
  if (!(error instanceof AgentGateError)) {
    const msg = error instanceof Error ? error.message : String(error);
    return `ERROR: Unexpected error — ${msg}. Retry or contact the system administrator.`;
  }

  const { code, message, status } = error;

  if (status === 400) {
    return `ERROR: Invalid input — ${message}. Check the parameters and try again.`;
  }

  if (status === 401) {
    return "ERROR: Authentication failed. The AGENTGATE_API_KEY is invalid or expired. Ask the system administrator to check the API key configuration.";
  }

  if (status === 403) {
    return `ERROR: Permission denied — ${message}. The API key does not have the required scope.`;
  }

  if (code === "TRANSACTION_NOT_FOUND") {
    return `ERROR: No transaction found with this ID. Verify the tx_id from check_payment_authorization. It may have expired.`;
  }

  if (code === "AGENT_NOT_FOUND") {
    return `ERROR: This agent is not registered in AgentGate. The administrator needs to register it before it can make payments.`;
  }

  if (code === "ESCALATION_NOT_FOUND") {
    return `ERROR: No escalation found with this ID. Verify the escalation_id from check_payment_authorization.`;
  }

  if (code === "DUPLICATE_CLAIM_MISMATCH") {
    return "ERROR: This transaction was already confirmed with different details. This mismatch has been flagged — the agent may be compromised. Do not retry.";
  }

  if (code === "INVALID_STATE_TRANSITION") {
    const explanation = STATE_EXPLANATIONS[message] || message;
    return `ERROR: This transaction cannot be modified. ${explanation}`;
  }

  if (code === "TOKEN_EXPIRED") {
    return "ERROR: The authorization token has expired. Call check_payment_authorization again for a new token.";
  }

  if (status === 429) {
    return "ERROR: Rate limit exceeded. Wait a few seconds before making another request.";
  }

  if (status >= 500) {
    return "ERROR: AgentGate is temporarily unavailable. Retry in a few seconds. If this persists, the payment should not proceed.";
  }

  return `ERROR: ${code} — ${message}`;
}
