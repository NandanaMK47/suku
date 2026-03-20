function renderSidebar() {
  return `
    <div id="sidebarOverlay" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99;backdrop-filter:blur(4px);" onclick="document.getElementById('sidebar').classList.remove('open');this.style.display='none';"></div>
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-logo">
        <div class="brand">
          <div class="brand-icon-wrap">📚</div>
          <span class="brand-name">StudySync</span>
        </div>
      </div>

      <nav class="sidebar-nav">
        <div class="nav-section-label">Main</div>

        <a href="/dashboard.html" class="nav-item" data-page="dashboard">
          <span class="nav-icon">🏠</span>
          Dashboard
        </a>

        <a href="/tasks.html" class="nav-item" data-page="tasks">
          <span class="nav-icon">✅</span>
          Tasks
          <span class="nav-badge" id="pendingBadge" style="display:none;"></span>
        </a>

        <a href="/subjects.html" class="nav-item" data-page="subjects">
          <span class="nav-icon">📖</span>
          Subjects
        </a>

        <a href="/schedule.html" class="nav-item" data-page="schedule">
          <span class="nav-icon">📅</span>
          Schedule
        </a>

        <div class="nav-section-label">Insights</div>

        <a href="/progress.html" class="nav-item" data-page="progress">
          <span class="nav-icon">📊</span>
          Progress
        </a>

        <div class="nav-section-label">Account</div>

        <a href="/profile.html" class="nav-item" data-page="profile">
          <span class="nav-icon">👤</span>
          Profile
        </a>

        <button class="nav-item" id="logoutBtn">
          <span class="nav-icon">🚪</span>
          Logout
        </button>
      </nav>

      <div class="sidebar-footer">
        <div class="user-chip">
          <div class="avatar"></div>
          <div style="min-width:0;">
            <div class="user-chip-name truncate"></div>
            <div class="user-chip-email truncate"></div>
          </div>
        </div>
      </div>
    </aside>

    <header class="mobile-header">
      <button class="hamburger" id="hamburger">☰</button>
      <div class="brand" style="gap:10px;">
        <div class="brand-icon-wrap" style="width:30px;height:30px;font-size:15px;border-radius:8px;">📚</div>
        <span class="brand-name" style="font-size:17px;">StudySync</span>
      </div>
      <div style="width:40px;"></div>
    </header>
  `;
}
