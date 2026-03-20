const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Subject = require('../models/Subject');
const auth = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: './uploads/',
  filename: (req, file, cb) => {
    cb(null, `${req.user._id}-${Date.now()}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files allowed'));
  },
  limits: { fileSize: 10 * 1024 * 1024 }
});

// Get all subjects
router.get('/', auth, async (req, res) => {
  try {
    const subjects = await Subject.find({ userId: req.user._id });
    res.json({ subjects });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create subject
router.post('/', auth, upload.single('syllabusFile'), async (req, res) => {
  try {
    const { name, color, syllabusTopics } = req.body;
    const subject = new Subject({
      userId: req.user._id, name, color: color || '#6366f1',
      syllabusFile: req.file ? req.file.path : undefined,
      syllabusFileName: req.file ? req.file.originalname : undefined,
      syllabus: syllabusTopics ? JSON.parse(syllabusTopics).map(t => ({ topic: t })) : []
    });
    await subject.save();
    res.status(201).json({ subject });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update subject
router.put('/:id', auth, async (req, res) => {
  try {
    const subject = await Subject.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      req.body, { new: true }
    );
    if (!subject) return res.status(404).json({ error: 'Subject not found' });
    res.json({ subject });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Toggle syllabus topic completion
router.put('/:id/topic/:topicId', auth, async (req, res) => {
  try {
    const subject = await Subject.findOne({ _id: req.params.id, userId: req.user._id });
    if (!subject) return res.status(404).json({ error: 'Subject not found' });
    const topic = subject.syllabus.id(req.params.topicId);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });
    topic.completed = !topic.completed;
    topic.completedAt = topic.completed ? new Date() : undefined;
    await subject.save();
    res.json({ subject });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete subject
router.delete('/:id', auth, async (req, res) => {
  try {
    await Subject.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    res.json({ message: 'Subject deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Progress: subject-wise daily/weekly/monthly
router.get('/progress/:period', auth, async (req, res) => {
  try {
    const { period } = req.params;
    const subjects = await Subject.find({ userId: req.user._id });
    const now = new Date();

    if (!['daily', 'weekly', 'monthly'].includes(period)) {
      return res.status(400).json({ error: 'Period must be daily, weekly, or monthly' });
    }

    const startDate = new Date(now);
    startDate.setHours(0, 0, 0, 0);
    if (period === 'weekly') startDate.setDate(startDate.getDate() - 7);
    else if (period === 'monthly') startDate.setDate(startDate.getDate() - 30);

    const startStr = startDate.toISOString().slice(0, 10);

    const progress = subjects.map(subject => {
      const totalTopics = subject.syllabus.length;
      const completedTopics = subject.syllabus.filter(t => t.completed).length;

      let periodHours = 0;
      subject.dailyHours.forEach(d => {
        if (d.date >= startStr) periodHours += d.hours;
      });

      return {
        id: subject._id, name: subject.name, color: subject.color,
        totalHours: subject.totalHoursSpent, periodHours,
        totalTopics, completedTopics,
        completionPercent: totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0,
        dailyHours: subject.dailyHours.filter(d => d.date >= startStr)
      };
    });

    res.json({ progress });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;