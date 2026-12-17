# Milestone 5.2 · Editorial publishing

## Start the demonstration

Restart the Development API with the existing demo officer password configured. Restart the web app or rebuild the Compose services. Database-backed development applies the EditorialContent migration at startup. The memory demo loses its records on restart.

Sign in as Editor with 08000000014 and the existing demo officer password. Open [Content](http://127.0.0.1:3107/admin/content) in the officer menu. Use fictional content only.

## Publish and revise

1. Select **New content**. Choose a section and check whether the audience is public or active members. Each record retains its original section.
2. Enter an English title to save a draft. Complete the English and Hausa titles and text before publishing. Enter the source or approval reference. Events also require a venue and a date on or after today in Kano.
3. Choose **Save draft**. Read the two language previews. Confirm the source, translations and audience, then publish. This is an editor attestation. The portal does not independently verify the source.
4. Check the homepage in both languages or sign in as an active member for a private notice. Public updates appear on the next page load. Publishing a notice does not send SMS, email or WhatsApp messages.
5. Open the record, edit and save again. Compare **Preview** and **Published version**. The previous publication remains visible until the revision is published. A stale write requires a refresh.
6. Choose **Withdraw publication** to remove the live copy and retain the draft. Recent changes records the action and time. The server stores the acting account and version.

## Destinations

| Section | Placement and behaviour |
| --- | --- |
| About YAKSA, Computer Academy, Contact | One record per section. Open the existing row to revise it. Withdrawal restores the original homepage copy. |
| News | Announcements under News & events, newest publication first |
| Event | Upcoming events in date order, hidden after the event day in Kano |
| Executive leadership, Board of Trustees | Separate public sections. Use the office and name in the title and term or biography in the text. These entries grant no system permissions. |
| Public governance notice | Public governance section |
| Members only | Membership page after sign-in. Visitors, applicants without active membership and alumni have no access. |

The approved crest, motto and discovery action stay fixed. Content is plain text. The Academy is informational. Programme funding, selection and publication follow [programme governance](GOVERNANCE.md). Source references, drafts and revision metadata are excluded from the public and member feeds.

## Verification

Use the disposable database commands in [the programme guide](PROGRAMMES.md). The integration suite creates and withdraws test records, including Academy content. Never run it against a shared stakeholder demo. Check the editorial membership boundary with separate active member and alumni sessions.
