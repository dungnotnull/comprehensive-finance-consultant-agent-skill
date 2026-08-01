# RESEARCH-PAPER-KNOWLEDGE-BRAIN

> A curated knowledge base of foundational and applied research that grounds the
> **Finance Consultant Skill**. Every heuristic, parameter, and recommendation
> default used by the skill traces back to one or more of these sources. Advisor
> recommendations cite these papers directly (author + year) for accuracy and
> persuasiveness.
>
> **Integrity note**: These references are well-established works recalled from
> training; titles, authors, years, and venues are reproduced as accurately as
> memory allows. Before relying on a citation in a regulated/academic context,
> verify it against the primary publication. Each entry includes a one-line
> **finding** and an **applied** section describing how the skill uses it.

---

## A. Life-cycle & consumption theory

### 1. modigliani-life-cycle
- **Authors**: Franco Modigliani & Richard Brumberg
- **Year**: 1954
- **Title**: Utility Analysis and the Consumption Function: An Interpretation of Cross-Section Data
- **Venue**: in K. Kurihara (ed.), *Post-Keynesian Economics*
- **Finding**: Individuals smooth consumption over the life cycle by saving during working years and dissaving in retirement.
- **Applied**: Justifies retirement-projection logic and the principle that current savings/contributions are evaluated against a lifetime consumption-smoothing goal.

### 2. gourinchas-parker-life-cycle
- **Authors**: Pierre-Olivier Gourinchas & Jonathan A. Parker
- **Year**: 2002
- **Title**: Consumption Over the Life Cycle
- **Venue**: *Econometrica*, 70(1), 47-89
- **Finding**: Empirically maps consumption and saving profiles to the life-cycle pattern; younger households borrow, middle-aged save, retirees dissave.
- **Applied**: Used to contextualize age-based savings capacity in the profile summarizer and retirement advisor.

### 3. carroll-buffer-stock
- **Authors**: Christopher D. Carroll
- **Year**: 1997
- **Title**: Buffer-Stock Saving and the Life Cycle/Permanent Income Hypothesis
- **Venue**: *Quarterly Journal of Economics*, 112(1), 67-97
- **Finding**: Households hold a "buffer stock" of savings to insure against income shocks before building wealth for retirement.
- **Applied**: Theoretical foundation for the 3-6 month emergency-fund rule and the goal-planning advisor's priority ordering (emergency fund first).

## B. Portfolio theory & asset allocation

### 4. markowitz-mpt
- **Authors**: Harry Markowitz
- **Year**: 1952
- **Title**: Portfolio Selection
- **Venue**: *The Journal of Finance*, 7(1), 77-91
- **Finding**: Diversification across assets reduces portfolio variance for a given expected return (mean-variance efficiency).
- **Applied**: Foundation for the asset-allocation-recommender tool and the investing advisor's diversification guidance.

### 5. brunnermeier-nagel-risk-aversion
- **Authors**: Markus K. Brunnermeier & Stefan Nagel
- **Year**: 2008
- **Title**: Do Wealth Fluctuations Generate Time-Varying Risk Aversion? Micro-evidence on Individuals' Asset Allocation
- **Venue**: *American Economic Review*, 98(3), 713-736
- **Finding**: Risk-taking is countercyclical and depends on wealth, not just stated preferences.
- **Applied**: Supports treating risk tolerance as capacity-dependent (wealth/income/age) rather than purely attitudinal.

## C. Retirement withdrawal & adequacy

### 6. bengen-4pct-rule
- **Authors**: William P. Bengen
- **Year**: 1994
- **Title**: Determining Withdrawal Rates Using Historical Data
- **Venue**: *Journal of Financial Planning* (originally "Determining Withdrawal Rates Using Historical Data", Oct. 1994)
- **Finding**: A first-year withdrawal rate of ~4% of portfolio, adjusted for inflation, survived at least 30 years across historical 30-year periods (the "4% rule").
- **Applied**: Default `withdrawalRatePct = 4` in the retirement-projection tool and the retirement-tax advisor's withdrawal framing.

### 7. trinity-study
- **Authors**: Philip L. Cooley, Carl M. Hubbard, & Daniel T. Walz
- **Year**: 1998
- **Title**: Retirement Spending: Choosing a Sustainable Withdrawal Rate
- **Venue**: *AAII Journal* (the "Trinity Study")
- **Finding**: Stock/bond mix and withdrawal rate jointly determine success probabilities; ~4% with a balanced portfolio had high historical success over 30 years.
- **Applied**: Grounds the withdrawal-rate assumption and the recommendation to combine allocation discipline with a conservative initial rate.

