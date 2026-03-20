const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject' },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  deadline: { type: Date, required: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
  priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
  status: { type: String, enum: ['pending', 'in-progress', 'completed', 'overdue'], default: 'pending' },
  estimatedHours: { type: Number, default: 1 },
  actualHours: { type: Number, default: 0 },
  scheduledSessions: [{
    date: Date,
    startTime: String,
    endTime: String,
    duration: Number, // minutes
    completed: { type: Boolean, default: false },
    emailSent: { type: Boolean, default: false },
    completionEmailSent: { type: Boolean, default: false },
    userResponse: { type: String, enum: ['completed', 'partial', 'skipped', null], default: null }
  }],
  completedAt: Date,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.Task || mongoose.model('Task', taskSchema);
