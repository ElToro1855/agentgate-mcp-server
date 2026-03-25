#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { AgentGateClient } from "./client.js";
import { handleEvaluate } from "./tools/evaluate.js";
import { handleConfirm } from "./tools/confirm.js";
import { handleVoid } from "./tools/void.js";
import { handleBudget } from "./tools/budget.js";
import { handleEscalation } from "./tools/escalation.js";

const baseUrl = process.env.AGENTGATE_API_URL;
const apiKey = process.env.AGENTGATE_API_KEY;

if (!baseUrl || !apiKey) {
  console.error(
    "Missing required environment variables: AGENTGATE_API_URL and AGENTGATE_API_KEY"
  );
  console.error("Set them in your MCP configuration or shell environment.");
  process.exit(1);
}

const client = new AgentGateClient(baseUrl, apiKey);

const server = new McpServer({
  name: "agentgate",
  version: "0.1.0",
});

// Tool: check_payment_authorization
server.tool(
  "check_payment_authorization",
  "Check whether an AI agent is authorized to make a payment. Call this BEFORE executing any payment.",
  {
    agent_id: z.string().describe("The agent's external ID"),
    amount: z.number().describe("Amount in standard currency units (e.g., 45.00 for forty-five dollars)"),
    currency: z.string().describe("ISO 4217 currency code (e.g., USD, BRL)"),
    rail: z.string().describe("Payment rail (stripe, pix, x402)"),
    counterparty_id: z.string().describe("Merchant or recipient ID"),
    counterparty_name: z.string().describe("Merchant or recipient name"),
    counterparty_mcc: z.string().optional().describe("Merchant Category Code"),
    category: z.string().optional().describe("Transaction category"),
    description: z.string().optional().describe("Brief description of the purchase"),
    idempotency_key: z.string().optional().describe("Unique key to prevent duplicate evaluations"),
  },
  async (args) => ({
    content: [{ type: "text", text: await handleEvaluate(client, args) }],
  })
);

// Tool: confirm_payment
server.tool(
  "confirm_payment",
  "Report that a payment was executed. Call this AFTER the payment succeeds at the rail.",
  {
    tx_id: z.string().describe("The transaction ID from check_payment_authorization"),
    token: z.string().optional().describe("Authorization token from check_payment_authorization"),
    rail: z.string().describe("Payment rail used (stripe, pix, x402)"),
    amount: z.number().describe("Amount in standard currency units (e.g., 45.00 for forty-five dollars)"),
    currency: z.string().describe("ISO 4217 currency code"),
    counterparty_id: z.string().describe("Merchant or recipient ID"),
    rail_reference: z.string().describe("Rail's transaction reference (Stripe charge ID, PIX e2e ID, tx hash)"),
    executed_at: z.string().describe("ISO 8601 timestamp when payment was executed"),
  },
  async (args) => ({
    content: [{ type: "text", text: await handleConfirm(client, args) }],
  })
);

// Tool: void_payment
server.tool(
  "void_payment",
  "Report that a payment attempt failed. Releases the budget reservation.",
  {
    tx_id: z.string().describe("The transaction ID to void"),
    reason: z.string().describe("Why the payment failed (e.g., card_declined, insufficient_funds)"),
    rail: z.string().optional().describe("Which rail was attempted"),
    rail_error: z.string().optional().describe("Error from the payment rail"),
  },
  async (args) => ({
    content: [{ type: "text", text: await handleVoid(client, args) }],
  })
);

// Tool: check_budget_remaining
server.tool(
  "check_budget_remaining",
  "Check how much budget an agent has remaining. Call BEFORE check_payment_authorization to avoid unnecessary denials.",
  {
    agent_id: z.string().describe("The agent's external ID"),
  },
  async (args) => ({
    content: [{ type: "text", text: await handleBudget(client, args) }],
  })
);

// Tool: check_escalation_status
server.tool(
  "check_escalation_status",
  "Check the status of a pending escalation (human approval request).",
  {
    escalation_id: z.string().describe("The escalation ID from check_payment_authorization"),
  },
  async (args) => ({
    content: [{ type: "text", text: await handleEscalation(client, args) }],
  })
);

// Start server
const transport = new StdioServerTransport();
await server.connect(transport);
