# Customer Conversations — TokenTrim (by Meterline)

Real, unedited notes from conversations with people using LLM APIs and AI subscriptions. Only verified real conversations are recorded here.

---

## Conversation 1 — Avanish Patidar (`2026-12-22`, LinkedIn DM)

- **Name / initials:** Avanish Patidar (`A.P.`)
- **Role:** CTO at HiringAnt / Agentic AI Lead at RentPrompts
- **Company / project stage:** Live production AI hiring platform (screens, interviews, and hires)
- **Approximate monthly LLM API spend:** **Under $100 / month** on OpenAI (`GPT-6 Luna`, `GPT Realtime 2.1 mini`, `GPT Transcribe`; mostly voice)

**Direct quotes:**
- *"We use prompt caching, and it matters most in voice, where the history gets re-sent on every turn. We don't use the batch API yet."*
- *"Our own estimate for text models was once almost 4x higher than what OpenAI charged us."*
- *"I'd trust it if it tested the cheaper model on my own real prompts and showed quality and cost side by side, using the actual bill."*
- *"I'd distrust anything that only compares token prices, or that needs my API keys or candidate data to leave our servers."*
- *"Some of our biggest savings came from better caching and from stopping replies that were generated and then thrown away, not from switching models."*

**Most surprising thing he said:** Their biggest real-world savings didn't come from switching models at all—they came from caching multi-turn voice history and eliminating **generated-and-discarded replies**, and their own text-model cost estimate was once **nearly 4x higher** than OpenAI's actual invoice.

**What it changed in TokenTrim:** Validated our **zero-key client-side Usage CSV Import** (so teams import real invoices without API keys or candidate data leaving their server) and **Live Spot-Check** side-by-side testing. After he tested the live deployment on `2026-12-25`, his hands-on feedback drove three immediate fixes: (1) remapping `gpt-4o` in CSV import from `GPT-6.3 Astra` ($8/$40) to price-matched `GPT-6.2 Sol` ($2/$10) to eliminate a ~3.6x spend overestimate, (2) excluding `DeepSeek-V4.1-Flash (Off-Peak)` from 24/7 synchronous chat recommendations when `batchDeferrableShare < 0.5`, and (3) enforcing distinct tier-proxy selection plus explicit proxy/same-model honesty banners in Live Spot-Check. Voice-turn pricing and discarded-reply waste detection are logged as our top post-MVP roadmap items.

---

## Conversation 2 — Mayank Punasiya (`2026-12-21`, LinkedIn DM)

- **Name / initials:** Mayank Punasiya (`M.P.`)
- **Role:** B.Tech Computer Science Student (exploring AI/ML & LLM technologies)
- **Company / project stage:** Learning & experimentation stage (pre-production)
- **Approximate monthly LLM API spend:** **~$10 / month**

**Direct quotes:**
- *"My current monthly API spend is approximately $10, as I'm still in the learning and experimentation stage."*
- *"I haven't implemented prompt caching or batch APIs in a production workflow yet."*
- *"I'd trust a tool that provides clear comparisons of response quality, accuracy, latency, and actual cost savings before recommending a cheaper model."*
- *"I wouldn't trust it if it compromised output quality just to reduce costs."*

**Most surprising thing he said:** Even at a tiny `~$10/month` experimentation spend, his #1 objection wasn't complexity—it was fear of silently degrading output quality just to save a few dollars.

**What it changed in TokenTrim:** Reinforced keeping the **Top-3 model option comparison table** prominent with explicit **quality tier badges** (`Frontier` / `Strong` / `Fast`) and honest **trade-off notes**, plus keeping the **`already_efficient` (`< $50/month`)** CTA tier honest.

---

## Conversation 3 — Yash Choudhary (`2026-12-21`, LinkedIn DM)

- **Name / initials:** Yash Choudhary (`Y.C.`)
- **Role:** 2nd Year B.Tech CSE Student (`Medi-Caps University`, Full Stack Web Development)
- **Company / project stage:** Student / individual builder (learning & coding workflows)
- **Approximate monthly LLM spend:** **~₹2,000 / month (~$23/mo)** on a paid ChatGPT subscription *(subscription plan rather than direct API billing)*

**Direct quotes:**
- *"I'd be most convinced by a side-by-side output comparison using real-world prompts that demonstrates comparable accuracy, reasoning, and response quality between the flagship and cheaper models."*
- *"A free trial where I can test my own prompts would be even more valuable, supported by independent benchmark results and transparent pricing comparisons."*
- *"Regarding my ChatGPT subscription, I currently use a paid plan and spend approximately ₹2,000 per month (depending on the plan and billing cycle)."*
- *"Ultimately, saving 5x on cost means very little if I have to spend extra time debugging and fixing the generated code. Reliability should always come first."*

**Most surprising thing he said:** He wouldn't switch models based on a calculator alone—he wants to test his *own* prompts side by side and see consistency across multiple attempts on real coding tasks.

**What it changed in TokenTrim:** Directly validated shipping **Live Spot-Check (`POST /api/spot-check`)** as a bonus feature alongside transparent benchmark links (`MODEL_TIERS.md`) and official pricing URLs (`PRICING_SOURCES.md`).

---

## Bonus Conversation 4 — Prayanshu Yadav (`2026-12-22`, LinkedIn DM)

- **Name / initials:** Prayanshu Yadav (`P.Y.`)
- **Role:** Computer Science Student (`Medi-Caps University`, AI development & experimentation)
- **Company / project stage:** Student / learning & experimentation stage
- **Approximate monthly LLM spend:** **~₹2,000 / month (~$23/mo)** on a paid **Google Antigravity** subscription *(subscription plan rather than direct API billing)*

**Direct quotes:**
- *"I currently spend approximately ₹2,000 per month on my Google Antigravity subscription. I don't have any additional API expenses at the moment."*
- *"I'm not currently using prompt caching or batch APIs."*
- *"I would prefer testing it in shadow mode first rather than switching immediately. Even if it promises 40% savings, I'd want to compare its output quality, coding accuracy, debugging capabilities, and response consistency with my current setup."*

**Most surprising thing he said:** Even when shown **40% savings**, he explicitly wants **shadow-mode testing** first rather than switching on day one.

**What it changed in TokenTrim:** Reinforced showing explicit `tradeOffNote` warnings in the Top-3 table and framing **Live Spot-Check** as a zero-risk validation step before switching models.

---

## Bonus Conversation 5 — Aadarsh Barkiya (`2026-12-22`, LinkedIn DM)

- **Name / initials:** Aadarsh Barkiya (`A.B.`)
- **Role:** 2nd Year B.Tech Computer Science Student (exploring AI-powered app development)
- **Company / project stage:** Student / personal projects stage
- **Approximate monthly LLM spend:** **~$20 / month** on a paid **ChatGPT Plus** subscription *(subscription plan rather than direct API billing)*

**Direct quotes:**
- *"Yes, I currently use ChatGPT Plus, which costs around $20 per month. I primarily use it for coding, learning, research, and personal projects."*
- *"I haven't implemented prompt caching or batch APIs yet, but I understand how they can help reduce costs, especially for repetitive prompts and large-scale requests."*
- *"Simply recommending a cheaper model without demonstrating the potential performance trade-offs would make me hesitant to use it."*

**Most surprising thing he said:** Even developers who already *understand* caching and batching conceptually haven't implemented them yet—making concrete dollar estimates the real unlock.

**What it changed in TokenTrim:** Reinforced keeping the **sequential 5-lever bar chart** (`downgrade → caching → batch → routing → committedCapacity`) front and center so levers turn into concrete dollars immediately.
