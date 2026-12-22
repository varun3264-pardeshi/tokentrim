# Customer Conversations — TokenTrim (by Meterline)

Real, unedited notes from conversations with people using LLM APIs. Only verified real conversations are recorded here.

---

## Conversation 1 — Mayank Punasiya (`2026-12-21`, LinkedIn DM)

- **Name / initials:** Mayank Punasiya (`M.P.`)
- **Role:** B.Tech Computer Science Student (exploring AI/ML & LLM technologies)
- **Company / project stage:** Learning & experimentation stage (pre-production)
- **Approximate monthly LLM API spend:** **~$10 / month**

**Direct quotes:**
- *"My current monthly API spend is approximately $10, as I'm still in the learning and experimentation stage."*
- *"I haven't implemented prompt caching or batch APIs in a production workflow yet."*
- *"I'd trust a tool that provides clear comparisons of response quality, accuracy, latency, and actual cost savings before recommending a cheaper model."*
- *"I wouldn't trust it if it compromised output quality just to reduce costs."*

**Most surprising thing he said:** Even at a tiny `~$10/month` experimentation spend, his #1 objection wasn't complexity—it was fear of silently degrading output quality just to save a few dollars. He wants side-by-side clarity on quality tier and trade-offs *before* trusting a cheaper model recommendation.

**What it changed in TokenTrim:** Reinforced keeping the **Top-3 model option comparison table** prominent with explicit **quality tier badges** (`Frontier` / `Strong` / `Fast`) and honest **trade-off notes** right alongside savings, plus keeping the honest **`already_efficient` (`< $50/month`)** CTA tier instead of inflating fake savings for small-spend users.

---

## Conversation 2 — Yash Choudhary (`2026-12-21`, LinkedIn DM)

- **Name / initials:** Yash Choudhary (`Y.C.`)
- **Role:** 2nd Year B.Tech CSE Student (`Medi-Caps University`, Full Stack Web Development)
- **Company / project stage:** Student / individual builder (learning & coding workflows)
- **Approximate monthly LLM spend:** **~₹2,000 / month (~$23/mo)** on a paid ChatGPT subscription *(honest note: subscription plan rather than direct API billing)*

**Direct quotes:**
- *"I'd be most convinced by a side-by-side output comparison using real-world prompts that demonstrates comparable accuracy, reasoning, and response quality between the flagship and cheaper models."*
- *"A free trial where I can test my own prompts would be even more valuable, supported by independent benchmark results and transparent pricing comparisons."*
- *"Regarding my ChatGPT subscription, I currently use a paid plan and spend approximately ₹2,000 per month (depending on the plan and billing cycle)."*
- *"For me, demonstrated performance and reliability matter more than promises of cost savings."*
- *"Ultimately, saving 5x on cost means very little if I have to spend extra time debugging and fixing the generated code. Reliability should always come first."*

**Most surprising thing he said:** He wouldn't switch models based on a calculator alone—he wants to test his *own* prompts side by side and see consistency across multiple attempts, especially for coding and complex queries.

**What it changed in TokenTrim:** Validated prioritizing **live spot-check (side-by-side prompt testing)** as our #1 post-MVP bonus feature, and reinforced keeping transparent **benchmark citations** (`MODEL_TIERS.md`) and **official pricing URLs** (`PRICING_SOURCES.md`) linked directly alongside every recommendation.

---

## Conversation 3 — Prayanshu Yadav (`2026-12-22`, LinkedIn DM)

- **Name / initials:** Prayanshu Yadav (`P.Y.`)
- **Role:** Computer Science Student (`Medi-Caps University`, AI development & experimentation)
- **Company / project stage:** Student / learning & experimentation stage (pre-production)
- **Approximate monthly LLM spend:** **~₹2,000 / month (~$23/mo)** on a paid **Google Antigravity** subscription *(honest note: subscription plan rather than separate direct API billing)*

**Direct quotes:**
- *"I currently spend approximately ₹2,000 per month on my Google Antigravity subscription. I don't have any additional API expenses at the moment."*
- *"I'm not currently using prompt caching or batch APIs."*
- *"The biggest factor that would make me trust a tool recommending a cheaper model is accuracy and consistency."*
- *"Regarding limitations, the one thing I'd most want to see upfront is coding accuracy, especially when handling complex edge cases."*
- *"I would prefer testing it in shadow mode first rather than switching immediately. Even if it promises 40% savings, I'd want to compare its output quality, coding accuracy, debugging capabilities, and response consistency with my current setup."*

**Most surprising thing he said:** Even when shown **40% savings**, he explicitly prefers **shadow-mode testing first** rather than switching on day one—and wants upfront disclosure of where a cheaper model struggles on debugging and complex coding edge cases.

**What it changed in TokenTrim:** Confirmed that surfacing explicit **`tradeOffNote` warnings** inside the **Top-3 model option comparison table**—plus highlighting **shadow-mode / side-by-side spot-check** as the top post-MVP feature—is essential to earn developer trust.

---

## Conversation 4 (Bonus) — Aadarsh Barkiya (`2026-12-22`, LinkedIn DM)

- **Name / initials:** Aadarsh Barkiya (`A.B.`)
- **Role:** 2nd Year B.Tech Computer Science Student (exploring AI-powered app development)
- **Company / project stage:** Student / personal projects stage (OpenAI & Gemini experimentation)
- **Approximate monthly LLM spend:** **~$20 / month** on a paid **ChatGPT Plus** subscription *(honest note: subscription expense rather than direct API billing)*

**Direct quotes:**
- *"Yes, I currently use ChatGPT Plus, which costs around $20 per month. I primarily use it for coding, learning, research, and personal projects. However, that's a subscription expense rather than API spending."*
- *"I haven't implemented prompt caching or batch APIs yet, but I understand how they can help reduce costs, especially for repetitive prompts and large-scale requests."*
- *"The biggest factor would be transparency. I'd trust a tool that provides measurable comparisons between models in terms of cost savings, response quality, accuracy, and latency."*
- *"Simply recommending a cheaper model without demonstrating the potential performance trade-offs would make me hesitant to use it."*
- *"I think TokenTrim could be particularly useful for students, independent developers, and early-stage startups working with limited budgets."*

**Most surprising thing he said:** Even developers who already *understand* prompt caching and batch APIs conceptually haven't actually implemented them yet—confirming that TokenTrim's biggest unlock isn't education, it's turning abstract levers into concrete dollar estimates.

**What it changed in TokenTrim:** Reinforced keeping the **sequential 5-lever bar chart** (`downgrade → caching → batch → routing → committedCapacity`) front and center so developers immediately see exact monthly savings from caching and batching without needing to build spreadsheets first.
