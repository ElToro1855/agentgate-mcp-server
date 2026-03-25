export class AgentGateError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "AgentGateError";
  }
}

export interface EvaluateInput {
  agent_id: string;
  amount: number;
  currency: string;
  rail: string;
  counterparty: { id: string; name: string; mcc?: string };
  context?: { category?: string; description?: string };
  idempotency_key?: string;
}

export interface EvaluateResponse {
  decision: "allow" | "deny" | "escalate";
  evaluation_id: string;
  matched_policy?: { id: string; name: string };
  reason: string | null;
  agent_context: { spend_today: number; remaining_daily_budget?: number };
  evaluation_time_ms: number;
  authorization?: { token: string; tx_id: string; expires_at: string };
  escalation_id?: string;
  resolve_url?: string;
  expires_at?: string;
}

export interface ConfirmInput {
  tx_id: string;
  token?: string;
  rail: string;
  amount: number;
  currency: string;
  counterparty_id: string;
  rail_reference: string;
  executed_at: string;
}

export interface ConfirmResponse {
  tx_id: string;
  state: string;
  authorization_violations: string[];
  reconciliation: {
    delta_amount: number;
    currency_match: boolean;
    counterparty_match: boolean;
    timing_seconds: number;
    anomaly_flags: string[];
    anomaly_severity: string | null;
  } | null;
  idempotent?: boolean;
}

export interface VoidInput {
  reason: string;
  rail?: string;
  rail_error?: string;
}

export interface VoidResponse {
  tx_id: string;
  state: string;
  budget_released: number;
  anomaly_flags: string[];
  anomaly_severity: string | null;
}

export interface BudgetResponse {
  agent_id: string;
  currency: string;
  spend_today: number;
  spend_this_month: number;
  transaction_count_today: number;
  last_transaction_at: string | null;
  limits: { daily: number | null; monthly: number | null };
}

export interface EscalationResponse {
  id: string;
  status: "pending" | "approved" | "denied" | "expired";
  resolved_by: string | null;
  resolved_at: string | null;
  expires_at: string;
  created_at: string;
  transaction: Record<string, unknown> | null;
}

export class AgentGateClient {
  private baseUrl: string;
  private apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.apiKey = apiKey;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const data = await res.json();

    if (!res.ok) {
      const error = data.error || data;
      throw new AgentGateError(
        error.code || `HTTP_${res.status}`,
        error.message || res.statusText,
        res.status,
        error
      );
    }

    return data as T;
  }

  async evaluate(input: EvaluateInput): Promise<EvaluateResponse> {
    return this.request<EvaluateResponse>("POST", "/api/v1/evaluate", input);
  }

  async confirm(input: ConfirmInput): Promise<ConfirmResponse> {
    return this.request<ConfirmResponse>("POST", "/api/v1/confirm", input);
  }

  async void(txId: string, input: VoidInput): Promise<VoidResponse> {
    return this.request<VoidResponse>(
      "POST",
      `/api/v1/confirm/${txId}/void`,
      input
    );
  }

  async getBudget(agentId: string): Promise<BudgetResponse> {
    return this.request<BudgetResponse>(
      "GET",
      `/api/v1/agents/${agentId}/budget`
    );
  }

  async getEscalation(escalationId: string): Promise<EscalationResponse> {
    return this.request<EscalationResponse>(
      "GET",
      `/api/v1/escalations/${escalationId}`
    );
  }
}
