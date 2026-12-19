import { mock } from 'node:test';
import nodemailer from 'nodemailer';

// Replaces the SMTP transport, so tests never contact a mail server.
export const sendMail = mock.fn(async () => {});
export const createTransport = mock.method(
  nodemailer,
  'createTransport',
  () => ({ sendMail })
);

export function sentEmails() {
  return sendMail.mock.calls
    .filter(({ error }) => !error)
    .map((call) => call.arguments[0]);
}

// The token from the latest email to this address, as the recipient gets it.
export function findToken(email) {
  const latest = sentEmails().findLast(({ to }) => to === email);
  return latest?.text.match(/#token=([0-9a-f]{64})\n/)?.[1];
}

export function failNextEmail(error = new Error('Connection refused')) {
  const implementation = async () => {
    throw error;
  };
  sendMail.mock.mockImplementationOnce(implementation, sendMail.mock.callCount());
}
