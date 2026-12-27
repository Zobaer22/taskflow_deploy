const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 465),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Password reset email
async function sendPasswordResetEmail(to, resetUrl) {
  await transporter.sendMail({
    from: `"Omnixa Task Management" <${process.env.SMTP_USER}>`,
    to,
    subject: 'Reset Your Omnixa Password',
    text: `You requested a password reset. Open this link to reset your password: ${resetUrl}\n\nIf you did not request this, ignore this email.`,
    html: `
      <h2>Password Reset Request</h2>
      <p>We received a request to reset your Omnixa password.</p>
      <p>
        <a href="${resetUrl}"
           style="background:#2563eb;color:white;padding:12px 20px;text-decoration:none;border-radius:6px;">
          Reset Password
        </a>
      </p>
      <p>If you did not request this, you can safely ignore this email.</p>
    `,
  });
}

// Team invitation email
async function sendInvitationEmail(to, inviteUrl, orgName, teamName, teamRole) {
  await transporter.sendMail({
    from: `"Omnixa Task Management" <${process.env.SMTP_USER}>`,
    to,
    subject: `You're invited to join ${orgName} on Omnixa`,
    text: `
You have been invited to join ${orgName} on Omnixa Task Management.

${teamName ? `Team: ${teamName}\n` : ''}
Role: ${teamRole}

Accept your invitation using this link:
${inviteUrl}

If you were not expecting this invitation, you can ignore this email.
    `,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;">
        <h2>You're Invited!</h2>
        <p>You have been invited to join <strong>${orgName}</strong> on Omnixa Task Management.</p>
        ${teamName ? `<p><strong>Team:</strong> ${teamName}</p>` : ''}
        <p><strong>Role:</strong> ${teamRole}</p>
        <p style="margin:30px 0;">
          <a href="${inviteUrl}"
             style="background:#2563eb;color:white;padding:12px 22px;text-decoration:none;border-radius:6px;">
            Accept Invitation
          </a>
        </p>
        <p>If you were not expecting this invitation, you can safely ignore this email.</p>
      </div>
    `,
  });
}

module.exports = {
  sendPasswordResetEmail,
  sendInvitationEmail,
};