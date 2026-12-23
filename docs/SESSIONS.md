# Manual checks and stakeholder sessions

This kit covers the T02 manual checks and the three Milestone 6 stakeholder sessions. Record results in [Acceptance evidence](EVIDENCE.md). Report session findings separately from functional results.

The Hausa prompts below have not been reviewed by a fluent editor. Review them before any session.

## Before each session

1. Reset the demo: run `docker compose down -v`, then start again with `POSTGRES_PASSWORD` and `DEMO_OFFICER_PASSWORD` set. Demo dates count from the reset day.
2. Check that http://127.0.0.1:3107 opens on a phone (about 360 px wide) and on a desktop.
3. Tell participants this is a prototype with fictional data. Ask before taking notes. Do not record faces, screens or personal details unless they agree.
4. One person reads the prompts and does not help. Another takes notes.
5. Allow 10 minutes per task. At 10 minutes, stop and record the task as not completed.

## T02 manual checklist

Check each page in English and Hausa, on a phone and on a desktop.

| Check | How |
| --- | --- |
| Keyboard | Use Tab, Shift+Tab, Enter and Escape only. Every link, button and field is reachable in a sensible order. Nothing traps the focus. Escape closes the content drawer. |
| Visible focus | The focused item always shows an outline. |
| 200% zoom | Set the desktop browser to 200%. Nothing scrolls sideways, and no text is cut off or overlaps. |
| Contrast | Use a contrast checker on body text, buttons, badges and links. Text needs 4.5:1, large text and focus outlines 3:1 (WCAG 2.2 AA). |
| Labels | A screen reader (NVDA or VoiceOver) reads a name for every field and button. |
| Reading order | The screen reader follows the visual order. Headings form a sensible outline. |
| Long Hausa text | Hausa text is not cut off. A fluent reader confirms it reads naturally. |

Results: write Pass, Fail or a note in each cell.

| Page | English, phone | English, desktop | Hausa, phone | Hausa, desktop |
| --- | --- | --- | --- | --- |
| Home `/` | Pending | Pending | Pending | Pending |
| Opportunities `/opportunities` | Pending | Pending | Pending | Pending |
| Opportunity detail | Pending | Pending | Pending | Pending |
| Sign in `/membership` | Pending | Pending | Pending | Pending |
| My applications `/hub` | Pending | Pending | Pending | Pending |
| Officer dashboard `/admin` | Pending | Pending | Pending | Pending |
| Content `/admin/content` | Pending | Pending | Pending | Pending |

## Session 1: a student discovers an opportunity

- **Participant.** A secondary or undergraduate student.
- **Setup.** Phone, signed out, home page in the participant's chosen language.
- **Prompt.** "Find an opportunity for an undergraduate student in Kano. Check who can apply and when it closes."
- **Prompt in Hausa (needs review).** "Nemo dama ga ɗalibin digiri a Kano. Duba waɗanda za su iya nema da ranar rufewa."
- **Success.** They open a suitable listing, such as "Undergraduate study grant", and say who can apply and the closing date without help.
- **Watch for.** Whether they find the discovery action first. How they use search and filters. Whether they switch language. How they read the deadline. What they expect from the provider link.

## Session 2: an officer verifies an applicant

- **Participant.** A registration officer, or someone who will review membership.
- **Setup.** Desktop, signed out at `/membership`. Give them login 08000000001 and the demo password. "Demo New Applicant" (08000000024) is waiting for review.
- **Prompt.** "An applicant is waiting for review. Check their details, then approve them or return the application with a reason."
- **Prompt in Hausa (needs review).** "Akwai mai nema da ke jiran tantancewa. Duba bayanansa, sannan ka amince ko ka mayar da buƙatar tare da dalili."
- **Success.** They open the case, check the details and record a decision with a verification method. A return includes a reason.
- **Watch for.** How they find the queue from the dashboard. Whether the verification methods make sense. How they word a reason. How sure they are that the decision is saved.

## Session 3: an editor corrects an event date

- **Participant.** Whoever will edit public content.
- **Setup.** Desktop, signed out at `/membership`. Give them login 08000000014 and the demo password. "Study skills day" is published for two weeks after the reset day.
- **Prompt.** "The Study skills day has moved one week later. Correct the date on the website."
- **Prompt in Hausa (needs review).** "An ɗage Ranar dabarun karatu da mako ɗaya. Gyara kwanan watan a shafin."
- **Success.** The new date appears on the home page under News & events in both languages.
- **Watch for.** How they find the event. Whether they understand that the published version stays live until they publish again. Whether they use the preview. How they read the verification checkbox. Whether they check the public page afterwards.

## After each task

Ask:

1. What did you expect to happen?
2. Was anything unclear?
3. How sure are you that it worked, from 1 (not sure) to 5 (very sure)?

## Observation sheet

Copy this for each participant and task. Use a role, not a name.

| Item | Notes |
| --- | --- |
| Date | |
| Session | |
| Participant role | |
| Device and language | |
| Completed | Without help / With help / Not completed |
| Time taken | |
| Wrong turns | |
| Confusing words | |
| Quotes | |
| Confidence (1–5) | |
| Main issue and severity | Blocker / Major / Minor |

## Decision log

Record each issue the team decides on.

| Date | Issue | Decision | Owner | Status |
| --- | --- | --- | --- | --- |
| | | | | |
