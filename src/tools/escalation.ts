import type { AgentGateClient } from "../client.js";
import { formatEscalationResponse } from "../formatters.js";
import { formatError } from "../errors.js";

export const escalationToolDef = {
  name: "check_escalation_status",
  description:
    "Check the status of a pending escalation (human approval request). Use this to poll after check_payment_authorization returns ESCALATED.",
  inputSchema: {
    type: "object" as const,
    properties: {
      escalation_id: {
        type: "string",
        description:
          "The escalation ID from check_payment_authorization",
      },
    },
    required: ["escalation_id"],
  },
};

export async function handleEscalation(
  client: AgentGateClient,
  args: Record<string, unknown>
): Promise<string> {
  try {
    const res = await client.getEscalation(
      args.escalation_id as string
    );
    return formatEscalationResponse(res);
  } catch (error) {
    return formatError(error);
  }
}
