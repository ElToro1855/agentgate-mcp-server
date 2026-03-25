import type { AgentGateClient } from "../client.js";
import { formatBudgetResponse } from "../formatters.js";
import { formatError } from "../errors.js";

export const budgetToolDef = {
  name: "check_budget_remaining",
  description:
    "Check how much budget an agent has remaining. Call this BEFORE check_payment_authorization to avoid unnecessary denials and make smarter purchasing decisions.",
  inputSchema: {
    type: "object" as const,
    properties: {
      agent_id: {
        type: "string",
        description: "The agent's external ID",
      },
    },
    required: ["agent_id"],
  },
};

export async function handleBudget(
  client: AgentGateClient,
  args: Record<string, unknown>
): Promise<string> {
  try {
    const res = await client.getBudget(args.agent_id as string);
    return formatBudgetResponse(res);
  } catch (error) {
    return formatError(error);
  }
}
