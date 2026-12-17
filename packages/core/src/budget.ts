// Token budgeting for agent-facing text responses (spec section 7).

/** Cheap estimate, about four characters per token. Good enough for budgeting. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Joins lines, dropping trailing ones once the budget is spent.
 * The first line is always kept so a response is never empty.
 * The omission notice is not counted against the budget.
 */
export function fitToBudget(lines: readonly string[], budgetTokens?: number): string {
  if (budgetTokens === undefined) return lines.join('\n');

  const kept: string[] = [];
  let used = 0;
  for (const line of lines) {
    const cost = estimateTokens(line + '\n');
    if (kept.length > 0 && used + cost > budgetTokens) break;
    kept.push(line);
    used += cost;
  }

  const omitted = lines.length - kept.length;
  if (omitted > 0) kept.push(`... ${String(omitted)} more lines omitted (raise budget_tokens)`);
  return kept.join('\n');
}
