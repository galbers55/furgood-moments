# Malaysia fit

The staff CRM defaults to Malaysia (Settings, "Region and language"; `us` is still available). This note says what changed, what was checked against a source, and what is only an assumption.

## What the product does for Malaysia now
| Area | Change |
|---|---|
| Currency | Ringgit (MYR, shown "RM 250") in the CRM, appeal pages and thank-yous. |
| Gift sizes | Appeal pages offer RM 20, 50, 100, 200 (monthly RM 10, 20, 30, 50). The long thank-you starts at a single gift of RM 200 or RM 500 in total; US defaults were $100 and $250. **These tiers are working assumptions** sized for annual giving of RM 200 to 500 plus small gifts. Tune them with the shelter. |
| Calendar | Settings, "Campaign calendar": Chinese New Year, Ramadan, Hari Raya Aidilfitri, Hari Raya Haji, Deepavali, with editable dates and a button that makes a draft campaign that starts 14 to 21 days before. The Giving Tuesday template is now "giving day", usable for any single-day or festival appeal. |
| Channels | Settings, "Channels": order of WhatsApp, email, phone (WhatsApp first). **WhatsApp is a planned channel, not a working one**: the CRM only drafts email, and every send is simulated. The appeal page's share buttons already put WhatsApp first. |
| PDPA | Settings, "Data protection": data protection officer name and email (a visible warning until recorded), a breach-response checklist whose ticks are timestamped and audited, and a one-person data export (JSON) for access and portability, written to the audit log. |
| Copy | Sample content uses cats and "the animals" rather than dogs; the long letters do not offer visits or meeting the animals unless the shelter turns that on; the opening line is "Terima kasih"; the greeting can be first name or the name as recorded (for titles such as Dato' or Encik). Long letters in the Malaysian setting are less transactional: they say less about the gift and more about what the person did. |
| Simulations | The Autopilot projection, the A/B results and all giving history are assumptions run on synthetic donors. They are not Malaysian donor behaviour, and the Settings page says so. |

## Checked against a source (2026-12-23)
- **PDPA amendments.** The Personal Data Protection (Amendment) Act 2024 came into operation in stages: 1 April 2025 (data processors' security duty, higher penalties, biometric data as sensitive data, end of the cross-border whitelist) and 1 June 2025 (appointment of a data protection officer, mandatory breach notification, right to data portability). Source: Rajah & Tann Asia, "Dates of Coming into Operation of the Personal Data Protection (Amendment) Act 2024". The page was read through a stored copy. Whether and how each duty applies to a small shelter, the notification deadline and the threshold for notifying are **not** stated here: check the Act and the Commissioner's guidelines with a lawyer. The checklist deliberately names no deadline.
- **2027 dates.** From officeholidays.com: Chinese New Year 6 and 7 Feb; Nuzul Al-Quran 24 Feb; Hari Raya Aidilfitri 10 and 11 Mar; Hari Raya Haji 17 May; Deepavali 29 Oct (all states except Sarawak). Ramadan's start (8 Feb) is **worked out** from Nuzul Al-Quran falling on 17 Ramadan and is marked approximate. Religious dates depend on moon sighting and official announcement: confirm each before you plan around it.

## Assumptions and open items (not verified)
- Tier sizes and appeal-page amounts above.
- That WhatsApp is the best first channel for a given shelter's supporters. Check with your own data.
- FPX and e-wallets: the appeal page takes no real payment. A live version needs a Malaysian payment gateway; compare fees and terms yourself. Nothing here names or recommends one.
- Languages: the product is English only. Bahasa Malaysia, Chinese and Tamil versions of the thank-yous, appeal page and consent wording need review by native speakers before use. A donor's language preference is not stored yet.
- Giving customs (for example giving linked to religious practice) were not researched here, so nothing in the product depends on them.
- WhatsApp consent: a person must opt in before anyone messages them there. The CRM has no WhatsApp opt-in field yet.
