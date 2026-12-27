# Five-minute walkthrough

1. Open the homepage, select Bengaluru, browse South Indian restaurants and inspect Chaat Hub 1. Sign up with a vegetarian profile, peanut allergy and ₹500 preferred budget. Save a delivery address in Profile.
2. Ask Genie “Order something spicy under ₹300 within 30 minutes. I am vegetarian and allergic to peanuts.” Expand the tool trace and compare ETA, allergens, cart and preview. Explain that the model cannot call place_order.
3. Start fresh. Ask “Add one Mysore Masala Dosa D0001 from Chaat Hub 1.” Then say “Make it two” and “Replace both with two Rava Upma D0003.” The total can exceed the advisory preference. An explicit order budget is binding.
4. Set the quantity to six at ₹343 each. Review ₹2,058 and press Yes once. No order exists yet. Confirm again and watch the timeline. Cancel before PREPARING or let the simulator run. Set STEP_MS=5000 before startup for a 20-second lifecycle.
5. Run `npm run remote` and the Inspector example in [MCP.md](MCP.md). Demonstrate D0010 rejection. Show the conditional claim transaction, order events and the two evaluation reports.

## Walkthrough answers

**Why issue the ID in code?** Only the server can combine authenticated ownership, locked cart version, expiry, amount and single-use state in one transaction. An LLM string cannot establish those facts.

**When to ask?** A missing item reference or ambiguous meal calls for one useful question. With sufficient detail, search precise constraints and prepare a preview. If food is unavailable, request a safe substitution. Never infer approval.

**What failed?** A live quantity update reached preview and hit quota on the following model call. The orchestrator now formats a verified preview directly and ends that turn. The live multi-turn test subsequently completed both edits. The original report also shows that punctuation-based grading misses some valid approval prompts.

**Fallback during quota exhaustion.** Use the real browse, cart and MCP flows. Report the provider outage. Do not present stored model output as a live response.
