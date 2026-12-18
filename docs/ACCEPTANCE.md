# Prototype acceptance tests

The [Milestone 4.5 governance rules](GOVERNANCE.md) supersede earlier publication and individual beneficiary approval instructions.

Evidence for each case is recorded in [Acceptance evidence](EVIDENCE.md). Run API integration cases against PostgreSQL with independent sessions for races. Use browser automation for journeys and manual checks for keyboard, reading order and translation quality. Record the commit, fixture, device, expected and observed result for failures.

| Test | Requirement | Action and expected result |
| --- | --- | --- |
| T01 | P1, P9 | Open a fresh session at 360px and 1440px. English appears first. Verify the crest, complete home sequence, discovery link and absence of a Zumunta link. Switch to Hausa and refresh. Preserve language and route. |
| T02 | P1, P2 | Navigate by keyboard and at 200% zoom. Check visible focus, contrast, labels, long Hausa text and no horizontal page overflow. The discovery action opens the directory. |
| T03 | P2, P3 | Combine a provider query, study level and type. Reopen the URL and compare results. Clear a zero-result search. Drafts and withdrawn items never appear. Order open results by closing time. |
| T04 | P3, P4 | Follow a public provider link as a guest. Verify the destination and absence of a hosted receipt. Inspect restricted pages and responses for concealed URLs. Verify a member can access the restricted link. |
| T05 | P5, P6 | Register, apply, receive a correction request and resubmit. Keep one case and its review history. No fee, billing record or payment dependency appears. |
| T06 | P5, P7 | Simultaneously approve the same case from two officer sessions. Expect one approval, one stale response, one member number and one successful approval audit entry. Repeat with conflicting decisions. |
| T07 | P5, P9 | Decline with a reason. Only the owner and authorised officers can read it. A pending or declined user cannot fetch a member notice directly. |
| T08 | P4, P6 | Try public hosted submission as guest, then sign in and return. Submit twice concurrently. Confirm a single stored application and matching receipt references. Repeat a member-only submission as a non-member and expect denial. |
| T09 | P3, P4 | Test immediately before, exactly at and after closing with separate accounts. Only the first succeeds. Withdraw a listing while a form is open. Reject a new submission and preserve earlier receipts. |
| T10 | P6, P8 | Transition a fictional member to alumni with recorded authority. Keep the login and personal history. Deny student-only requests within the existing session. |
| T11 | P7, P9 | Publish a draft with missing criteria or unsafe destination and expect validation errors. Correct it and publish. Confirm the listing appears. Update Academy copy, an event and a member notice. Verify visibility separately. |
| T12 | P6, P7 | An assigned reviewer records a decision. Reject unassigned, self-review and stale requests. Only the applicant sees the decision in their personal dashboard. |
| T13 | P7 | Attempt self-grant and cross-account reads. Revoke an editor grant during a session. Deny the next write. Inspect logs for actor and outcome without private form values. |
| T14 | P1–P9 | Rebuild a clean demo environment, restore a backup into an isolated database and compare sample case counts and receipt references. Repeat the core journeys on phone and desktop. |

## Exit criteria

All fourteen cases must pass before accepting the prototype. Report usability results separately from functional correctness. Record open policy questions in the [decision table](../README.md) and distinguish sample data from approved content at the demonstration.
