const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const Subject = require('../models/Subject');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { generateSchedule } = require('../utils/scheduler');

// Get all tasks
router.get('/', auth, async (req, res) => {
  try {
    const tasks = await Task.find({ userId: req.user._id }).populate('subjectId', 'name color');
    res.json({ tasks });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create task
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, subjectId, deadline, difficulty, priority, estimatedHours } = req.body;
    const task = new Task({
      userId: req.user._id, title, description, subjectId, deadline,
      difficulty, priority, estimatedHours: estimatedHours || 2
    });
    await task.save();
    res.status(201).json({ task });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update task
router.put('/:id', auth, async (req, res) => {
  try {
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      req.body,
      { new: true }
    ).populate('subjectId', 'name color');
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json({ task });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete task
router.delete('/:id', auth, async (req, res) => {
  try {
    await Task.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    res.json({ message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Generate smart schedule
router.post('/generate-schedule', auth, async (req, res) => {
  try {
    const tasks = await Task.find({ userId: req.user._id, status: { $nin: ['completed'] } });
    const user = await User.findById(req.user._id);
    const sessions = generateSchedule(tasks, user.profile.preferredStudyTime);

    // Save sessions to tasks
    for (const session of sessions) {
      const task = await Task.findById(session.taskId);
      if (task) {
        task.scheduledSessions.push({
          date: session.date,
          startTime: session.startTime,
          endTime: session.endTime,
          duration: session.duration
        });
        await task.save();
      }
    }

    res.json({ sessions, message: `Generated ${sessions.length} study sessions` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Handle email response (completed/partial/skipped)
router.get('/:taskId/session/:sessionIdx/response', async (req, res) => {
  try {
    const { taskId, sessionIdx } = req.params;
    const { status, redirect } = req.query;
    const task = await Task.findById(taskId);
    if (!task || !task.scheduledSessions[sessionIdx]) {
      return res.status(404).send('Session not found');
    }

    task.scheduledSessions[sessionIdx].userResponse = status;
    task.scheduledSessions[sessionIdx].completed = status === 'completed';

    if (status === 'completed') {
      task.actualHours += task.scheduledSessions[sessionIdx].duration / 60;
      const subjectId = task.subjectId;
      if (subjectId) {
        const subject = await Subject.findById(subjectId);
        if (subject) {
          subject.totalHoursSpent += task.scheduledSessions[sessionIdx].duration / 60;
          const today = new Date().toISOString().slice(0, 10);
          const dayEntry = subject.dailyHours.find(d => d.date === today);
          if (dayEntry) dayEntry.hours += task.scheduledSessions[sessionIdx].duration / 60;
          else subject.dailyHours.push({ date: today, hours: task.scheduledSessions[sessionIdx].duration / 60 });
          await subject.save();
        }
      }
    }

    // Check if all sessions are done
    const allCompleted = task.scheduledSessions.every(s => s.userResponse === 'completed');
    if (allCompleted) {
      task.status = 'completed';
      task.completedAt = new Date();
    }

    await task.save();

    if (redirect) {
      return res.redirect(`${process.env.CLIENT_URL}/dashboard.html?response=${status}`);
    }
    res.json({ message: `Session marked as ${status}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Dashboard stats
router.get('/stats/dashboard', auth, async (req, res) => {
  try {
    const tasks = await Task.find({ userId: req.user._id }).populate('subjectId', 'name color');
    const subjects = await Subject.find({ userId: req.user._id });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = new Date().toISOString().slice(0, 10);

    const pending = tasks.filter(t => t.status === 'pending' || t.status === 'in-progress');
    const completed = tasks.filter(t => t.status === 'completed');
    const overdue = pending.filter(t => new Date(t.deadline) < new Date());
    const upcoming = tasks
      .filter(t => t.status !== 'completed' && new Date(t.deadline) >= new Date())
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
      .slice(0, 5);

    // Today's hours
    let todayHours = 0;
    subjects.forEach(s => {
      const d = s.dailyHours.find(d => d.date === todayStr);
      if (d) todayHours += d.hours;
    });

    // Today's sessions
    const todaySessions = [];
    tasks.forEach(task => {
      task.scheduledSessions.forEach((session, idx) => {
        const sessionDate = new Date(session.date);
        sessionDate.setHours(0, 0, 0, 0);
        if (sessionDate.getTime() === today.getTime()) {
          todaySessions.push({ ...session.toObject(), taskTitle: task.title, taskId: task._id, sessionIdx: idx });
        }
      });
    });

    res.json({
      stats: {
        total: tasks.length, pending: pending.length,
        completed: completed.length, overdue: overdue.length,
        todayHours: Math.round(todayHours * 10) / 10
      },
      upcoming, todaySessions, subjects
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;