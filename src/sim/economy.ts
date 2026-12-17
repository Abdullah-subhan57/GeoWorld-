import type { CampaignState, LedgerTransaction, MonthlySettlement, TransactionCategory } from './types';

const ALL_CATEGORIES: TransactionCategory[] = [
  'tax_income',
  'business_income',
  'industrial_income',
  'trade_income',
  'tourism_income',
  'investment_income',
  'construction_expense',
  'government_salaries',
  'maintenance',
  'public_services',
  'imports',
  'infrastructure_cost',
  'diplomacy_cost',
  'policy_cost',
  'military_expense',
  'research_expense',
];

export function emptyCategoryMap(): Record<TransactionCategory, number> {
  const record = {} as Record<TransactionCategory, number>;
  for (const cat of ALL_CATEGORIES) {
    record[cat] = 0;
  }
  return record;
}

/**
 * Authoritative Economic Accounting Rule:
 * Every transaction affects treasury EXACTLY ONCE and records a matching entry in the ledger.
 */
export function postTransaction(
  state: CampaignState,
  category: TransactionCategory,
  description: string,
  amount: number
): LedgerTransaction {
  const roundedAmount = Math.round(amount);
  state.treasury = Math.round(state.treasury + roundedAmount);

  const tx: LedgerTransaction = {
    id: `tx_${state.nextEntityId++}`,
    day: state.day,
    month: state.month,
    year: state.year,
    category,
    description,
    amount: roundedAmount,
  };

  state.ledger.push(tx);
  if (state.ledger.length > 400) {
    state.ledger = state.ledger.slice(state.ledger.length - 400);
  }
  return tx;
}

/**
 * Authoritative Monthly Settlement Rule:
 * Aggregates already-posted transactions for the closing month and NEVER deducts or adds them again.
 */
export function settleMonth(state: CampaignState, closingMonth: number, closingYear: number): MonthlySettlement {
  const byCategory = emptyCategoryMap();
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const tx of state.ledger) {
    if (tx.month === closingMonth && tx.year === closingYear) {
      byCategory[tx.category] = (byCategory[tx.category] ?? 0) + tx.amount;
      if (tx.amount >= 0) {
        totalIncome += tx.amount;
      } else {
        totalExpenses += Math.abs(tx.amount);
      }
    }
  }

  const openingBalance = state.monthOpeningBalance;
  const closingBalance = state.treasury;
  const netChange = totalIncome - totalExpenses;

  const summary: MonthlySettlement = {
    month: closingMonth,
    year: closingYear,
    openingBalance,
    totalIncome,
    totalExpenses,
    netChange,
    closingBalance,
    byCategory,
  };

  state.monthlySummaries.push(summary);
  if (state.monthlySummaries.length > 36) {
    state.monthlySummaries = state.monthlySummaries.slice(state.monthlySummaries.length - 36);
  }

  state.monthOpeningBalance = state.treasury;
  return summary;
}