### 8. pfau-withdrawal
- **Authors**: Wade D. Pfau
- **Year**: 2011
- **Title**: Safe Withdrawal Rates and the 4 Percent Rule
- **Venue**: *Journal of Financial Planning*
- **Finding**: The 4% rule is less robust outside the U.S. historical window and under low bond yields; flexibility and lower initial rates improve resilience.
- **Applied**: Adds a caution to the retirement advisor that 4% is a starting point, not a guarantee; supports the disclaimer on projections.

### 9. milevsky-robinson-sustainable
- **Authors**: Moshe A. Milevsky & Chris Robinson
- **Year**: 2005
- **Title**: A Sustainable Spending Rate without Simulation
- **Venue**: *Financial Analysts Journal*, 61(6), 89-100
- **Finding**: Sustainable spending depends on the volatility of the portfolio and longevity; stochastic mortality materially affects safe rates.
- **Applied**: Motivates conservatism in the projected `annualRetirementIncome` and longevity-aware disclaimers.

### 10. munnell-retirement-adequacy
- **Authors**: Alicia H. Munnell, Francesca Golub-Sass, & Andrew Varani
- **Year**: 2005
- **Title**: The 401(k) of US Workers
- **Venue**: Center for Retirement Research at Boston College (Issue Brief)
- **Finding**: Many workers have insufficient 401(k) balances for adequate retirement income.
- **Applied**: Underpins the retirement advisor's emphasis on maximizing tax-advantaged contributions early.

### 11. poterba-venti-wise-drawdown
- **Authors**: James M. Poterba, Steven F. Venti, & David A. Wise
- **Year**: 2011
- **Title**: The Drawdown of Personal Retirement Assets
- **Venue**: *NBER Working Paper* / in *Journal of Public Economics* related series
- **Finding**: Many retirees draw down retirement assets slowly; asset preservation behavior varies and affects adequacy.
- **Applied**: Informs the retirement advisor's discussion of withdrawal sequencing and preserving longevity assets.

## D. Behavioral finance: biases, mental accounting & self-control

### 12. kahneman-tversky-prospect
- **Authors**: Daniel Kahneman & Amos Tversky
- **Year**: 1979
- **Title**: Prospect Theory: An Analysis of Decision under Risk
- **Venue**: *Econometrica*, 47(2), 263-291
- **Finding**: Losses loom larger than gains (loss aversion); decisions reference a baseline rather than absolute wealth.
- **Applied**: Explains why clients overreact to market drops; the investing advisor counsels against panic-selling and frames volatility around long-horizon goals.

### 13. shefrin-thaler-mental-accounting
- **Authors**: Hersh M. Shefrin & Richard H. Thaler
- **Year**: 1988
- **Title**: The Behavioral Life-Cycle Hypothesis
- **Venue**: *Economic Inquiry*, 26(4), 609-643
- **Finding**: Mental accounting and self-control lead people to hold low-yield savings while carrying high-cost debt ("debt puzzle").
- **Applied**: Directly grounds the debt-management advisor's recommendation to prioritize high-APR debt payoff over holding idle cash.

### 14. thaler-mental-accounts
- **Authors**: Richard H. Thaler
- **Year**: 1990 (and 1985, "Mental Accounting and Consumer Choice")
- **Title**: Anomalies: Saving, Fungibility, and Mental Accounts
- **Venue**: *Journal of Economic Perspectives*, 4(1), 193-205
- **Finding**: Money is not perfectly fungible in household behavior; earmarked accounts change spending/saving decisions.
- **Applied**: Supports the budget advisor's use of named, automated "buckets" (emergency, goals, retirement) to reduce cross-contamination of funds.

### 15. thaler-shefrin-self-control
- **Authors**: Richard H. Thaler & Hersh M. Shefrin
- **Year**: 1981
- **Title**: An Economic Theory of Self-Control
- **Venue**: *Journal of Political Economy*, 89(2), 392-406
- **Finding**: A "planner-doer" model where the present self must constrain future impulses; pre-commitment devices improve outcomes.
- **Applied**: Motivates automation recommendations (auto-transfer, auto-escalation) throughout the advisors.

### 16. benartzi-thaler-myopic
- **Authors**: Shlomo Benartzi & Richard H. Thaler
- **Year**: 1995
- **Title**: Myopic Loss Aversion and the Equity Premium Puzzle
- **Venue**: *Quarterly Journal of Economics*, 110(1), 73-92
- **Finding**: Evaluating investments frequently amplifies loss aversion and reduces willingness to hold equities.
- **Applied**: The investing advisor recommends long evaluation horizons and avoiding frequent checking to sustain equity exposure.

