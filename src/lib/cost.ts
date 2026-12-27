/** Deterministic agent: no third-party LLM tokens, so rupee cost stays at 0. */
export const INR_PER_AGENT_TURN = 0;
export const FINANCE_BAR_INR = 10;

export function conversationCostInr(agentTurns: number): number {
  return Math.round(agentTurns * INR_PER_AGENT_TURN * 100) / 100;
}

export function costPerRescueInr(totalCostInr: number, rescued: number): number | null {
  if (rescued <= 0) return null;
  return Math.round((totalCostInr / rescued) * 100) / 100;
}
