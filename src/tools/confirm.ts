import type { AgentGateClient } from "../client.js";
import { formatConfirmResponse } from "../formatters.js";
import { formatError } from "../errors.js";

export const confirmToolDef = {
  name: "confirm_payment",
  description:
    "Report that a payment was executed. Call this AFTER the payment succeeds at the rail. Pass the tx_id and authorization token from check_payment_authorization.",
  inputSchema: {
    type: "object" as const,
    properties: {
      tx_id: {
        type: "string",
        description: "The transaction ID from check_payment_authorization",
      },
      token: {
        type: "string",
        description:
          "Optional: the authorization token from check_payment_authorization. Enables faster verification.",
      },
      rail: {
        type: "string",
        description: "Payment rail used (stripe, pix, x402)",
      },
      amount: {
        type: "number",
        description:
          "Amount in standard currency units (e.g., 45.00 for forty-five dollars)",
      },
      currency: {
        type: "string",
        description: "ISO 4217 currency code",
      },
      counterparty_id: {
        type: "string",
        description: "Merchant or recipient ID",
      },
      rail_reference: {
        type: "string",
        description:
          "Rail's transaction reference (Stripe charge ID, PIX e2e ID, tx hash)",
      },
      executed_at: {
        type: "string",
        description: "ISO 8601 timestamp when payment was executed",
      },
    },
    required: [
      "tx_id",
      "rail",
      "amount",
      "currency",
      "counterparty_id",
      "rail_reference",
      "executed_at",
    ],
  },
};

export async function handleConfirm(
  client: AgentGateClient,
  args: Record<string, unknown>
): Promise<string> {
  try {
    // Convert standard currency units to minor units for the API
    const amountMinorUnits = Math.round((args.amount as number) * 100);

    const res = await client.confirm({
      tx_id: args.tx_id as string,
      token: args.token as string | undefined,
      rail: args.rail as string,
      amount: amountMinorUnits,
      currency: args.currency as string,
      counterparty_id: args.counterparty_id as string,
      rail_reference: args.rail_reference as string,
      executed_at: args.executed_at as string,
    });

    return formatConfirmResponse(res);
  } catch (error) {
    return formatError(error);
  }
}
