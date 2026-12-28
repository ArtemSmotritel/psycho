import { google } from 'googleapis'
import { db } from 'config/db'
import { log } from 'utils/logger'
import { auth } from 'utils/auth'

// Module-level constant — reused across requests; auth is passed per-request
const calendar = google.calendar('v3')

async function getAuthenticatedOAuth2Client(
    psychoId: string,
): Promise<InstanceType<typeof google.auth.OAuth2> | null> {
    const [account] = await db`
        SELECT "scope"
        FROM account
        WHERE "userId" = ${psychoId}
          AND "providerId" = 'google'
        LIMIT 1
    `

    if (!account) return null

    // Defensive: if user hasn't granted calendar scope yet, skip the API call
    if (!account.scope?.includes('calendar')) {
        log.warn('[GoogleMeet] User has not granted calendar scope', { psychoId })
        return null
    }

    // Better Auth decrypts the stored token and refreshes it when it is
    // near expiry, writing the new token back in encrypted form.
    let accessToken: string
    try {
        const tokens = await auth.api.getAccessToken({
            body: { providerId: 'google', userId: psychoId },
        })
        accessToken = tokens.accessToken
    } catch (err) {
        log.warn('[GoogleMeet] Failed to get Google access token', { psychoId, err })
        return null
    }

    const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
    )
    oauth2Client.setCredentials({ access_token: accessToken })

    return oauth2Client
}

export async function generateGoogleMeetLink(
    psychoId: string,
    clientId: string,
    startTime: string,
    endTime: string,
): Promise<{ link: string | null; eventId: string | null }> {
    try {
        const oauth2Client = await getAuthenticatedOAuth2Client(psychoId)
        if (!oauth2Client) return { link: null, eventId: null }

        // Fetch client email to invite them to the Calendar event
        const [clientUser] = await db`SELECT email FROM "user" WHERE id = ${clientId}`
        const attendees = clientUser?.email ? [{ email: clientUser.email }] : []

        const event = await calendar.events.insert({
            auth: oauth2Client,
            calendarId: 'primary',
            conferenceDataVersion: 1,
            requestBody: {
                summary: 'Сесія психологічної підтримки',
                start: { dateTime: startTime, timeZone: 'UTC' },
                end: { dateTime: endTime, timeZone: 'UTC' },
                attendees,
                conferenceData: {
                    createRequest: {
                        requestId: crypto.randomUUID(),
                        conferenceSolutionKey: { type: 'hangoutsMeet' },
                    },
                },
            },
        })

        const link =
            event.data.conferenceData?.entryPoints?.find((ep) => ep.entryPointType === 'video')
                ?.uri ?? null
        const eventId = event.data.id ?? null
        return { link, eventId }
    } catch (err) {
        log.warn('[GoogleMeet] Failed to generate Meet link', { psychoId, err })
        return { link: null, eventId: null }
    }
}

export async function deleteGoogleCalendarEvent(
    psychoId: string,
    eventId: string,
): Promise<boolean> {
    try {
        const oauth2Client = await getAuthenticatedOAuth2Client(psychoId)
        if (!oauth2Client) return false

        await calendar.events.delete({
            auth: oauth2Client,
            calendarId: 'primary',
            eventId,
            sendUpdates: 'all',
        })

        return true
    } catch (err) {
        const code = (err as { code?: number })?.code
        if (code === 404 || code === 410) {
            // Event already gone on Google's side — treat as success.
            return true
        }
        log.warn('[GoogleMeet] Failed to delete Google Calendar event', {
            psychoId,
            eventId,
            err,
        })
        return false
    }
}

export async function rescheduleGoogleCalendarEvent(
    psychoId: string,
    eventId: string,
    startTime: string,
    endTime: string,
): Promise<boolean> {
    try {
        const oauth2Client = await getAuthenticatedOAuth2Client(psychoId)
        if (!oauth2Client) return false

        await calendar.events.patch({
            auth: oauth2Client,
            calendarId: 'primary',
            eventId,
            requestBody: {
                start: { dateTime: startTime, timeZone: 'UTC' },
                end: { dateTime: endTime, timeZone: 'UTC' },
            },
        })

        return true
    } catch (err) {
        log.warn('[GoogleMeet] Failed to reschedule Google Calendar event', {
            psychoId,
            eventId,
            err,
        })
        return false
    }
}
