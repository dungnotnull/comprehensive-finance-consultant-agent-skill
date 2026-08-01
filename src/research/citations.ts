/**
 * Machine-readable research citation registry.
 *
 * Mirrors `RESEARCH-PAPER-KNOWLEDGE-BRAIN.md`. Each entry maps a stable key to a
 * citation and the advisor categories it grounds. Advisors use these keys in
 * `references` fields (as `citation:<key>`) and the orchestrator aggregates them
 * into the consultation's `citations` block so every output is evidence-backed.
 *
 * Integrity: these are well-established references recalled from training; verify
 * against primary sources before academic/regulatory reliance.
 */
import type { AdvisorCategory } from "../types/session.js";

export interface Citation {
  key: string;
  authors: string;
  year: number;
  title: string;
  venue: string;
  finding: string;
  appliesTo: AdvisorCategory[];
}

export const CITATIONS: Record<string, Citation> = {
  "modigliani-life-cycle": {
    key: "modigliani-life-cycle",
    authors: "Modigliani & Brumberg",
    year: 1954,
    title: "Utility Analysis and the Consumption Function",
    venue: "Post-Keynesian Economics",
    finding: "Individuals smooth consumption over the life cycle by saving in working years and dissaving in retirement.",
    appliesTo: ["retirement-tax", "goal-planning"],
  },
  "gourinchas-parker-life-cycle": {
    key: "gourinchas-parker-life-cycle",
    authors: "Gourinchas & Parker",
    year: 2002,
    title: "Consumption Over the Life Cycle",
    venue: "Econometrica 70(1)",
    finding: "Empirically maps life-cycle saving: borrow young, save middle-aged, dissave retired.",
    appliesTo: ["retirement-tax", "budget-cashflow"],
  },
  "carroll-buffer-stock": {
    key: "carroll-buffer-stock",
    authors: "Carroll",
    year: 1997,
    title: "Buffer-Stock Saving and the Life Cycle/Permanent Income Hypothesis",
    venue: "QJE 112(1)",
    finding: "Households hold a buffer stock of savings against income shocks before building retirement wealth.",
    appliesTo: ["goal-planning", "budget-cashflow"],
  },
  "markowitz-mpt": {
    key: "markowitz-mpt",
    authors: "Markowitz",
    year: 1952,
    title: "Portfolio Selection",
    venue: "Journal of Finance 7(1)",
    finding: "Diversification across assets reduces portfolio variance for a given expected return (mean-variance efficiency).",
    appliesTo: ["investing"],
  },
  "brunnermeier-nagel-risk-aversion": {
    key: "brunnermeier-nagel-risk-aversion",
    authors: "Brunnermeier & Nagel",
    year: 2008,
    title: "Do Wealth Fluctuations Generate Time-Varying Risk Aversion?",
    venue: "AER 98(3)",
    finding: "Risk-taking is countercyclical and depends on wealth, not just stated preferences.",
    appliesTo: ["investing", "insurance-risk"],
  },
  "bengen-4pct-rule": {
    key: "bengen-4pct-rule",
    authors: "Bengen",
    year: 1994,
    title: "Determining Withdrawal Rates Using Historical Data",
    venue: "Journal of Financial Planning",
    finding: "A ~4% initial withdrawal rate, inflation-adjusted, survived 30+ years across historical periods (the 4% rule).",
    appliesTo: ["retirement-tax"],
  },
  "trinity-study": {
    key: "trinity-study",
    authors: "Cooley, Hubbard & Walz",
    year: 1998,
    title: "Retirement Spending: Choosing a Sustainable Withdrawal Rate",
    venue: "AAII Journal",
    finding: "Stock/bond mix and withdrawal rate jointly determine historical success probabilities; ~4% balanced had high success.",
    appliesTo: ["retirement-tax"],
  },
  "pfau-withdrawal": {
    key: "pfau-withdrawal",
    authors: "Pfau",
    year: 2011,
    title: "Safe Withdrawal Rates and the 4 Percent Rule",
    venue: "Journal of Financial Planning",
    finding: "The 4% rule is less robust outside the U.S. historical window and under low yields; flexibility improves resilience.",
    appliesTo: ["retirement-tax"],
  },
  "milevsky-robinson-sustainable": {
    key: "milevsky-robinson-sustainable",
    authors: "Milevsky & Robinson",
    year: 2005,
    title: "A Sustainable Spending Rate without Simulation",
    venue: "Financial Analysts Journal 61(6)",
    finding: "Sustainable spending depends on portfolio volatility and longevity; stochastic mortality materially affects safe rates.",
    appliesTo: ["retirement-tax"],
  },
  "munnell-retirement-adequacy": {
    key: "munnell-retirement-adequacy",
    authors: "Munnell, Golub-Sass & Varani",
    year: 2005,
    title: "The 401(k) of US Workers",
    venue: "Center for Retirement Research",
    finding: "Many workers have insufficient 401(k) balances for adequate retirement income.",
    appliesTo: ["retirement-tax"],
  },
  "poterba-venti-wise-drawdown": {
    key: "poterba-venti-wise-drawdown",
    authors: "Poterba, Venti & Wise",
    year: 2011,
    title: "The Drawdown of Personal Retirement Assets",
    venue: "NBER Working Paper",
    finding: "Many retirees draw down retirement assets slowly; drawdown behavior affects adequacy.",
    appliesTo: ["retirement-tax"],
  },
  "kahneman-tversky-prospect": {
    key: "kahneman-tversky-prospect",
    authors: "Kahneman & Tversky",
    year: 1979,
    title: "Prospect Theory: An Analysis of Decision under Risk",
    venue: "Econometrica 47(2)",
    finding: "Losses loom larger than gains (loss aversion); decisions reference a baseline rather than absolute wealth.",
    appliesTo: ["investing", "insurance-risk"],
  },
  "shefrin-thaler-mental-accounting": {
    key: "shefrin-thaler-mental-accounting",
    authors: "Shefrin & Thaler",
    year: 1988,
    title: "The Behavioral Life-Cycle Hypothesis",
    venue: "Economic Inquiry 26(4)",
    finding: "Mental accounting and self-control lead people to hold low-yield savings while carrying high-cost debt.",
    appliesTo: ["debt-management", "budget-cashflow"],
  },
  "thaler-mental-accounts": {
    key: "thaler-mental-accounts",
    authors: "Thaler",
    year: 1990,
    title: "Anomalies: Saving, Fungibility, and Mental Accounts",
    venue: "JEP 4(1)",
    finding: "Money is not perfectly fungible; earmarked accounts change spending/saving decisions.",
    appliesTo: ["budget-cashflow", "goal-planning"],
  },
  "thaler-shefrin-self-control": {
    key: "thaler-shefrin-self-control",
    authors: "Thaler & Shefrin",
    year: 1981,
    title: "An Economic Theory of Self-Control",
    venue: "JPE 89(2)",
    finding: "Planner-doer model where the present self must constrain future impulses; pre-commitment devices improve outcomes.",
    appliesTo: ["budget-cashflow", "debt-management", "goal-planning"],
  },
  "benartzi-thaler-myopic": {
    key: "benartzi-thaler-myopic",
    authors: "Benartzi & Thaler",
    year: 1995,
    title: "Myopic Loss Aversion and the Equity Premium Puzzle",
    venue: "QJE 110(1)",
    finding: "Evaluating investments frequently amplifies loss aversion and reduces willingness to hold equities.",
    appliesTo: ["investing"],
  },
  "madrian-shea-defaults": {
    key: "madrian-shea-defaults",
    authors: "Madrian & Shea",
    year: 2001,
    title: "The Power of Suggestion: Inertia in 401(k) Participation and Savings Behavior",
    venue: "QJE 116(4)",
    finding: "Automatic enrollment increases participation but can anchor contributions at low default rates.",
    appliesTo: ["retirement-tax", "goal-planning"],
  },
  "chetty-active-passive": {
    key: "chetty-active-passive",
    authors: "Chetty, Friedman, Leth-Petersen, Nielsen & Olsen",
    year: 2014,
    title: "Active vs. Passive Decisions and Crowd-Out in Retirement Savings Accounts",
    venue: "QJE 129(3)",
    finding: "Passive/automatic saving is far more effective than relying on active individual decisions.",
    appliesTo: ["retirement-tax", "goal-planning", "budget-cashflow"],
  },
  "benartzi-thaler-diversification": {
    key: "benartzi-thaler-diversification",
    authors: "Benartzi & Thaler",
    year: 2001,
    title: "Naive Diversification Strategies in Defined Contribution Saving Plans",
    venue: "AER 91(1)",
    finding: "Participants spread contributions evenly across offered funds (1/n heuristic) regardless of risk.",
    appliesTo: ["investing"],
  },
  "venti-wise-inertia": {
    key: "venti-wise-inertia",
    authors: "Venti & Wise",
    year: 2001,
    title: "Choice and Chance in Retirement Asset Allocation",
    venue: "AER 91(2)",
    finding: "Inertia and default allocations dominate participant behavior over active rebalancing.",
    appliesTo: ["investing", "retirement-tax"],
  },
  "lusardi-mitchell-literacy": {
    key: "lusardi-mitchell-literacy",
    authors: "Lusardi & Mitchell",
    year: 2014,
    title: "The Economic Importance of Financial Literacy: Theory and Evidence",
    venue: "JEL 52(1)",
    finding: "Financial literacy is strongly associated with better saving, investing, and retirement outcomes.",
    appliesTo: ["budget-cashflow", "debt-management", "investing", "retirement-tax", "insurance-risk", "goal-planning"],
  },
  "lusardi-mitchell-planning": {
    key: "lusardi-mitchell-planning",
    authors: "Lusardi & Mitchell",
    year: 2011,
    title: "Financial Literacy and Retirement Planning in the United States",
    venue: "Journal of Pension Economics and Finance",
    finding: "Those who plan for retirement accumulate more wealth, controlling for income; literacy drives planning.",
    appliesTo: ["retirement-tax", "goal-planning"],
  },
  "campbell-household-finance": {
    key: "campbell-household-finance",
    authors: "Campbell",
    year: 2006,
    title: "Household Finance",
    venue: "Journal of Finance 61(4)",
    finding: "Households make systematic mistakes (refinancing inertia, under-diversification, high-cost borrowing), more among less-wealthy households.",
    appliesTo: ["debt-management", "investing"],
  },
  "stango-zinman-exp-bias": {
    key: "stango-zinman-exp-bias",
    authors: "Stango & Zinman",
    year: 2009,
    title: "Exponential Growth Bias and Household Finance",
    venue: "Journal of Finance 64(6)",
    finding: "People underestimate compound interest, which predicts less saving and more borrowing.",
    appliesTo: ["investing", "debt-management", "goal-planning"],
  },
  "guiso-sapienza-zingales-trust": {
    key: "guiso-sapienza-zingales-trust",
    authors: "Guiso, Sapienza & Zingales",
    year: 2008,
    title: "Trusting the Stock Market",
    venue: "Journal of Finance 63(6)",
    finding: "Lack of trust reduces stock-market participation independent of risk aversion.",
    appliesTo: ["investing"],
  },
  "odean-disposition": {
    key: "odean-disposition",
    authors: "Odean",
    year: 1998,
    title: "Are Investors Reluctant to Realize Their Losses?",
    venue: "Journal of Finance 53(5)",
    finding: "Investors sell winners too early and hold losers too long (disposition effect), harming after-tax returns.",
    appliesTo: ["investing"],
  },
  "choi-laibson-madrian-metrick-defaults": {
    key: "choi-laibson-madrian-metrick-defaults",
    authors: "Choi, Laibson, Madrian & Metrick",
    year: 2002,
    title: "Defined Contribution Pensions: Plan Rules, Participant Decisions, and the Path of Least Resistance",
    venue: "Tax Policy and the Economy / NBER",
    finding: "Plan defaults powerfully affect participation, contribution, and allocation; participants follow the path of least resistance.",
    appliesTo: ["retirement-tax", "goal-planning"],
  },
  "grinblatt-keloharju-linnainmaa-iq": {
    key: "grinblatt-keloharju-linnainmaa-iq",
    authors: "Grinblatt, Keloharju & Linnainmaa",
    year: 2011,
    title: "IQ and Stock Market Participation",
    venue: "Journal of Finance 66(6)",
    finding: "Higher cognitive ability correlates with participation and better behavior; cognition partially drives outcomes.",
    appliesTo: ["investing"],
  },
  "cochrane-uninsurable-risk": {
    key: "cochrane-uninsurable-risk",
    authors: "Cochrane",
    year: 1995,
    title: "Time Consistent Health Insurance",
    venue: "JPE 103(3)",
    finding: "Long-term income risk is large and partly uninsurable, making precautionary insurance and liquidity valuable.",
    appliesTo: ["insurance-risk"],
  },
};

export const CITATION_LIST: Citation[] = Object.values(CITATIONS);

/** Return the citations relevant to a given advisor category. */
export function citationsForCategory(category: AdvisorCategory): Citation[] {
  return CITATION_LIST.filter((c) => c.appliesTo.includes(category));
}

/** Format a citation key into a short human-readable label. */
export function formatCitation(key: string): string {
  const c = CITATIONS[key];
  if (!c) return key;
  return `${c.authors} (${c.year}), ${c.title}.`;
}

/** Resolve a list of references (which may contain `citation:<key>`) into citation objects. */
export function resolveCitations(references: string[]): Citation[] {
  const out: Citation[] = [];
  for (const r of references) {
    if (r.startsWith("citation:")) {
      const key = r.slice("citation:".length);
      const c = CITATIONS[key];
      if (c) out.push(c);
    }
  }
  return out;
}
