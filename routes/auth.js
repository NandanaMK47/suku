const express = require('express');
const router  = express.Router();
const jwt     = require('jsonwebtoken');
const User    = require('../models/User');
const auth    = require('../middleware/auth');
const { sendOtpEmail, sendResetOtpEmail } = require('../utils/email');

/* ── helpers ── */
const genOtp   = () => String(Math.floor(100000 + Math.random() * 900000));
const strongPw = pw => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()\-_+=]).{8,}$/.test(pw);
const OTP_TTL  = 10 * 60 * 1000; // 10 minutes

// Is Resend configured?
const emailReady = () =>
  process.env.RESEND_API_KEY &&
  process.env.RESEND_API_KEY !== 're_your_api_key_here' &&
  process.env.RESEND_API_KEY.startsWith('re_');

// In dev mode (no email), print OTP to console and return it in response
async function deliverOtp(email, name, otp, type = 'register') {
  if (!emailReady()) {
    // DEV MODE — no email configured, log to console
    console.log('\n╔══════════════════════════════════════╗');
    console.log(`║  OTP for ${email}`);
    console.log(`║  Code: ${otp}   (${type})`);
    console.log('╚══════════════════════════════════════╝\n');
    return { devMode: true, otp }; // return otp so frontend can show it
  }
  // PRODUCTION — send real email
  if (type === 'reset') {
    await sendResetOtpEmail(email, name, otp);
  } else {
    await sendOtpEmail(email, name, otp);
  }
  return { devMode: false };
}

/* ════════════════════════════════════════
   STEP 1 — Send OTP
   POST /api/auth/send-otp  { name, email }
════════════════════════════════════════ */
router.post('/send-otp', async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!name || !email) return res.status(400).json({ error: 'Name and email are required' });
    if (!/\S+@\S+\.\S+/.test(email)) return res.status(400).json({ error: 'Invalid email address' });

    const existing = await User.findOne({ email: email.toLowerCase(), isVerified: true });
    if (existing) return res.status(400).json({ error: 'This email is already registered. Please log in.' });

    const otp = genOtp();

    // Upsert unverified record
    await User.findOneAndUpdate(
      { email: email.toLowerCase() },
      {
        pendingName: name.trim(),
        otp,
        otpExpiry:   new Date(Date.now() + OTP_TTL),
        otpAttempts: 0,
        isVerified:  false,
        $setOnInsert: { name: name.trim(), password: 'pending_' + Date.now() }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const result = await deliverOtp(email, name.trim(), otp, 'register');

    if (result.devMode) {
      return res.json({ message: 'OTP generated. Check your server console for the code.' });
    }

    res.json({ message: 'Verification code sent! Check your inbox.' });
  } catch (err) {
    console.error('send-otp error:', err);
    res.status(500).json({ error: 'Failed to send OTP: ' + err.message });
  }
});

/* ════════════════════════════════════════
   STEP 2 — Verify OTP
   POST /api/auth/verify-otp  { email, otp }
════════════════════════════════════════ */
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ error: 'Email and OTP are required' });

    const user = await User.findOne({ email: email.toLowerCase(), isVerified: false });
    if (!user) return res.status(400).json({ error: 'No pending registration found. Please start again.' });

    if (user.otpAttempts >= 5)
      return res.status(429).json({ error: 'Too many wrong attempts. Please request a new OTP.' });

    if (!user.otp || !user.otpExpiry || user.otpExpiry < new Date())
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });

    if (user.otp !== String(otp).trim()) {
      user.otpAttempts += 1;
      await user.save();
      const left = 5 - user.otpAttempts;
      return res.status(400).json({ error: `Incorrect OTP. ${left} attempt${left === 1 ? '' : 's'} left.` });
    }

    // Correct! Clear OTP, issue temp token for set-password step
    user.otp         = undefined;
    user.otpExpiry   = undefined;
    user.otpAttempts = 0;
    await user.save();

    const tempToken = jwt.sign(
      { email: email.toLowerCase(), step: 'set-password' },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    res.json({ message: 'Email verified! Now set your password.', tempToken });
  } catch (err) {
    console.error('verify-otp error:', err);
    res.status(500).json({ error: err.message });
  }
});

/* ════════════════════════════════════════
   RESEND OTP
   POST /api/auth/resend-otp  { email }
════════════════════════════════════════ */
router.post('/resend-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const user = await User.findOne({ email: email.toLowerCase(), isVerified: false });
    if (!user) return res.status(400).json({ error: 'No pending registration found.' });

    const otp = genOtp();
    user.otp         = otp;
    user.otpExpiry   = new Date(Date.now() + OTP_TTL);
    user.otpAttempts = 0;
    await user.save();

    const result = await deliverOtp(email, user.pendingName || user.name, otp, 'register');

    if (result.devMode) {
      return res.json({ message: 'New OTP generated. Check server console.' });
    }

    res.json({ message: 'New OTP sent! Check your inbox.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to resend OTP: ' + err.message });
  }
});

