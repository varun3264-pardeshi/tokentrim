# Unit Economics — TokenTrim (by Meterline)

TokenTrim is a free, zero-login acquisition tool. It earns zero direct subscription revenue; its economic value is generating high-intent, qualified committed-capacity customers for **Meterline**.

## Customer Value to Meterline (LTV Assumptions)

All figures below are **explicit planning assumptions** to be replaced with actual Meterline finance data after launch:

- **Target customer baseline LLM spend:** `$10,000 / month` (`$120,000 / year`)
- **Average contract value (ACV) after 20% Meterline committed discount:** `$8,000 / month` = **`$96,000 / year`** (billed committed capacity)
- **Gross margin (committed-capacity wholesale spread):** **`25%`** → **`$24,000 / year` gross profit per customer**
- **Annual logo churn:** **`20%`** → implied average lifetime = `1 / 0.20 = 5.0 years`
- **Conservative LTV cap:** `min(5.0, 3.0) = 3.0 years` (capped at 36 months for early-stage discipline)
- **Customer LTV (gross profit basis):**
  `LTV = ACV × Gross Margin × Lifetime = $96,000 × 0.25 × 3.0 = $72,000`
- **Target `LTV : CAC` threshold (healthy B2B SaaS/infra):** **`>= 3 : 1`** → maximum allowable CAC = **`$24,000`** *(target blended CAC `< $6,000` for `12 : 1` headroom)*

## Estimated CAC by GTM Channel

TokenTrim's fixed hosting and AI intake cost is negligible (hard `$5.00 / UTC day` intake cap = **`<= $150 / month`** max, plus `~$20–$50 / month` Vercel/Supabase). Almost all CAC is **founder/sales time** valued at an imputed **`$100 / hour`**:

| Channel (`GTM.md`) | Monthly Cost (Infra + Time) | Est. Reports / mo | Est. Customers / mo | Implied CAC |
| :--- | :---: | :---: | :---: | :---: |
| Organic tear-downs (`X` / LinkedIn) | `$800` (8 hrs) | `60` | `0.25–0.5` | `$1,600–$3,200` |
| `Show HN` / dev communities | `$600` (6 hrs) | `120` | `0.5–1.0` | `$600–$1,200` |
| Warm outbound DMs + custom `/r/[id]` | `$1,500` (15 hrs) | `40` | `0.5–1.0` | `$1,500–$3,000` |
| Newsletter seeding & share loop | `$500` (5 hrs) | `100` | `0.4–0.8` | `$625–$1,250` |
| **Meterline-exclusive renewal/prospecting links** | **`$300` (3 hrs)** | **`25`** | **`1.0–1.5`** | **`$200–$300`** |

## Conversion Funnel Math (Profitability Check)

Using conservative B2B lead-gen benchmarks:

- **Report generated → Qualified (`>= $1,000/mo` spend):** **`35%`**
- **Qualified report → Meterline call booked:** **`10%`** (i.e., `3.5%` of all reports)
- **Call booked → Paying customer:** **`20%`** (i.e., **`0.7%`** end-to-end report-to-customer)
- **Reports required per paying customer:** `1 / (0.35 × 0.10 × 0.20) = 1 / 0.007 ≈ 143 reports`

At **`$50` blended infra + founder-time cost per 10 reports** (`$5` / report), acquiring one customer costs `143 × $5 = $715` in direct tool/content effort—before sales engineering time (`~$2,000–$3,500` closing cost). Total blended CAC **`~$2,700–$4,200`** yields a **`17 : 1` to `26 : 1` LTV:CAC**, paying back in **`~1.5–2.1 months`** of gross profit (`$2,000 / month` gross profit per customer).

## What Must Be True for `$1M` ARR in 18 Months

Define `$1M` ARR either as **gross-margin revenue** or **committed-capacity ACV** (we show the stricter **gross-profit ARR** path first, then committed ACV):

1. **At `$96,000` committed-capacity ACV / customer:**
   - Customers needed = `$1,000,000 / $96,000 ≈ 11 paying customers` (≈ **`0.61` customers/month** over 18 months).
   - Required calls booked (`20%` close) = `11 / 0.20 = 55 calls` (**`~3.1` calls/month**).
   - Required reports generated (`0.7%` end-to-end) = `11 / 0.007 ≈ 1,571 reports` (**`~87` reports/month**).
2. **Stricter Gross-Profit `$1M` ARR (`$24,000` gross profit / customer):**
   - Customers needed = `$1,000,000 / $24,000 ≈ 42 paying customers` (**`~2.3` customers/month**).
   - Required calls booked (`20%` close) = `42 / 0.20 = 210 calls` (**`~11.7` calls/month**).
   - Required reports generated (`0.7%` end-to-end) = `42 / 0.007 = 6,000 reports` (**`~333` reports/month**).

**Key sensitivity:** Doubling the `report → call` rate from `10%` to `20%` (via stronger quality transparency and shadow-mode verification) cuts required traffic in half—from `333` to `167` reports/month for `$1M` gross-profit ARR.