## E. Retirement savings behavior & defaults

### 17. madrian-shea-defaults
- **Authors**: Brigitte C. Madrian & Dennis F. Shea
- **Year**: 2001
- **Title**: The Power of Suggestion: Inertia in 401(k) Participation and Savings Behavior
- **Venue**: *Quarterly Journal of Economics*, 116(4), 1149-1187
- **Finding**: Automatic enrollment dramatically increases participation but can anchor contributions at low default rates.
- **Applied**: Drives recommendations to enroll by default and to actively increase contributions above the default.

### 18. chetty-active-passive
- **Authors**: Raj Chetty, John N. Friedman, Søren Leth-Petersen, Torben Nielsen, & Tore Olsen
- **Year**: 2014
- **Title**: Active vs. Passive Decisions and Crowd-Out in Retirement Savings Accounts: Evidence from Denmark
- **Venue**: *Quarterly Journal of Economics*, 129(3), 1141-1219
- **Finding**: Passive (automatic) saving is far more effective than relying on active individual decisions; nudges that reduce friction work.
- **Applied**: Core justification for the skill's pervasive "automate it" recommendations.

### 19. benartzi-thaler-diversification
- **Authors**: Shlomo Benartzi & Richard H. Thaler
- **Year**: 2001
- **Title**: Naive Diversification Strategies in Defined Contribution Saving Plans
- **Venue**: *American Economic Review*, 91(1), 79-98
- **Finding**: Participants spread contributions evenly across offered funds ("1/n heuristic") regardless of risk.
- **Applied**: A caution in the investing advisor: allocation should follow risk-capacity and goals, not an equal-weight reflex.

### 20. venti-wise-inertia
- **Authors**: Steven F. Venti & David A. Wise
- **Year**: 2001
- **Title**: Choice and Chance in Retirement Asset Allocation
- **Venue**: *American Economic Review*, 91(2), 285-290
- **Finding**: Inertia and default allocations dominate participant behavior over active rebalancing.
- **Applied**: Supports periodic, intentional rebalancing guidance rather than set-and-forget drift.

## F. Financial literacy & household decision-making

### 21. lusardi-mitchell-literacy
- **Authors**: Annamaria Lusardi & Olivia S. Mitchell
- **Year**: 2014
- **Title**: The Economic Importance of Financial Literacy: Theory and Evidence
- **Venue**: *Journal of Economic Literature*, 52(1), 5-44
- **Finding**: Financial literacy is strongly associated with better saving, investing, and retirement outcomes.
- **Applied**: Justifies the educational, plain-language framing of recommendations and the disclaimers encouraging professional advice.

### 22. lusardi-mitchell-planning
- **Authors**: Annamaria Lusardi & Olivia S. Mitchell
- **Year**: 2011
- **Title**: Financial Literacy and Retirement Planning in the United States
- **Venue**: *Journal of Pension Economics and Finance*
- **Finding**: Those who plan for retirement accumulate more wealth, controlling for income; literacy drives planning.
- **Applied**: Grounds the goal-planning and retirement advisors' emphasis on explicit, quantified planning.

### 23. campbell-household-finance
- **Authors**: John Y. Campbell
- **Year**: 2006
- **Title**: Household Finance
- **Venue**: *The Journal of Finance*, 61(4), 1553-1604
- **Finding**: Households make systematic mistakes (refinancing inertia, under-diversification, high-cost borrowing); mistakes are more common among less-wealthy, less-educated households.
- **Applied**: Motivates proactive refinancing/consolidation recommendations and the focus on high-cost debt among vulnerable profiles.

### 24. stango-zinman-exp-bias
- **Authors**: Victor Stango & Jonathan Zinman
- **Year**: 2009
- **Title**: Exponential Growth Bias and Household Finance
- **Venue**: *The Journal of Finance*, 64(6), 2807-2849
- **Finding**: People underestimate compound interest, which predicts less saving and more borrowing.
- **Applied**: The compound-interest tool and investing advisor explicitly visualize compounding to counter exponential-growth bias.

## G. Market participation & trading behavior

### 25. guiso-sapienza-zingales-trust
- **Authors**: Luigi Guiso, Paola Sapienza, & Luigi Zingales
- **Year**: 2008
- **Title**: Trusting the Stock Market
- **Venue**: *The Journal of Finance*, 63(6), 2557-2600
- **Finding**: Lack of trust reduces stock-market participation, independent of risk aversion.
- **Applied**: Frames the investing advisor's communication to build confidence through diversification and long horizons rather than chasing returns.