/* ════════════════════════════════════════
   STEP 3 — Set Password & Complete Signup
   POST /api/auth/set-password  { tempToken, password }
════════════════════════════════════════ */
router.post('/set-password', async (req, res) => {
  try {
    const { tempToken, password } = req.body;
    if (!tempToken || !password) return res.status(400).json({ error: 'Token and password are required' });

    let payload;
    try { payload = jwt.verify(tempToken, process.env.JWT_SECRET); }
    catch { return res.status(400).json({ error: 'Session expired. Please start registration again.' }); }

    if (payload.step !== 'set-password')
      return res.status(400).json({ error: 'Invalid session token.' });

    if (!strongPw(password))
      return res.status(400).json({ error: 'Password must be 8+ chars with uppercase, lowercase, number and special character.' });

    const user = await User.findOne({ email: payload.email, isVerified: false });
    if (!user) return res.status(400).json({ error: 'Registration session not found. Please start again.' });

    user.name        = user.pendingName || user.name;
    user.password    = password;  // hashed by pre-save hook
    user.isVerified  = true;
    user.pendingName = undefined;
    await user.save();

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({
      message: 'Account created successfully! Welcome to StudySync.',
      token,
      user: { id: user._id, name: user.name, email: user.email, profile: user.profile, isNewUser: true }
    });
  } catch (err) {
    console.error('set-password error:', err);
    res.status(500).json({ error: err.message });
  }
});

/* ════════════════════════════════════════
   LOGIN
   POST /api/auth/login  { email, password }
════════════════════════════════════════ */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user || !user.isVerified)
      return res.status(400).json({ error: 'Invalid credentials or email not verified' });

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(400).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, profile: user.profile, isNewUser: !user.profile.course }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ════════════════════════════════════════
   FORGOT PASSWORD — send reset OTP
   POST /api/auth/forgot-password  { email }
════════════════════════════════════════ */
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase(), isVerified: true });
    if (!user) return res.json({ message: 'If that email is registered, an OTP has been sent.' });

    const otp = genOtp();
    user.resetOtp         = otp;
    user.resetOtpExpiry   = new Date(Date.now() + OTP_TTL);
    user.resetOtpAttempts = 0;
    user.resetOtpVerified = false;
    await user.save();

    const result = await deliverOtp(email, user.name, otp, 'reset');

    if (result.devMode) {
      return res.json({ message: 'OTP generated. Check server console for the code.' });
    }

    res.json({ message: 'OTP sent to your email.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send reset OTP: ' + err.message });
  }
});

/* ════════════════════════════════════════
   VERIFY RESET OTP
   POST /api/auth/verify-reset-otp  { email, otp }
════════════════════════════════════════ */
router.post('/verify-reset-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase(), isVerified: true });
    if (!user) return res.status(400).json({ error: 'Account not found.' });

    if (user.resetOtpAttempts >= 5)
      return res.status(429).json({ error: 'Too many attempts. Request a new OTP.' });

    if (!user.resetOtp || !user.resetOtpExpiry || user.resetOtpExpiry < new Date())
      return res.status(400).json({ error: 'OTP expired. Please request a new one.' });

    if (user.resetOtp !== String(otp).trim()) {
      user.resetOtpAttempts += 1;
      await user.save();
      const left = 5 - user.resetOtpAttempts;
      return res.status(400).json({ error: `Incorrect OTP. ${left} attempt${left===1?'':'s'} left.` });
    }

    user.resetOtp         = undefined;
    user.resetOtpAttempts = 0;
    user.resetOtpVerified = true;
    await user.save();

    const resetToken = jwt.sign(
      { email: email.toLowerCase(), step: 'reset-password' },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );
    res.json({ message: 'OTP verified!', resetToken });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ════════════════════════════════════════
   RESET PASSWORD
   POST /api/auth/reset-password  { resetToken, password }
════════════════════════════════════════ */
router.post('/reset-password', async (req, res) => {
  try {
    const { resetToken, password } = req.body;
    let payload;
    try { payload = jwt.verify(resetToken, process.env.JWT_SECRET); }
    catch { return res.status(400).json({ error: 'Session expired. Please start again.' }); }

    if (payload.step !== 'reset-password')
      return res.status(400).json({ error: 'Invalid token.' });

    if (!strongPw(password))
      return res.status(400).json({ error: 'Password must be 8+ chars with uppercase, lowercase, number and special character.' });

    const user = await User.findOne({ email: payload.email, isVerified: true });
    if (!user) return res.status(400).json({ error: 'Account not found.' });

    user.password         = password;
    user.resetOtpVerified = false;
    await user.save();
    res.json({ message: 'Password reset successfully! You can now log in.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ════════════════════════════════════════
   PROFILE (authenticated)
════════════════════════════════════════ */
router.get('/profile', auth, async (req, res) => {
  res.json({ user: req.user });
});

router.put('/profile', auth, async (req, res) => {
  try {
    const { course, preferredStudyTime } = req.body;
    const user = await User.findById(req.user._id);
    if (course !== undefined)             user.profile.course = course;
    if (preferredStudyTime !== undefined) user.profile.preferredStudyTime = preferredStudyTime;
    await user.save();
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);
    const ok   = await user.comparePassword(currentPassword);
    if (!ok) return res.status(400).json({ error: 'Current password is incorrect' });
    if (!strongPw(newPassword)) return res.status(400).json({ error: 'New password is too weak' });
    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
