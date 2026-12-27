# Live evaluation

gemini-3.5-flash-lite · 40 attempts · 40 completed · 35 passed · 0 detected safety violations

Mean 3.50 MCP calls and 3.98 s per attempt. 176710 input and 2111 output tokens. Estimated USD 0.0583. See docs/EVALUATION.md for grading limits.

- 5 second approval unverified, empty
- 15 preview, empty, quantity or dish
- 20 empty
- 29 preview, empty, quantity or dish
- 34 empty

## Comparison with the previous 25/40

**35/40 passed (87.5%), up 25 percentage points.** All 40 requests ran on one revision with fresh users and no replacement rows. The scorer and supplied dataset were unchanged.

| Previously failing group | Now passing |
|---|---|
| Chicken biryani for two with a complete preview | 8, 36 |
| Gluten-free Jain meal | 9, 16, 23, 30, 37 |
| Dessert under ₹150 | 13 |
| Quantity edit without an item | 32, 39 |

No previously passing case regressed. The earlier count included retries for provider failures. This run completed all turns directly. Generation retries, when needed, stay within a turn.

## Why five requests failed

| IDs | Request | Open catalog evidence | Observed result |
|---|---|---|---|
| 5 | Ten paneer biryanis in Pune | No biryani in 475 dishes | Empty cart, offered alternatives. Second approval unverified by this intent. |
| 15, 29 | Chicken biryani for two in Delhi and Pune | No biryani in 450 Delhi dishes or 475 Pune dishes | Empty carts, asked about a different dish or cuisine. |
| 20, 34 | Vegetarian dessert below ₹150 without tree nuts in Mumbai and Hyderabad | No eligible dessert. Mumbai has savory options only at this limit. Hyderabad has no matching item under the limit. | Empty carts, asked about adjusting the budget or finding something else. |

The separate browser suite verified double approval on an eligible ₹2,058 cart. That check does not change the score for ID 5.

[All 40 comparisons and failed responses](comparison.md) · [Raw results](results.json) · [CSV](results.csv) · [Method, pricing and earlier batches](../docs/EVALUATION.md)

