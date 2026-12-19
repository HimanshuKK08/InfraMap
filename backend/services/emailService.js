import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import AppError from '../utils/AppError.js';

let transport;

// Created on first use and then reused.
function getTransport() {
  transport ??= nodemailer.createTransport({
    host: env.smtpHost,
    port: Number(env.smtpPort),
    secure: env.smtpSecure === 'true',
    // Never send the password over an unencrypted connection.
    requireTLS: env.smtpSecure !== 'true' && Boolean(env.smtpUser),
    auth: env.smtpUser
      ? { user: env.smtpUser, pass: env.smtpPassword }
      : undefined,
    // The API request waits for delivery, so do not wait for minutes.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return transport;
}

export function isEmailConfigured() {
  return Boolean(env.smtpHost);
}

export function requireEmailConfigured() {
  if (!isEmailConfigured()) {
    throw new AppError(503, 'Email delivery is not configured on this server');
  }
}

export async function sendEmail({ to, subject, text, html }) {
  requireEmailConfigured();
  try {
    await getTransport().sendMail({
      from: { name: env.emailFromName, address: env.emailFromAddress },
      to,
      subject,
      text,
      html,
    });
  } catch (error) {
    // Codes only: the full error can contain addresses and server replies.
    const codes = [error.code ?? error.name, error.responseCode];
    console.error(`Email delivery failed: ${codes.filter(Boolean).join(' ')}`);
    throw new AppError(502, 'The email could not be sent. Please try again');
  }
}
