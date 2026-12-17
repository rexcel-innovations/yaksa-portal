# Milestone 4.5 · Opportunity applications and alumni services

The [Milestone 4.5 governance rules](GOVERNANCE.md) supersede earlier publication and individual beneficiary approval instructions.

The 17 December 2026 decisions extend the earlier product requirements. The role assignments and approval process are prototype assumptions for stakeholder review. Use fictional applicants, evidence and awards only.

## Demonstration

Start both services using the [membership setup](MEMBERSHIP.md). Use the same development password for the staff accounts in a fresh demo database. The password bootstrap only creates missing accounts. Use separate browser profiles or sign out between roles. Sign in at /membership. Officers land at /admin. Use **My profile** to sign out. Students and members continue through /hub.

| Demo login | Role | Action |
| --- | --- | --- |
| 08000000001 or 08000000002 | Registration officer | Assist offline applicants, screen applications, record fulfilment |
| 08000000003 | Academic director | Propose education programmes, assess and score |
| 08000000004 | Committee | Shortlist, waitlist or decline |
| 08000000005 | President | Approve programmes and consolidated shortlists, schedule publication, delegate Secretary review |
| 08000000006 | Trustee | Record Board resolutions above the threshold and view the anonymised register |
| 08000000007 | Secretary General | Recommend approval or rejection, or return |
| 08000000008 | Financial Secretary | Confirm positive programme budgets or return |
| 08000000009 | Assistant Secretary | Review during a delegated period |
| 08000000010 | Welfare Officer | Propose assistance and welfare programmes |
| 08000000011 | Sports Director | Propose sport programmes |
| 08000000012 | Social Director | Propose social and community projects |
| 08000000013 | Public Relations Officer | Propose awareness campaigns |
| 08000000014 | Editor | Manage [public content and member notices](CONTENT.md) |
| 08000000015 | Access Administrator | Manage [appointments, permissions and audit records](PERMISSIONS.md) |

### A JAMB sponsorship from proposal to delivery

1. Sign in as Academic Director. In **Programmes → New proposal**, choose exam sponsorship, a provider, a future Kano deadline, two applications and one award. Set the estimated value to ₦25,000. Choose a selection basis and describe how the committee will assess it. Add a choice field with JAMB|NECO, a number field and an optional document. Enter the objective, opening date and delivery date. Save the draft and submit it under **Approvals**. Ordinary accounts use **Offer support** to express interest.
2. Open [Approvals](http://127.0.0.1:3107/admin/approvals) in each officer session. Refresh after each handoff. Verify the provider and terms as Secretary General, recommend approval, then confirm the budget as Financial Secretary. As President, approve for immediate release or schedule a time in Kano. To test Board review, repeat with a gross value above ₦500,000. Sign in as Trustee and record the physical meeting minutes reference before publication.
3. As an applicant, open **Programmes**, save the opportunity and submit. A second submission returns the existing reference. A registration officer can record a paper application with an applicant’s permission. Use the correct phone number. Registered applicants are linked by normalised mobile. Only public programmes allow unregistered offline applicants. No offline device synchronisation is implied.
4. In **Applications**, filter by programme, institution or study level. The registration officer screens, the academic director records a score from 0 to 100, and the committee shortlists one applicant and waitlists another. After intake closes, the committee sends its recommendation under **Approvals**. The President approves the entire shortlist there or returns some or all candidates with reasons. Each stage requires a reason. A stale decision must reload before retrying.
5. Withdraw the selected application before fulfilment and have the committee submit the waitlisted replacement for another presidential decision. The previous award remains cancelled. Under **Beneficiaries**, the officer records a private evidence reference. This records delivery, without transferring funds. The proposing department can see allocated places and delivered value under **Programmes**.
6. Open /hub?view=impact while signed out. Totals exclude cancelled awards and the amount includes only fulfilled awards. No names appear. A fulfilled reference requires explicit consent and a separate presidential decision to appear. Revocation removes it. The reference is not an authentication credential.
7. The in-app inbox reflects submissions, programme decisions, review outcomes and mentoring. Activity records include the intended recipient and can feed future channel adapters. No SMS, email or WhatsApp messages are sent.

## Rules

- Categories cover scholarship, financial assistance, WAEC/NECO/JAMB, admission assistance, digital training, vocational skills, internships, fellowships, jobs, mentoring, competitions and community projects.
- Sponsors can represent YAKSA, organisations, philanthropists, alumni or community members. Sponsorship amounts are programme estimates. The prototype has no payment processing.
- Public hosted online forms require sign-in. Membership and alumni restrictions use the approved account record. Study level, ward and gender use that record when available. Other applicants self-declare, subject to officer screening. External providers manage their own submissions and limits. The portal hands off to HTTPS destinations or a simulation without issuing a receipt.
- Internal intake counts all recorded submissions, including withdrawals, and closes at the next Kano midnight after the deadline or on reaching the intake limit. Award places count active selections. A person may be allowed, barred after any prior non-cancelled YAKSA award, or subject to a waiting period, according to the receiving programme.
- First-come ordering uses submission time. Merit, need, combined and committee criteria use a human assessment score with reasons. Ranking is advisory. No algorithm selects a recipient.
- Application attachments support compressed images and PDFs up to 500 KB for PDFs. This prototype validates format and size only. Real deployment needs file scanning, controlled storage and retention. A fulfilment evidence reference is a text record.
- Alumni keep application history. After a registration officer confirms graduation, use **Alumni & mentoring** to set a professional profile. Directory membership defaults to private. Opting in shares only the chosen directory fields with approved students and alumni. Employment status is a separate opt-in. A student may request one introduction per mentor. Replies and requests are private. No phone or email is automatically shared.

## Verification and limitations

Run the following against a disposable Development database with demo accounts enabled and DEMO_OFFICER_PASSWORD exported. This writes fictional data.

```sh
dotnet run --project tests/MembershipChecks
YAKSA_TEST_URL=http://127.0.0.1:3107 node tests/programmes.mjs
cd apps/web
node --test tests/render.cjs
npm run build
```

The service uses EF Core transactions with PostgreSQL advisory locks per programme and a separate award-history lock for restricted repeats. The memory store uses a process-local guard. Test against PostgreSQL before deployment. The migration adds Programmes, Entries, Awards, Bookmarks, Activities, Graduates and Introductions. Assigned reviewers have programme-specific scope. Other operational roles remain association-wide by stage. Delegation beyond the Secretary’s review, guardian safeguards for live mentoring, notification delivery and formal data governance remain production work. English and Hausa labels are provided, with some administrative terms and sponsor-supplied content still requiring translation.
