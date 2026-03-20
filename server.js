require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const cron = require('node-cron');
const Task = require('./models/Task');
const User = require('./models/User');
const { sendStudyReminderEmail, sendCompletionCheckEmail } = require('./utils/email');

const app = express();
const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  'http://localhost:49692',
  'http://127.0.0.1:49692'
].filter(Boolean);

app.use(cors({ 
  origin: (origin, callback) => {
    callback(null, true);
  }, 
  credentials: true
}));
app.use(express.json());
app.use('/uploads', express.static('uploads'));
app.use(express.static(path.join(__dirname, '../frontend')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/subjects', require('./routes/subjects'));

// Serve HTML pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, '../frontend/index.html')));

// Ensure uploads directory exists
const fs = require('fs');
if (!fs.existsSync('./uploads')) fs.mkdirSync('./uploads');

// ── CRON: Every minute — check for sessions to send reminder/completion emails ──
cron.schedule('* * * * *', async () => {
  try {
    const now = new Date();
    const windowStart = new Date(now.getTime() - 2 * 60 * 1000);
    const windowEnd = new Date(now.getTime() + 2 * 60 * 1000);

    const tasks = await Task.find({ status: { $ne: 'completed' } }).populate('userId');

    for (const task of tasks) {
      const user = await User.findById(task.userId);
      if (!user) continue;

      for (let i = 0; i < task.scheduledSessions.length; i++) {
        const session = task.scheduledSessions[i];
        const sessionStart = new Date(session.date);

        // Send reminder at session start time
        if (!session.emailSent && sessionStart >= windowStart && sessionStart <= windowEnd) {
          await sendStudyReminderEmail(user.email, user.name, task.title, 'Study Session', session.startTime, task._id, i);
          task.scheduledSessions[i].emailSent = true;
          await task.save();
        }

        // Send completion check after session ends
        const sessionEnd = new Date(sessionStart.getTime() + session.duration * 60 * 1000);
        if (!session.completionEmailSent && session.emailSent && sessionEnd >= windowStart && sessionEnd <= windowEnd) {
          await sendCompletionCheckEmail(user.email, user.name, task.title, 'Study Session', task._id, i);
          task.scheduledSessions[i].completionEmailSent = true;
          await task.save();
        }
      }
    }
  } catch (err) {
    console.error('Cron error:', err.message);
  }
});

// ── CRON: Daily midnight — mark overdue tasks ──
cron.schedule('0 0 * * *', async () => {
  try {
    await Task.updateMany(
      { deadline: { $lt: new Date() }, status: { $in: ['pending', 'in-progress'] } },
      { $set: { status: 'overdue' } }
    );
  } catch (err) {
    console.error('Overdue cron error:', err.message);
  }
});

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(process.env.PORT || 5000, () =>
      console.log(`StudySync server running on port ${process.env.PORT || 5000}`)
    );
  })
  .catch(err => console.error('DB error:', err));