const mongoose = require('mongoose');

const syllabusItemSchema = new mongoose.Schema({
  topic: { type: String, required: true },
  completed: { type: Boolean, default: false },
  completedAt: Date
});

const subjectSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  color: { type: String, default: '#6366f1' },
  syllabusFile: { type: String },
  syllabusFileName: { type: String },
  syllabus: [syllabusItemSchema],
  totalHoursSpent: { type: Number, default: 0 },
  dailyHours: [{
    date: { type: String }, // YYYY-MM-DD
    hours: { type: Number, default: 0 }
  }],
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.Subject || mongoose.model('Subject', subjectSchema);