### 26. odean-disposition
- **Authors**: Brad M. Odean
- **Year**: 1998
- **Title**: Are Investors Reluctant to Realize Their Losses?
- **Venue**: *The Journal of Finance*, 53(5), 1775-1798
- **Finding**: Investors sell winners too early and hold losers too long (the disposition effect), harming after-tax returns.
- **Applied**: The investing advisor cautions against tax-inefficient selling patterns and recommends disciplined rebalancing.

### 27. choi-laibson-madrian-metrick-defaults
- **Authors**: James J. Choi, David Laibson, Brigitte C. Madrian, & Andrew Metrick
- **Year**: 2002 (and related 2004 QJE work)
- **Title**: Defined Contribution Pensions: Plan Rules, Participant Decisions, and the Path of Least Resistance
- **Venue**: *Tax Policy and the Economy* / NBER
- **Finding**: Plan defaults exert powerful effects on participation, contribution, and allocation; participants follow the path of least resistance.
- **Applied**: Reinforces automation and sensible default assumptions in the skill's projections.

### 28. grinblatt-keloharju-linnainmaa-iq
- **Authors**: Mark Grinblatt, Matti Keloharju, & Juhani T. Linnainmaa
- **Year**: 2011
- **Title**: IQ and Stock Market Participation
- **Venue**: *The Journal of Finance*, 66(6), 2123-2164
- **Finding**: Higher cognitive ability correlates with participation and better behavior; cognition is a partial driver of household investing outcomes.
- **Applied**: Motivates accessible explanations and avoidance of jargon in recommendation text.

## H. Insurance & risk transfer

### 29. cochrane-uninsurable-risk
- **Authors**: John H. Cochrane
- **Year**: 1995
- **Title**: Time Consistent Health Insurance
- **Venue**: *Journal of Political Economy*, 103(3), 445-473 (concept of insurable vs. uninsurable risk in health finance)
- **Finding**: Long-term income risk is large and partly uninsurable, making precautionary insurance and liquidity valuable.
- **Applied**: Grounds the insurance-risk advisor's emphasis on disability and health coverage as protection against large uninsurable income shocks.

---

## Citation-to-skill mapping (summary)

| Skill heuristic / parameter | Grounded in |
| --- | --- |
| 4% withdrawal rate (`withdrawalRatePct = 4`) | bengen-4pct-rule; trinity-study; pfau-withdrawal |
| 3-6 month emergency fund, fund-first ordering | carroll-buffer-stock; shefrin-thaler-mental-accounting |
| Asset allocation by risk tolerance | markowitz-mpt; brunnermeier-nagel-risk-aversion |
| Prioritize high-APR debt over idle cash | shefrin-thaler-mental-accounting; thaler-mental-accounts |
| Automate contributions / auto-escalation | thaler-shefrin-self-control; madrian-shea-defaults; chetty-active-passive |
| Avoid 1/n naive diversification | benartzi-thaler-diversification |
| Long evaluation horizons (don't check too often) | benartzi-thaler-myopic; kahneman-tversky-prospect |
| Disciplined rebalancing / avoid disposition effect | odean-disposition; venti-wise-inertia |
| Visualize compounding to counter exp-growth bias | stango-zinman-exp-bias |
| Maximize tax-advantaged contributions early | munnell-retirement-adequacy; madrian-shea-defaults |
| Life-cycle framing (save working, dissave retired) | modigliani-life-cycle; gourinchas-parker-life-cycle |
| Refinance/consolidate high-cost debt | campbell-household-finance |
| Disability/health insurance for income risk | cochrane-uninsurable-risk |
| Plain-language, literacy-aware advice | lusardi-mitchell-literacy; lusardi-mitchell-planning; grinblatt-keloharju-linnainmaa-iq |

## How the skill uses this brain at runtime
1. **Citation registry** (`references/research/citations.ts`) maps the keys above to `{authors, year, title, finding}` and the categories they apply to.
2. **Advisor prompts** list the relevant citation keys for their specialty so the LLM can ground and cite them.
3. **Fallback recommendations** include `references` with `citation:<key>` so deterministic outputs are also evidence-backed.
4. **Consultations** carry a `citations` block aggregating every citation used across advisor outputs.
5. **This document** is the human-readable knowledge base; the registry is the machine-readable mirror.
