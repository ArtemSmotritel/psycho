# TODO

## 1. Remove impression completion from the paper and from the code

Reason: no screen lets a user add or see a completion. Only the backend route and table exist.

### Paper (`paper.md`)

- [ ] Line 428: remove "і враження, яке вже має відповідь" from the delete rule.
- [ ] Line 454: remove the `ImpressionCompletion` entity sentence. Change "Дві допоміжні сутності" to one entity.
- [ ] Line 463: remove `ImpressionCompletion` from the one-to-one relation sentence.
- [ ] Lines 695–703: remove the `impression_completions` paragraph and Table 3.13. Renumber the later tables.
- [ ] Line 884: remove "Враження, яке вже має відповідь, видалити не можна. Відповідь є одноразовою."
- [ ] Line 931: remove "та відповідь клієнта на запит враження (impression completion)".
- [ ] Check the diagrams (class diagram, ER diagram, appendix) for `ImpressionCompletion`.
- [ ] Check the list of tables and the table count in chapter 3.

### Backend (`backend/src/`)

- [ ] `features/attachments/client-routes.ts`: remove `completeSchema` and the `/:attachmentId/complete` route.
- [ ] `features/attachments/services.ts`: remove `completeImpressionForClient` and the `completeImpression` wiring.
- [ ] `features/attachments/repo.ts`: remove `insertImpressionCompletion` and the `LEFT JOIN impression_completions` joins.
- [ ] `features/attachments/models.ts`: remove the `ImpressionCompletion` type and the `completion` fields.
- [ ] `features/attachments/attachment-check.ts`: remove the `completion` parameter and the `ImpressionHasCompletion` delete rule.
- [ ] Add a migration that drops the table `impression_completions`.
- [ ] `test-fixtures/db.ts`: remove `impression_completions` from the table list.
- [ ] Tests: delete `impression-completion-routes.test.ts`. Remove completion cases from `attachment-routes.test.ts`.

### Frontend (`frontend/app/`)

- [ ] `models/attachment.ts`: remove `ImpressionCompletion` and `AttachmentWithCompletion`. Use `Attachment` for impressions.
- [ ] `services/attachment.service.ts`: remove `completion` from the response type. Remove the `ImpressionHasCompletion` error message.
- [ ] `hooks/useCurrentClientAttachment.ts`: remove `completion`.
- [ ] Frontend tests: remove completion data from fixtures.

### Docs

- [ ] Update or remove the notes about "B-9" and impression completion in `docs/`.

### Check

- [ ] Run `bun run typecheck` in `backend/` and `frontend/`.
- [ ] Run the backend and frontend tests.
- [ ] Search the whole repo for `completion`, `impression_completions` and `ImpressionHasCompletion`. Expect no match.


 **H** (package 10, line 374; also 2.6.4 and 3.3.2) The code sends a fourth e-mail type, `rec_created` ("Ваш психолог додав нову рекомендацію"), when a psychologist creates a recommendation (`attachments/services.ts:71` calls `NotificationsService.enqueueRecCreated`; template in `notifications/templates.ts`). The paper never mentions it, not in 2.5.1, 2.6.4, 3.3.2, FR 17 or appendix Л row 17. Add it, or remove the feature. - Remove)


- **M** FR 22 (line 971) "Історія сесій … зберігається". After unlinking, the psychologist cannot read the history through the application: `ensureLinked` rejects the client, and the lists filter on `disconnected_at IS NULL`. The data stays in the database and returns after re-linking. State this.  disconnectedAt doesn't work as intended

## 2. Make the email queue safe against duplicates and short outages

Reason: the sender can send the same email twice, and three failed attempts in three minutes end the email for good. The paper presents the queue as a reliable outbox (section 3.3.2).

### Backend (`backend/src/features/notifications/`)

- [ ] `cron.ts`: add a "tick is running" flag for the sender tick. A new tick skips itself when the last one has not finished. Single-instance deployment makes this enough. Reason: `claimPending` has no lock, so a slow tick (up to 50 sends, `SENDER_BATCH`) lets the next tick send the same rows again.
- [ ] `repo.ts` `markFailed`: move `scheduled_for` to a later time on each failure. Reason: now the row retries on the next tick, so `MAX_ATTEMPTS = 3` ends in about 3 minutes.
- [ ] `definitions.ts` `isStale`: also skip a reminder when the session start time has passed. Reason: `appointmentGone` checks only `started_at`, so a missed session still gets a late "1h" reminder.
- [ ] Tests in `notifications/services.test.ts`: a failed send gets a later `scheduled_for`; a reminder for a session in the past is skipped.

### Paper

- [ ] Read the retry and skip sentences in section 3.3.2 and 2.6.4. Change them only if they contradict the new behavior.

### Out of scope

- The dedup key ignores the session time, so a moved session never gets a second "24h" reminder. This is a design change. Keep it as a known limitation.

## 3. Stop orphan sessions after a client is unlinked

Reason: `ClientsRepo.unlink` only sets `disconnected_at`. Upcoming sessions stay. The psychologist cannot see, edit, delete or start them (`ClientNotLinked`), but they still block the calendar and still send reminder emails.

### Backend (`backend/src/features/`)

- [ ] `appointments/repo.ts` `findOverlapping`: ignore sessions of a client who is not linked to the psychologist (`psychologist_clients.disconnected_at IS NULL`). Reason: a hidden session must not cause `AppointmentConflict`.
- [ ] `notifications/repo.ts` `findSessionReminderCandidates` and `findRecReminderCandidates`: add the same link check. Reason: the psychologist and the former client keep getting reminders for a session that the psychologist cannot manage.
- [ ] Tests: after `unlinkClientFromPsycho`, a new session in the same time slot succeeds; the decision tick enqueues no reminder for the unlinked pair; a re-link restores both.

