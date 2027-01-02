import { EmailClient } from '@azure/communication-email'

export interface AssignmentRecipient {
  email: string
  name: string
}

// Names and titles are typed by customers: never place them in HTML as they are
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function makeClient(): EmailClient {
  return new EmailClient(process.env.AZURE_COMMUNICATION_CONNECTION_STRING!)
}

// Sends one email per recipient, awaiting each send to completion. The subject
// is shared; the HTML body is built per-recipient so it can address them by name.
async function sendEmails(
  recipients: AssignmentRecipient[],
  subject: string,
  buildHtml: (name: string) => string
): Promise<void> {
  if (recipients.length === 0) return

  const client = makeClient()

  await Promise.all(
    recipients.map(async ({ email, name }) => {
      const poller = await client.beginSend({
        senderAddress: process.env.ACS_SENDER_ADDRESS!,
        recipients: {
          to: [{ address: email, displayName: name }]
        },
        content: {
          subject,
          html: buildHtml(name)
        }
      })
      await poller.pollUntilDone()
    })
  )
}

export async function sendAssignmentNotification(
  recipients: AssignmentRecipient[],
  templateTitle: string,
  dueDate: string | null,
  baseUrl: string
): Promise<void> {
  const dueDateLine = dueDate
    ? `<p>Due date: ${escapeHtml(new Date(dueDate).toLocaleDateString('en-GB'))}</p>`
    : ''

  const link = `${baseUrl}/customer/documents`

  await sendEmails(
    recipients,
    `New document assigned: ${templateTitle}`,
    (name) => `
            <p>Hi ${escapeHtml(name)},</p>
            <p>A new document has been assigned to you: <strong>${escapeHtml(templateTitle)}</strong></p>
            ${dueDateLine}
            <p><a href="${escapeHtml(link)}">Click here to view your assigned documents</a></p>
          `
  )
}

export async function sendReminderNotification(
  recipients: AssignmentRecipient[],
  templateTitle: string,
  dueDate: string,
  isOverdue: boolean,
  baseUrl: string
): Promise<void> {
  const formattedDate = new Date(dueDate).toLocaleDateString('en-GB')
  const subject = isOverdue
    ? `Overdue: ${templateTitle} was due ${formattedDate}`
    : `Reminder: ${templateTitle} is due ${formattedDate}`

  const urgencyLine = isOverdue
    ? `<p><strong>This document is overdue.</strong> It was due on ${escapeHtml(formattedDate)}.</p>`
    : `<p>This document is due on ${escapeHtml(formattedDate)}.</p>`

  const link = `${baseUrl}/customer/documents`

  await sendEmails(
    recipients,
    subject,
    (name) => `
            <p>Hi ${escapeHtml(name)},</p>
            <p>This is a reminder that you have not yet completed: <strong>${escapeHtml(templateTitle)}</strong></p>
            ${urgencyLine}
            <p><a href="${escapeHtml(link)}">Click here to view your assigned documents</a></p>
          `
  )
}

/** Asks the people who may approve a risk assessment to look at it */
export async function sendApprovalRequest(
  recipients: AssignmentRecipient[],
  title: string,
  submittedByName: string,
  link: string
): Promise<void> {
  await sendEmails(
    recipients,
    `Approval needed: ${title}`,
    (name) => `
            <p>Hi ${escapeHtml(name)},</p>
            <p>${escapeHtml(submittedByName)} has sent <strong>${escapeHtml(title)}</strong> for approval.</p>
            <p>Workers cannot be asked to sign it until someone approves it.</p>
            <p><a href="${escapeHtml(link)}">Check the risk assessment</a></p>
          `
  )
}

/** Tells the assessor why their risk assessment was not approved */
export async function sendApprovalReturned(
  recipient: AssignmentRecipient,
  title: string,
  returnedByName: string,
  comment: string,
  link: string
): Promise<void> {
  await sendEmails(
    [recipient],
    `Changes needed: ${title}`,
    (name) => `
            <p>Hi ${escapeHtml(name)},</p>
            <p>${escapeHtml(returnedByName)} sent back <strong>${escapeHtml(title)}</strong>:</p>
            <p>${escapeHtml(comment)}</p>
            <p><a href="${escapeHtml(link)}">Open the risk assessment</a></p>
          `
  )
}

export async function sendTemplateReviewReminder(
  recipients: AssignmentRecipient[],
  templateTitle: string,
  reviewDueAt: string,
  baseUrl: string,
  reviewPath = '/admin/templates'
): Promise<void> {
  const formattedDate = new Date(reviewDueAt).toLocaleDateString('en-GB')
  const isDue = new Date(reviewDueAt).getTime() <= Date.now()
  const subject = isDue
    ? `Review due today: ${templateTitle}`
    : `Review due ${formattedDate}: ${templateTitle}`

  const link = `${baseUrl}${reviewPath}`

  await sendEmails(
    recipients,
    subject,
    (name) => `
            <p>Hi ${escapeHtml(name)},</p>
            <p>The template <strong>${escapeHtml(templateTitle)}</strong> is due for review on ${escapeHtml(formattedDate)}.</p>
            <p>Publish a new version if it needs changes, or mark it "Reviewed - no changes" to restart the review date.</p>
            <p><a href="${escapeHtml(link)}">Open it in Minato</a></p>
          `
  )
}

export async function sendSignUpLink(
  recipient: AssignmentRecipient,
  link: string
): Promise<void> {
  await sendEmails(
    [recipient],
    'Finish setting up your Minato account',
    (name) => `
            <p>Hi ${escapeHtml(name)},</p>
            <p><a href="${escapeHtml(link)}">Set your password</a> to finish setting up your account.</p>
            <p>This link expires in 7 days. If you did not sign up, you can ignore this email and nothing will happen.</p>
          `
  )
}

// Sent instead of an on-screen message, which would tell anyone who asks
// whether an address has an account
export async function sendAlreadyRegistered(
  recipient: AssignmentRecipient,
  baseUrl: string
): Promise<void> {
  await sendEmails(
    [recipient],
    'You already have a Minato account',
    (name) => `
            <p>Hi ${escapeHtml(name)},</p>
            <p>Someone tried to sign up to Minato with this email address, which already has an account.</p>
            <p>If this was you, <a href="${escapeHtml(baseUrl)}/auth/signin">sign in</a> or <a href="${escapeHtml(baseUrl)}/auth/forgot-password">reset your password</a>. If not, you can ignore this email.</p>
          `
  )
}

export async function sendUserInvitation(
  recipient: AssignmentRecipient,
  companyName: string,
  link: string
): Promise<void> {
  await sendEmails(
    [recipient],
    'Set your password for Minato',
    (name) => `
            <p>Hi ${escapeHtml(name)},</p>
            <p>You have been added to <strong>${escapeHtml(companyName)}</strong> on Minato.</p>
            <p><a href="${escapeHtml(link)}">Set your password</a></p>
            <p>This link expires in 7 days. If it has expired, ask your company admin to send it again.</p>
          `
  )
}
