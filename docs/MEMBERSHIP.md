# Membership prototype · 17 December 2026

This document supersedes the original no-upload assumption in PRODUCT.md. The demonstration uses fictional records. No historical register is imported.

## Try the workflow

For local development, choose a temporary password of at least 12 characters. In zsh, run the following from the repository root before starting the API. Input is hidden.

```sh
read -rs 'Demo__OfficerPassword?Demo officer password: '
export Demo__OfficerPassword
export DEMO_OFFICER_PASSWORD="$Demo__OfficerPassword"
export ASPNETCORE_ENVIRONMENT=Development
dotnet run --project apps/api -- --urls http://127.0.0.1:5157
```

For Compose, use the same exports with the database password from the README and run docker compose up --build instead of dotnet run. Two local officers are created only in Development with this password set. Their logins are 08000000001 and 08000000002. For an existing PostgreSQL volume the original passwords remain in effect. Neither account can be registered publicly. Never reuse a real password.

1. Visit /membership and create a fictional student account. Use a unique Nigerian mobile number and optionally an email. Save the single-use recovery code privately. Password reset replaces it.
2. Enter school and personal details. For an applicant under 18 the form requires the guardian’s name, mobile number and consent. One login manages one student. Guardian identity and control of phone/email are not independently verified.
3. Choose primary, secondary, Islamiyya or Qur’anic, tertiary, postgraduate or vocational education. Programme, anticipated graduation year and student number are optional. A passport photograph and student ID image are optional. The browser resizes JPEG, PNG or WebP files up to 5 MB and converts them to JPEG. Images are stored with the prototype record. Do not use actual identity documents.
4. Open a separate private browser session and sign in as a registration officer. Choose **Membership** in the officer workspace, search by phone and select **Open**. Verify identity, Yakasai origin, enrolment and guardian involvement as appropriate. Record the verification method. Document-only review requires evidence. Request a correction and give a reason, then resubmit from the student account.
5. Approve once. Refresh student status and download the PDF. The number uses the year of admission to YAKSA in Kano time and a global sequence padded to five digits. Reverification retains that number and replaces the QR token. A pending update leaves the previous approved card in force.
6. The public QR link reveals active or alumni status and the last four digits only. It does not authenticate the person holding the card. A localhost URL works on the same device only. Cross-device scanning needs an accessible origin.
7. Review is due yearly in the prototype. This reminder never automatically terminates rights. Only an officer can confirm graduation with a reason. Alumni keep login and card history through the current record, with student-only notices disabled.
8. For a decline test, use another applicant. The applicant sees the officer’s reason. Declined applications are terminal in this prototype.

## Configuration and limits

- Membership__RegistrationFeeNaira accepts a nonnegative amount or remains unset. Compose maps REGISTRATION_FEE_NAIRA. No billing, payment or approval dependency is enabled. Dues remain separate.
- The API uses ASP.NET Core Identity, a cookie, antiforgery tokens and a development-only officer bootstrap. Real notification delivery, contact verification, guardian verification, shared family numbers and live records require further work. Active student notices are protected by the server. See [Milestone 4](PROGRAMMES.md) for hosted applications, provider handoff and additional staff accounts.
- PostgreSQL is the only store. Each review is one EF Core SaveChanges transaction with a version check. The backend checks run concurrent and stale-read decisions against PostgreSQL in separate sessions.
- Run dotnet run --project tests/MembershipChecks with YAKSA_TEST_DB set to a local PostgreSQL server for workflow and HTTP pipeline checks. Each run uses its own temporary database. Run npm run build and node --test tests/render.cjs in apps/web. The tests generate temporary credentials without printing them.
