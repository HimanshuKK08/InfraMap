function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// Keeps names on one line, so they cannot add their own paragraphs.
function toSingleLine(text) {
  return text.replace(/\s+/g, ' ');
}

function formatDate(date) {
  return `${date.toLocaleString('en-GB', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'UTC',
  })} UTC`;
}

export function buildInvitationEmail({
  organizationName,
  inviterName,
  invitationType,
  acceptUrl,
  expiresAt,
}) {
  const organization = toSingleLine(organizationName);
  const inviter = toSingleLine(inviterName);
  const role =
    invitationType === 'organization_head' ? 'its Organization Head' : 'a member';

  const subject = `You are invited to join ${organization} on InfraMap`;
  const invitation = `${inviter} has invited you to join ${organization} on InfraMap as ${role}.`;
  const purpose =
    'InfraMap is a workspace where organizations manage their engineering projects, teams and people.';
  const expiry = `This invitation expires on ${formatDate(expiresAt)} and can be used once.`;
  const unexpected =
    'If you were not expecting this invitation, you can ignore this email.';

  const text = [
    'InfraMap',
    invitation,
    purpose,
    `Accept the invitation:\n${acceptUrl}`,
    expiry,
    unexpected,
  ].join('\n\n');

  // Email clients support little CSS, so styles are inline and minimal.
  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:24px;background:#f3f4f6;font-family:Arial,sans-serif;color:#1f2937;font-size:16px;line-height:1.5">
    <div style="max-width:520px;margin:0 auto;padding:32px;background:#ffffff;border-radius:8px">
      <p style="margin:0 0 24px;font-size:20px;font-weight:bold">InfraMap</p>
      <p>${escapeHtml(invitation)}</p>
      <p>${purpose}</p>
      <p style="margin:28px 0">
        <a href="${escapeHtml(acceptUrl)}" style="display:inline-block;padding:12px 20px;background:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:6px">Accept invitation</a>
      </p>
      <p style="font-size:14px">If the button does not work, open this link:<br>
        <a href="${escapeHtml(acceptUrl)}" style="color:#1d4ed8;word-break:break-all">${escapeHtml(acceptUrl)}</a>
      </p>
      <p style="font-size:14px">${expiry}</p>
      <p style="font-size:14px;color:#4b5563">${unexpected}</p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}
