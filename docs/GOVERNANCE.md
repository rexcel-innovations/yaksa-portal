# Milestone 4.5 · Programme governance

17 December 2026 · Proposed procedures for stakeholder validation. These operating rules do not amend the constitution. They take precedence over the earlier programme and beneficiary approval examples.

## Responsibilities and decisions

| Responsible office | Scope |
| --- | --- |
| Academic Director | Education, exams, admission, scholarships, training, internships, employment, competitions and mentoring |
| Welfare Officer | Welfare and financial assistance |
| Sports Director | Sporting activities and sport competitions |
| Social Director | Social events and community projects |
| Public Relations Officer | Public awareness campaigns |
| Secretary General | Return for correction, recommend approval or recommend rejection. Cannot edit or veto. |
| Financial Secretary | Review every positive programme value including external and in-kind funding. Confirm or return. |
| President | Return, reject or approve. Choose immediate or scheduled release. Authorise temporary delegation. |
| Board of Trustees | Above the threshold, record a physical meeting resolution and minutes reference before release, or return for corrections. |

Any account may express interest in sponsoring a programme. Only the relevant department prepares a formal proposal. The departmental officer saves drafts, submits for review and responds to corrections. No emergency bypass is enabled.

## Money and timing

Gross programme value equals places multiplied by the value per place, plus administration and other programme costs. Include donated goods and direct sponsor payments in the underlying costs. External cash and in-kind contributions are funding shares of that total. YAKSA liability is the remainder. These figures are estimates and no money moves.

The provisional threshold is ₦500,000 in Governance__BoardThresholdNaira. Exactly ₦500,000 goes through finance and the President. ₦500,000.01 additionally needs the Board. Each submitted version retains its threshold. A zero-cost programme skips finance only.

Default targets are 48 hours each for Secretary and finance, 72 hours for the President and 168 hours for trustees. Targets are elapsed hours. Reminders and overdue escalations never substitute for decisions. Publication time and the application window are distinct. Dates follow Kano time.

## Amendments

Each resubmission has a fresh version and starts with the Secretary. Published terms stay available in history. Submitted changes to eligibility, benefits, award amount, capacity, form and selection rules pause intake. Operational changes such as a future extension keep the approved window in effect pending reapproval. Rejecting or withdrawing an amendment restores the last approved terms. A draft alone does not interrupt intake. Only whitespace and formatting changes are automatically treated as cosmetic. Wording edits are conservatively reviewed.

## Beneficiaries

Registration officers screen, the Academic Director assesses, and the committee ranks and shortlists. The Secretary does not review beneficiaries. After intake closes, the committee submits one consolidated recommendation with the waiting list, ranking, prior awards and cost. The President approves the full batch or returns some or all for reconsideration with reasons. Returned applicants go back to committee assessment. Replacements require a new batch. No individual award shortcut is available. Fulfilment and the consent-controlled impact report remain separate.

## Prototype configuration

Use BOARD_THRESHOLD_NAIRA in Compose or Governance__BoardThresholdNaira for the standalone API. Set the amount in naira and restart the API. Stakeholders still need to confirm the final amount. The membership registration fee remains independent.

The President can delegate a specific Secretary review to the Assistant Secretary for up to 30 days. The delegation starts immediately and ends on expiry or a stage change. The Secretary retains authority. The first valid decision advances the proposal.

The API checks scheduled releases and review deadlines every 15 seconds while running. Configure Governance__SecretaryHours, Governance__FinanceHours, Governance__PresidentHours and Governance__BoardHours as positive integers. In-app reminders begin within 12 hours of the deadline. Overdue items also notify the President. Refresh the dashboard to see new decisions. See [demo accounts and walkthrough](PROGRAMMES.md).
