const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name:     { type: String, required: true, trim: true },
  email:    { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  isVerified: { type: Boolean, default: false },

  // OTP-based email verification (registration)
  otp:         String,
  otpExpiry:   Date,
  otpAttempts: { type: Number, default: 0 },

  // OTP-based password reset
  resetOtp:         String,
  resetOtpExpiry:   Date,
  resetOtpAttempts: { type: Number, default: 0 },
  resetOtpVerified: { type: Boolean, default: false },

  // Temporary store for name before OTP verification completes
  pendingName: String,

  profile: {
    course:             { type: String, default: '' },
    preferredStudyTime: { type: String, default: 'morning', enum: ['morning','afternoon','evening','night'] },
  },
  createdAt: { type: Date, default: Date.now }
});

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function(candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