### Out of scope

- The former client still sees the upcoming session and its Google Meet link. A full fix cancels upcoming sessions on unlink. That changes behavior and may need a paper edit (requirement 22, section 3.6).

## 4. Keep the "done" mark when a client adds a comment

Reason: `AttachmentsRepo.upsertReaction` inserts `done ?? false`. The conflict branch then runs `COALESCE(EXCLUDED.done, recommendation_reactions.done)`. `EXCLUDED.done` is never null, so a comment-only request resets `done` to `false`. The UI sends comment-only requests (`AttachmentDetail.tsx`, `dashboard.tsx`). The reset also makes the `rec_reminder` query treat a finished recommendation as not done.

### Backend (`backend/src/features/attachments/`)

- [ ] `repo.ts` `upsertReaction`: keep the stored `done` in the conflict branch when the request has no `done`. The column is `NOT NULL DEFAULT false`, so the insert cannot use `NULL`. Pass the presence of `done` as a separate value, for example `CASE WHEN ${params.done !== undefined} THEN EXCLUDED.done ELSE recommendation_reactions.done END`. The first insert must still store `false`.
- [ ] Tests in `tests/reactions-routes.test.ts`: mark done, then comment, then expect `done: true`. Comment first, then done, must still pass. A first comment-only request must give `done: false`.

## 5. Make file access depend on the attachment type

Reason: `FilesRepo.findAccessibleByStoredName` grants a file to both participants of the appointment. It ignores the attachment type and the author. A client who has the URL of a file in a private note can download it. The paper (Appendix Г, row 7) says the client has no access to notes.

### Backend (`backend/src/features/files/`)

- [ ] `repo.ts` `findAccessibleByStoredName`: for the client, allow a file only if its attachment is a recommendation, or an impression that the client authored. For the psychologist, keep access to all attachments of the appointment.
- [ ] Tests in `routes.test.ts`: a client gets 404 for a note file and 200 for a recommendation file and for the own impression file. The psychologist gets 200 for all three.

### Out of scope

- The files of an unlinked client stay readable through `attachment_files`. This follows the unlink behavior in section 3.

## 6. Remove the psychologist route that edits a client profile

Reason: `PUT /api/clients/:clientId` lets a linked psychologist change the contact fields and the global `"user".name` of a client. Every other psychologist of that client sees the new name. A code comment already marks the route for deletion. The frontend does not call it.

### Backend (`backend/src/features/clients/`)

- [ ] `routes.ts`: remove the `PUT /:clientId` route and its TODO comment.
- [ ] `services.ts` `updateProfile`: remove the `psychoId` parameter. Only `PUT /me` uses the method after this change.
- [ ] `repo.ts` `findById`: keep the `psychoId` parameter, because the `GET /:clientId` route needs it.
- [ ] Tests in `clients/routes.test.ts`: remove the cases that edit a client as a psychologist. Add one case that expects 404 for `PUT /api/clients/:clientId`.

### Check

- [ ] Search `frontend/` for a call to `PUT /clients/:id`. Expect no match.
- [ ] Check the paper for a sentence that says a psychologist edits a client profile. Change it if it exists.

## 7. Stop the invitation email from carrying injected HTML, and limit invitations

Reason: `templates.ts` `invitation_created` puts `psychoName` into the HTML body with no escaping. A user sets this name freely (`PUT /api/clients/me` takes any string). Any account can switch to the psychologist role and call `POST /api/invitations` with any email address. The app then sends a real email from its own sender, with the attacker's HTML. No rate limit exists.

### Backend (`backend/src/features/`)

- [ ] `notifications/templates.ts`: escape every dynamic value that goes into HTML (`psychoName`, links, and the Meet link in `session_reminder`). Do it once in `render`, so each template gets it.
- [ ] `clients/routes.ts` `updateClientSchema`: add a maximum length to `name`, `username`, `phone`, `telegram` and `instagram`.
- [ ] `invitations/services.ts` `createForPsycho`: limit the number of invitations that one psychologist can create in a day. Return a specific error code, for example `InvitationLimitReached`.
- [ ] Tests: a name with `<a href="…">` is escaped in the rendered html. The invitation above the daily limit returns the error code.

### Out of scope

- A Meet link that is not an `https` Meet URL is a separate issue. It belongs to the validation of `googleMeetLink` in `appointments/routes.ts`.

## 8. Check the link on every psychologist attachment route

Reason: the list, create and update paths call `AppointmentsService.getForPsycho`, which returns `ClientNotLinked` for an unlinked client. The get, delete and reply paths call only `AttachmentCheck.forPsycho`, and that check does not read `psychologist_clients`. The routes in `config/app.ts` have no `onlyLinkedClient`. After an unlink, a psychologist can still read an impression, delete a note or recommendation, and reply to a recommendation, if they know the ids.

### Backend (`backend/src/features/attachments/`)

- [ ] Add the link check in one place. Preferred: extend `AttachmentCheck.forPsycho` so that `run()` also confirms the active link. This covers get, delete, reply and any later route. Do not add a separate call in each service function.
- [ ] Use the same error as the other paths: `BadRequestError` with code `ClientNotLinked`.
- [ ] Tests in `tests/attachment-routes.test.ts` and `tests/reactions-routes.test.ts`: after `unlinkClientFromPsycho`, `GET`, `DELETE` and `PATCH .../reply` return 400 `ClientNotLinked`. After a re-link, they work again.

### Out of scope

- File access after an unlink (`FilesRepo.findAccessibleByStoredName`) follows the unlink behavior in section 3.
