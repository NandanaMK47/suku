const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS
  }
});

async function send(to, subject, html) {
  await transporter.sendMail({
    from: `"StudySync" <${process.env.GMAIL_USER}>`,
    to,
    subject,
    html
  });
}

const sendOtpEmail = (email, name, otp) =>
  send(email, `${otp} — Your StudySync verification code`, `
    <div style="font-family:'Segoe UI',sans-serif;max-width:480px;margin:auto;background:#0f0f1a;color:#e2e8f0;border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:36px;text-align:center;">
        <div style="font-size:36px;margin-bottom:8px;">📚</div>
        <h1 style="margin:0;font-size:24px;color:white;font-family:Georgia,serif;">StudySync</h1>
        <p style="margin:6px 0 0;color:rgba(255,255,255,0.75);font-size:13px;">Email Verification</p>
      </div>
      <div style="padding:40px;">
        <h2 style="color:#a5b4fc;margin:0 0 10px;font-family:Georgia,serif;">Hi ${name}! 👋</h2>
        <p style="color:#94a3b8;line-height:1.7;margin:0 0 28px;">Use the code below to verify your email. Expires in <strong style="color:#e2e8f0;">10 minutes</strong>.</p>
        <div style="background:#1a1a2e;border:2px dashed rgba(99,102,241,0.4);border-radius:14px;padding:28px;text-align:center;margin:0 0 28px;">
          <div style="font-size:44px;font-weight:800;letter-spacing:14px;color:#818cf8;font-family:monospace;">${otp}</div>
          <div style="font-size:12px;color:#64748b;margin-top:10px;">Enter this on the StudySync registration page</div>
        </div>
        <div style="background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.25);border-radius:8px;padding:14px;">
          <p style="color:#fcd34d;font-size:13px;margin:0;">⚠️ Never share this code with anyone.</p>
        </div>
      </div>
    </div>
  `);

const sendResetOtpEmail = (email, name, otp) =>
  send(email, `${otp} — StudySync password reset code`, `
    <div style="font-family:'Segoe UI',sans-serif;max-width:480px;margin:auto;background:#0f0f1a;color:#e2e8f0;border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#ef4444,#dc2626);padding:36px;text-align:center;">
        <div style="font-size:36px;margin-bottom:8px;">🔐</div>
        <h1 style="margin:0;font-size:24px;color:white;font-family:Georgia,serif;">Password Reset</h1>
      </div>
      <div style="padding:40px;">
        <h2 style="color:#fca5a5;margin:0 0 10px;font-family:Georgia,serif;">Hi ${name},</h2>
        <p style="color:#94a3b8;line-height:1.7;margin:0 0 28px;">Use this code to reset your password. Valid for <strong style="color:#e2e8f0;">10 minutes</strong>.</p>
        <div style="background:#1a1a2e;border:2px dashed rgba(239,68,68,0.4);border-radius:14px;padding:28px;text-align:center;margin:0 0 28px;">
          <div style="font-size:44px;font-weight:800;letter-spacing:14px;color:#f87171;font-family:monospace;">${otp}</div>
          <div style="font-size:12px;color:#64748b;margin-top:10px;">Enter this on the password reset page</div>
        </div>
        <p style="color:#64748b;font-size:12px;margin:0;">Didn't request this? Your account is safe — ignore this email.</p>
      </div>
    </div>
  `);

const sendStudyReminderEmail = (email, name, taskTitle, subject, startTime, taskId, sessionIdx) => {
  const dashUrl = `${process.env.CLIENT_URL}/dashboard.html`;
  return send(email, `⏰ Study session starting: ${taskTitle}`, `
    <div style="font-family:'Segoe UI',sans-serif;max-width:480px;margin:auto;background:#0f0f1a;color:#e2e8f0;border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#10b981,#059669);padding:36px;text-align:center;">
        <div style="font-size:44px;margin-bottom:8px;">⏰</div>
        <h1 style="margin:0;font-size:22px;color:white;font-family:Georgia,serif;">Time to Study!</h1>
      </div>
      <div style="padding:36px;">
        <h2 style="color:#6ee7b7;margin:0 0 8px;font-family:Georgia,serif;">${taskTitle}</h2>
        <p style="color:#94a3b8;margin:0 0 4px;">Subject: <strong style="color:#e2e8f0;">${subject}</strong></p>
        <p style="color:#94a3b8;margin:0 0 20px;">Starts at: <strong style="color:#e2e8f0;">${startTime}</strong></p>
        <p style="color:#94a3b8;line-height:1.7;">Close distractions and focus. You've got this! 💪</p>
        <div style="text-align:center;margin-top:24px;">
          <a href="${dashUrl}" style="background:linear-gradient(135deg,#6366f1,#8b5cf6);color:white;text-decoration:none;padding:12px 28px;border-radius:8px;font-weight:700;font-size:14px;display:inline-block;">Open Dashboard →</a>
        </div>
      </div>
    </div>
  `);
};

const sendCompletionCheckEmail = (email, name, taskTitle, subject, taskId, sessionIdx) => {
  const base = `${process.env.CLIENT_URL}/api/tasks/${taskId}/session/${sessionIdx}/response`;
  return send(email, `✅ How did your session go? ${taskTitle}`, `
    <div style="font-family:'Segoe UI',sans-serif;max-width:480px;margin:auto;background:#0f0f1a;color:#e2e8f0;border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:36px;text-align:center;">
        <div style="font-size:44px;margin-bottom:8px;">📝</div>
        <h1 style="margin:0;font-size:22px;color:white;font-family:Georgia,serif;">Session Check-in</h1>
      </div>
      <div style="padding:36px;">
        <p style="color:#94a3b8;font-size:15px;margin:0 0 24px;">How did your session go for <strong style="color:#e2e8f0;">${taskTitle}</strong>?</p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <a href="${base}?status=completed&redirect=true" style="background:#10b981;color:white;text-decoration:none;padding:15px;border-radius:10px;text-align:center;font-weight:700;font-size:14px;display:block;">✅ Completed — I finished it!</a>
          <a href="${base}?status=partial&redirect=true"   style="background:#f59e0b;color:white;text-decoration:none;padding:15px;border-radius:10px;text-align:center;font-weight:700;font-size:14px;display:block;">⚡ Partial — Got some done</a>
          <a href="${base}?status=skipped&redirect=true"   style="background:#ef4444;color:white;text-decoration:none;padding:15px;border-radius:10px;text-align:center;font-weight:700;font-size:14px;display:block;">❌ Skipped — Couldn't make it</a>
        </div>
      </div>
    </div>
  `);
};

module.exports = { sendOtpEmail, sendResetOtpEmail, sendStudyReminderEmail, sendCompletionCheckEmail };
