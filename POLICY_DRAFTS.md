# AFTR.HYD policy drafts for approval

**Internal review copy.** This file is outside the Next.js routes. The business owner and legal reviewer should approve a named version and effective date before publishing it. Bracketed fields require verified information. These drafts describe the reviewed code and intended deployment only where indicated.

## Privacy notice

### Who handles your information

AFTR.HYD is operated by [registered entity and registered address]. To reach the AFTR team, use the website’s Contact page or the published support mailbox. The source default is info@gokhush.com. [Confirm mailbox ownership and monitoring, and provide the grievance contact, contact hours and escalation route.]

### Information and purposes

| Where information is collected | What it is used for |
| --- | --- |
| Email sign-in | We use your email to send a one-time code and verify access to your account. AFTR stores the challenge and session token in hashed form. The account records verification and sign-in dates. |
| Profile, checkout, cart and tickets | We use your name, sign-in email, phone, selected tickets, coupon, acceptance of event terms, payment reference and booking or check-in status to manage the booking, recover saved checkout, provide entry and answer support questions. Your account profile can include an optional name and phone number. |
| Dining and café offers | We use account details, venue, date, time, party size and booking or redemption status to handle requests and passes. When a dining payment is due, we also use the amount and payment reference. |
| Enquiries and updates | We use your submitted details and message to respond. If you opt in to updates, we record your email, the source, the date and the version of the opt-in wording. We record withdrawal when requested. |
| Service operations | We use request and session information to secure the service, control abuse and diagnose failures. Organizer reminder records can contain recipient emails, message content and delivery status. Trusted organizers may upload attachments for reminders. |

### How information is shared

AFTR uses its hosting service and PostgreSQL database to run the website. Its SMTP provider receives delivery details and the contents of sign-in, ticket and reminder emails. Razorpay receives order and payment details and, where the checkout or dining link requires it, your name and contact details. AFTR receives payment status and references. You enter card or UPI credentials on Razorpay’s payment interface. AFTR’s checkout code does not accept those credentials directly.

Supabase Storage hosts some event artwork and organizer reminder attachments. External image servers receive ordinary network information such as your IP when your browser loads their images. Links to maps, Instagram, or organizer sites take you to those providers. Authorized AFTR organizers and check-in staff can see booking information needed for their work. [Confirm which venue and event partners receive data, the hosting and processor list, storage countries, cross-border safeguards, and applicable processing grounds.]

### Retention and choices

Sign-in codes expire after five minutes. Session cookies are valid for up to seven days for customers and eight hours for organizers. Closing the browser tab normally clears tab-scoped checkout data. Signing out ends the current account session. **Sign out all devices** revokes customer sessions across devices.

Booking, checkout, support, newsletter and reminder records follow AFTR’s retention schedule. [Approve actual periods for each category, backups, fraud and dispute records, tax records and legal holds. Confirm when scheduled pruning runs. Do not infer retention periods from session expiry.]

You can correct editable details and download your account data in **Account**. You can turn off newsletter updates in **Account → Browsing preferences** or contact the AFTR team. To request access, correction, deletion, withdrawal or grievance review, use [approved channel and timelines]. We may ask you to verify your identity. [Define lawful retention exceptions, how deletion is handled in backups and external providers, the escalation route, and the applicable treatment of minors.]

## Terms of use and ticketing

**Version and effective date** [approved version and effective date].

AFTR.HYD helps people discover events and venues, book tickets and request dining reservations. [Confirm who sells each ticket, who collects the payment and issues invoices, who contracts with the customer, and who handles disputes.]

Use a valid email and accurate attendee details. Keep sign-in codes and tickets private. Use the service lawfully. Do not copy or resell tickets without permission, interfere with the service, or use it to bypass purchase or venue limits. [Approve account restriction, notice, review and reinstatement procedures.]

Review the event details, ticket quantity, entry rules, applicable fees and published cancellation conditions before paying. Checkout shows the complete payable amount and checks current availability. Saving a selection does not reserve tickets. A booking is confirmed when AFTR issues the ticket or confirms the dining booking. Treat an unresolved payment as pending and contact support with your payment reference if the booking does not appear.

AFTR and its licensors retain rights in their original material. The organizer is responsible for providing permissions for material it supplies. A booking lets you use the pass for the stated event under its entry conditions. [Approve terms on publicity, trademarks, assignment and transfer.]

Nothing in these terms limits consumer protections that apply under law. [Approve jurisdiction, dispute resolution and grievance handling after confirming the business and seller roles.]

## Cookie and browser storage notice

| Technology | Classification and purpose | Duration and control |
| --- | --- | --- |
| `aftr-customer-session` | Essential to signed-in access. HTTP-only session identifier. | Up to seven days. Use Sign out or Sign out all devices. |
| `aftr-admin` | Essential to organizer access. HTTP-only signed session. | Up to eight hours. Organizer sign-out clears this browser’s cookie. |
| `aftr-neighborhood` | Functional preference. Remembers the area you choose for events and cafés. | Up to 180 days. Choose **All Hyderabad** to clear it. |
| `checkout_tickets` and `checkout_attempt` | Essential to moving the chosen tickets to checkout and retrying the same booking. | Session storage in the tab. Confirmation clears the current selection. |
| `checkout_confirmation:…` | Essential payment recovery for a verified account in the current tab. | Session storage until confirmation or tab close. The current code scopes the recovery entry to the event and customer. |
| `success_qrcodes` and `success_tickets` | Legacy ticket view reads session storage used by older checkout implementations. | Tab session. No current write path found in the reviewed source. |
| Razorpay Checkout | External payment functionality. The browser requests its script when a paid checkout is started. | [Confirm Razorpay’s checkout storage and duration in the test and live merchant configurations. Link its approved notice.] |

The reviewed application has no first-party analytics, advertising pixels or session recording installed. If AFTR introduces optional tools, it should disclose them, classify them and require applicable opt-in before loading them. Provide an accessible way to change the choice. [Confirm deployed tags, proxy, CDN and processor-side storage before publishing.]

## Refund, cancellation and rescheduling

If you need to cancel a booking, an event changes, or you were charged and cannot see a ticket, contact AFTR using the support details shown with the booking. Include your booking or payment reference and the email used at checkout.

For each event, AFTR should show these details before payment.

- The seller or organizer responsible for the booking and any approved event-specific cancellation deadline.
- What happens when the customer cancels, the organizer cancels, or the date changes.
- Which fees are included in a refund and what the customer must do to request it.
- The approved time to review a request, when a refund is initiated, and the method used to return the payment.

[Insert approved rules for missed events, rescheduling, consumer remedies, fees, timelines and the party that executes refunds.] Where the law provides a remedy, these conditions do not remove it. AFTR currently needs an operator to reconcile captured payments that could not be booked. Do not promise automatic refunds or specific bank processing times until the policy and operating procedure support them.

## Approval handoff

Record the legal entity, registration and tax details as applicable, authorized policy sign-off, date, public version and owner. Publish the approved notices via the site footer and relevant forms. Preserve the wording displayed at the time of any new acceptance. Agree on newsletter verification, access and erasure workflows, protection of minors, refund responsibility, processor terms and retention rules before publishing.
