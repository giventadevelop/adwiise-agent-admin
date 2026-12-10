# Event share links (readable event web addresses)

Applies to: Create Event (/admin/events/new) and Edit Event (/admin/events/{id}/edit), field "Share link".

## What it is
Every event has a readable web address on the public site, for example
`https://www.keralacenter.org/events/new-years-eve-celebration-2027`, instead of only
`/events/86`. The last part (`new-years-eve-celebration-2027`) is the event's **share link** (also called the slug).
The Share button on the public site, the event cards on the home page and the Events page all use this readable address.

## What an admin needs to do
- **Normally nothing.** Leave "Share link" blank when you create an event. When you save, it is made from the
  title automatically: lower case, spaces and symbols become dashes, apostrophes are dropped
  ("New Year's Eve 2026" becomes `new-years-eve-2026`).
- If another event of the same website already uses that wording, a number is added (`-2`, `-3`, ...).
- Existing events got a share link made from their title when the feature was switched on. If two old events had the
  same title, the later one got its event number added (for example `weekly-prayer-112`).

## Changing the share link
- You can type your own share link on the event form (Edit Event, field "Share link", right under the title).
  Only letters, numbers and dashes are kept; the field tidies what you type when you leave it.
- Each share link must be unique within the website. If another event already uses it, saving shows an error
  ("Share link ... is already used by another event"). Pick different wording.
- **Changing it breaks links people already shared with the old wording.** Anyone opening the old readable link sees
  "Event not found". Change it only before you start promoting the event, or when you accept that old links stop working.
- Links that use the event number (`/events/86`) always keep working, whatever the share link is.
- Clearing the field and saving makes a new share link from the current title.
- Changing the event title later does NOT change the share link, so shared links stay valid.

## How to share an event
Open the event on the public site and press Share (or copy the address bar). Both give the readable link.

## Notes
- Recurring events: the series' parent event gets the readable link. Occurrences created later may use the event number
  in their link; they still open normally.
- Pages below the event (tickets, checkout, donation) still use the event number in their address; that is expected.
