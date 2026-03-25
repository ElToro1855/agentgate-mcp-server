import type { AgentGateClient } from "../client.js";
import { formatEvaluateResponse } from "../formatters.js";
import { formatError } from "../errors.js";

export const evaluateToolDef = {
  name: "check_payment_authorization",
  description:
    "Check whether an AI agent is authorized to make a payment. Call this BEFORE executing any payment. Returns AUTHORIZED, DENIED, or ESCALATED with clear next-step instructions.",
  inputSchema: {
    type: "object" as const,
    properties: {
      agent_id: { type: "string", description: "The agent's external ID" },
      amount: {
        type: "number",
        description:
          "Amount in standard currency units (e.g., 45.00 for forty-five dollars, 4500.00 for four thousand five hundred dollars)",
      },
      currency: {
        type: "string",
        description: "ISO 4217 currency code (e.g., USD, BRL)",
      },
      rail: {
        type: "string",
        description: "Payment rail (stripe, pix, x402)",
      },
      counterparty_id: {
        type: "string",
        description: "Merchant or recipient ID",
      },
      counterparty_name: {
        type: "string",
        description: "Merchant or recipient name",
      },
      counterparty_mcc: {
        type: "string",
        description: "Optional: Merchant Category Code",
      },
      category: {
        type: "string",
        description: "Transaction category (e.g., cloud_infrastructure)",
      },
      description: {
        type: "string",
        description: "Brief description of the purchase",
      },
      idempotency_key: {
        type: "string",
        description: "Optional: unique key to prevent duplicate evaluations",
      },
    },
    required: ["agent_id", "amount", "currency", "rail", "counterparty_id", "counterparty_name"],
  },
};

export async function handleEvaluate(
  client: AgentGateClient,
  args: Record<string, unknown>
): Promise<string> {
  try {
    // Convert standard currency units to API format (API uses float, same as input)
    const res = await client.evaluate({
      agent_id: args.agent_id as string,
      amount: args.amount as number,
      currency: args.currency as string,
      rail: args.rail as string,
      counterparty: {
        id: args.counterparty_id as string,
        name: args.counterparty_name as string,
        ...(args.counterparty_mcc
          ? { mcc: args.counterparty_mcc as string }
          : {}),
      },
      context: {
        category: args.category as string | undefined,
        description: args.description as string | undefined,
      },
      idempotency_key: args.idempotency_key as string | undefined,
    });

    return formatEvaluateResponse(res);
  } catch (error) {
    return formatError(error);
  }
}
