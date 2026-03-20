// Smart schedule generator that considers priority, deadline, difficulty and allocates breaks

const DIFFICULTY_HOURS = { easy: 1, medium: 2, hard: 3 };
const PRIORITY_WEIGHT = { low: 1, medium: 2, high: 3, critical: 4 };
const STUDY_TIMES = {
  morning: { start: '07:00', end: '12:00' },
  afternoon: { start: '13:00', end: '17:00' },
  evening: { start: '18:00', end: '22:00' },
  night: { start: '21:00', end: '01:00' }
};

function timeToMinutes(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(mins) {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
}

function generateSchedule(tasks, preferredStudyTime = 'morning') {
  const now = new Date();
  const sessions = [];

  // Sort tasks by smart priority score: priority weight * difficulty / days_until_deadline
  const scoredTasks = tasks
    .filter(t => t.status !== 'completed' && new Date(t.deadline) > now)
    .map(task => {
      const daysLeft = Math.max(0.5, (new Date(task.deadline) - now) / (1000 * 60 * 60 * 24));
      const priorityW = PRIORITY_WEIGHT[task.priority] || 2;
      const diffHours = DIFFICULTY_HOURS[task.difficulty] || 2;
      const urgencyScore = (priorityW * diffHours) / daysLeft;
      const estimatedHours = task.estimatedHours || diffHours;
      const remainingHours = Math.max(0, estimatedHours - (task.actualHours || 0));
      return { ...task, urgencyScore, remainingHours, daysLeft };
    })
    .sort((a, b) => b.urgencyScore - a.urgencyScore);

  const studyWindow = STUDY_TIMES[preferredStudyTime] || STUDY_TIMES.morning;
  const windowStart = timeToMinutes(studyWindow.start);
  const windowEnd = timeToMinutes(studyWindow.end) + (preferredStudyTime === 'night' ? 24 * 60 : 0);
  const totalWindowMinutes = windowEnd - windowStart;

  // Schedule over next 7 days
  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const date = new Date(now);
    date.setDate(now.getDate() + dayOffset);
    date.setHours(0, 0, 0, 0);

    let currentMinute = windowStart;
    const tasksForDay = scoredTasks.filter(t => {
      const deadline = new Date(t.deadline);
      return deadline >= date;
    });

    if (tasksForDay.length === 0) continue;

    // Allocate time blocks for each task
    let sessionCount = 0;
    for (const task of tasksForDay) {
      if (currentMinute >= windowEnd - 30) break;
      if (task.remainingHours <= 0) continue;

      // Max 2 hours per task per day for balance
      const maxMinutesForTask = Math.min(task.remainingHours * 60, 120);
      // Session length: easy=45min, medium=60min, hard=90min
      const sessionLength = { easy: 45, medium: 60, hard: 90 }[task.difficulty] || 60;
      const breakLength = sessionLength >= 60 ? 15 : 10;

      if (currentMinute + sessionLength > windowEnd) break;

      const startTime = minutesToTime(currentMinute % (24 * 60));
      const endTime = minutesToTime((currentMinute + sessionLength) % (24 * 60));

      const sessionDate = new Date(date);
      sessionDate.setHours(Math.floor(currentMinute / 60), currentMinute % 60, 0, 0);

      sessions.push({
        taskId: task._id,
        taskTitle: task.title,
        date: sessionDate,
        startTime,
        endTime,
        duration: sessionLength,
        dayOffset
      });

      currentMinute += sessionLength + breakLength; // Include break
      sessionCount++;

      if (sessionCount >= 4) break; // Max 4 sessions per day
    }
  }

  return sessions;
}

module.exports = { generateSchedule };