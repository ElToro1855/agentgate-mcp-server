import type { AgentGateClient } from "../client.js";
import { formatVoidResponse } from "../formatters.js";
import { formatError } from "../errors.js";

export const voidToolDef = {
  name: "void_payment",
  description:
    "Report that a payment attempt failed. Releases the budget reservation so the agent can try again.",
  inputSchema: {
    type: "object" as const,
    properties: {
      tx_id: {
        type: "string",
        description: "The transaction ID to void",
      },
      reason: {
        type: "string",
        description:
          "Why the payment failed (e.g., card_declined, insufficient_funds)",
      },
      rail: {
        type: "string",
        description: "Optional: which rail was attempted",
      },
      rail_error: {
        type: "string",
        description: "Optional: error from the payment rail",
      },
    },
    required: ["tx_id", "reason"],
  },
};

export async function handleVoid(
  client: AgentGateClient,
  args: Record<string, unknown>
): Promise<string> {
  try {
    const res = await client.void(args.tx_id as string, {
      reason: args.reason as string,
      rail: args.rail as string | undefined,
      rail_error: args.rail_error as string | undefined,
    });

    return formatVoidResponse(res);
  } catch (error) {
    return formatError(error);
  }
}
