# Access rules

The [Milestone 4.5 governance rules](GOVERNANCE.md) supersede earlier publication and individual beneficiary approval instructions.

An account has a membership state and may hold additional time-limited staff grants. Check both on the server for every protected request. Deny anything not explicitly allowed. Public discovery is available to everyone.

| Actor | Allowed | Limits |
| --- | --- | --- |
| Visitor | Read published public content and follow open provider links | No personal records or hosted submissions |
| Account holder or pending applicant | Manage own application, submit open hosted forms, read own receipts | No member notices or restricted applications |
| Active member | Account actions plus member notices and restricted opportunities | No other member’s record |
| Alumni account | Public account functions and personal history | No active student rights |
| Registration officer | Inspect submitted membership cases, return, approve or decline, record authorised demo graduation, screen applications and record delivery | No self-review, role grants or award selection |
| Editor | Draft, preview, publish and withdraw editorial content, post approved notices | No programme publication, private applications or eligibility evidence |
| Assigned reviewer | Read and decide hosted submissions for assigned opportunities | No self-review, unrelated submissions or membership approvals |
| Access administrator | Grant and revoke authorised roles, assign reviewers, inspect access audit metadata | No self-grant or implicit access to application contents |

## Enforcement

- Use the authenticated user identifier for personal reads. Scope staff queries before pagination, counts and detail lookups. Never rely on hidden buttons.
- Check current membership and grant validity at action time. Revocation takes effect on the next protected request. Recheck self-review even when roles overlap.
- Bootstrap the first administrator through a controlled deployment step. Require an authorising reference for every staff grant. Log actor, target, time and outcome. Never log application narratives or credentials.
- Public cards may describe restricted opportunities. Exclude protected provider URLs from public responses, HTML and metadata. Member-only notices are private in their entirety.
- In the prototype use distinct fictional accounts for each role. A constitutional office by itself grants no software permission.

## Milestone 5.3 · Officer access

For a local demonstration, restart the Development API with the existing demo password configured and restart the web service. The API applies the OfficerAccess migration to a configured PostgreSQL database. The memory demo resets all records on a process restart.

Sign in as **Access Administrator** using 08000000015 and the existing demo officer password. Use fictional accounts, phone numbers and references only.

| Workspace | Procedure |
| --- | --- |
| [Appointments](http://127.0.0.1:3107/admin/appointments) | Record a registered account, office title, term and authorising reference. Ending the term keeps the historical record. |
| [Permissions](http://127.0.0.1:3107/admin/access) | Choose a role, read the permission summary and enter an authorising reference. An Assigned Reviewer also needs a published hosted programme. Open a row to revoke it with a separate removal reference. |
| [Audit log](http://127.0.0.1:3107/admin/audit) | Search by actor ID, action, target ID, request ID or outcome. Expand an event to inspect its metadata. Results appear in pages of 50. |

### Operating assumptions for stakeholder review

- An office appointment, a public leadership biography and a permission grant are independent records. When an officer leaves, end the appointment and revoke their grants separately. Match the dates when the same authority covers both. A grant does not establish student membership or alumni rights.
- Times use Kano time in the forms. Leave the start empty for immediate effect. A grant includes its start instant and excludes its required end instant. Scheduled grants can be cancelled. Expiry and revocation take effect on the next protected request. Previously loaded data can remain on screen until refresh.
- The prototype allows one concurrent staff role per account. Assigned Reviewers may hold simultaneous assignments for different programmes. They assess or decline screened applications within scope. They cannot review their own applications or assess a programme they own. The existing association-wide Academic Director assessment responsibility continues.
- Roles are predefined permission bundles. A change of role requires a new grant. Administrators cannot grant, appoint or revoke themselves. Establish a successor before the last administrator’s term ends.
- The President can end a temporary Secretary delegation under Approvals. The existing maximum is 30 days. Delegation only works while the acting officer has a current Assistant Secretary grant.
- The audit log records access decisions, membership reviews, programme transitions, application decisions, content changes and rejected API requests. It excludes credentials, request bodies, decision comments and student profiles. Authority references stay in the restricted registers. No application endpoint edits or deletes audit events. Production retention and tamper protection need stakeholder review.

### Bootstrap and continuity

Development uses the reserved demo accounts. On initial setup, demo grants run for one year. A persistent database keeps their original expiry and revocation when the API starts again. Identity roles alone never confer portal access.

For an environment without demo credentials, provision an existing verified account through the controlled deployment process. Set Access__BootstrapAccountId to its internal account ID, Access__BootstrapReference to the authorising record and Access__BootstrapUntil to an ISO 8601 timestamp with offset. Start one API instance for initial setup. Remove the bootstrap settings after verifying the first grant. Bootstrap runs only if no administrator grant has ever existed. A lost final administrator requires a controlled recovery procedure before production use.

### Verification

Use two separate browser profiles. Grant an ordinary test account Editor access, open Content and revoke the grant from the administrator session. The next save must fail. The account should still be signed in for personal use. Repeat with an Assigned Reviewer and two hosted programmes. Check the unassigned programme is absent and a direct decision fails. Search the audit log for 403 and the account ID separately. Run the disposable programme suite and membership checks described in [PROGRAMMES.md](PROGRAMMES.md).
