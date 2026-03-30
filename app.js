/* ═══════════════════════════════════════════════════
   ZENO — App Logic
   Features: Auth, Tasks, Reminders, Music, Videos, Quick Links
═══════════════════════════════════════════════════ */

// ── STATE ──
let currentUser = null;
let state = {
  tasks: [],
  reminders: [],
  music: [],
  videos: [],
  quickLinks: []
};
let taskFilter = 'all';
let reminderInterval = null;

// ── INIT ──
document.addEventListener('DOMContentLoaded', () => {
  updateClock();
  setInterval(updateClock, 1000);
  setPageDate();

  const saved = localStorage.getItem('zeno_user');
  if (saved) {
    currentUser = JSON.parse(saved);
    loadState();
    enterApp();
  }

  // Modal close on overlay click
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal(overlay.id);
    });
  });

  // ESC closes modals
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.open').forEach(m => closeModal(m.id));
    }
  });
});

// ══════════════════════════════════════
// CLOCK & DATE
// ══════════════════════════════════════
function updateClock() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  const el = document.getElementById('live-clock');
  if (el) el.textContent = `${h}:${m}:${s}`;
}

function setPageDate() {
  const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  const el = document.getElementById('page-date');
  if (el) el.textContent = new Date().toLocaleDateString(undefined, opts);
}

// ══════════════════════════════════════
// AUTH
// ══════════════════════════════════════
function switchAuth(type) {
  document.getElementById('login-form').classList.toggle('active', type === 'login');
  document.getElementById('register-form').classList.toggle('active', type === 'register');
}

function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass = document.getElementById('login-pass').value;
  const errEl = document.getElementById('login-error');

  if (!email || !pass) { errEl.textContent = 'Please fill in all fields.'; return; }

  const users = JSON.parse(localStorage.getItem('zeno_users') || '{}');
  const user = users[email];

  if (!user) { errEl.textContent = 'No account found with this email.'; return; }
  if (user.password !== btoa(pass)) { errEl.textContent = 'Incorrect password.'; return; }

  errEl.textContent = '';
  currentUser = { name: user.name, email };
  localStorage.setItem('zeno_user', JSON.stringify(currentUser));
  loadState();
  enterApp();
}

function handleRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const pass = document.getElementById('reg-pass').value;
  const errEl = document.getElementById('reg-error');

  if (!name || !email || !pass) { errEl.textContent = 'Please fill in all fields.'; return; }
  if (pass.length < 6) { errEl.textContent = 'Password must be at least 6 characters.'; return; }
  if (!email.includes('@')) { errEl.textContent = 'Enter a valid email.'; return; }

  const users = JSON.parse(localStorage.getItem('zeno_users') || '{}');
  if (users[email]) { errEl.textContent = 'Email already registered.'; return; }

  users[email] = { name, password: btoa(pass) };
  localStorage.setItem('zeno_users', JSON.stringify(users));

  errEl.textContent = '';
  currentUser = { name, email };
  localStorage.setItem('zeno_user', JSON.stringify(currentUser));
  state = { tasks: [], reminders: [], music: [], videos: [], quickLinks: [] };
  saveState();
  enterApp();
}

function enterApp() {
  document.getElementById('auth-overlay').classList.remove('active');
  const app = document.getElementById('app');
  app.classList.remove('hidden');

  // Set user info
  const initial = currentUser.name.charAt(0).toUpperCase();
  document.getElementById('sidebar-avatar').textContent = initial;
  document.getElementById('sidebar-name').textContent = currentUser.name;

  renderAll();
  startReminderCheck();
}

function logout() {
  localStorage.removeItem('zeno_user');
  currentUser = null;
  if (reminderInterval) clearInterval(reminderInterval);
  document.getElementById('app').classList.add('hidden');
  document.getElementById('auth-overlay').classList.add('active');
  // Reset forms
  switchAuth('login');
  document.getElementById('login-email').value = '';
  document.getElementById('login-pass').value = '';
}

// ══════════════════════════════════════
// STATE PERSISTENCE
// ══════════════════════════════════════
function saveState() {
  if (!currentUser) return;
  localStorage.setItem(`zeno_data_${currentUser.email}`, JSON.stringify(state));
}

function loadState() {
  if (!currentUser) return;
  const saved = localStorage.getItem(`zeno_data_${currentUser.email}`);
  if (saved) state = JSON.parse(saved);
}

// ══════════════════════════════════════
// NAVIGATION
// ══════════════════════════════════════
const pageTitles = {
  dashboard: 'Dashboard',
  tasks: 'Tasks',
  reminders: 'Reminders',
  music: 'Spotify Saves',
  videos: 'Watch Later',
  quick: 'Quick Links'
};

function navigate(page, navEl) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  document.getElementById(`page-${page}`).classList.add('active');
  if (navEl) navEl.classList.add('active');

  document.getElementById('page-title').textContent = pageTitles[page] || page;
  setPageDate();

  if (page === 'dashboard') renderDashboard();

  // Close sidebar on mobile
  if (window.innerWidth < 768) {
    document.getElementById('sidebar').classList.remove('open');
  }
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ══════════════════════════════════════
// MODALS
// ══════════════════════════════════════
function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// ══════════════════════════════════════
// RENDER ALL
// ══════════════════════════════════════
function renderAll() {
  renderDashboard();
  renderTasks();
  renderReminders();
  renderMusic();
  renderVideos();
  renderQuickLinks();
  updateBadges();
}

// ══════════════════════════════════════
// DASHBOARD
// ══════════════════════════════════════
function renderDashboard() {
  // Stats
  const today = new Date().toISOString().split('T')[0];
  const todayTasks = state.tasks.filter(t => t.due === today || !t.due);
  document.getElementById('stat-tasks').textContent = todayTasks.length;
  document.getElementById('stat-reminders').textContent = state.reminders.length;
  document.getElementById('stat-music').textContent = state.music.length;
  document.getElementById('stat-videos').textContent = state.videos.length;

  // Task list
  const tList = document.getElementById('dash-task-list');
  const recent = state.tasks.slice(0, 4);
  if (recent.length === 0) {
    tList.innerHTML = '<li class="empty-state"><i class="fa fa-leaf"></i> No tasks yet</li>';
  } else {
    tList.innerHTML = recent.map(t => `
      <li class="dash-task-item">
        <span class="priority-chip ${t.priority}">${t.priority}</span>
        <span style="flex:1">${escHtml(t.title)}</span>
        ${t.done ? '<i class="fa fa-check" style="color:var(--green)"></i>' : ''}
      </li>
    `).join('');
  }

  // Reminders
  const rList = document.getElementById('dash-reminder-list');
  const upcoming = state.reminders
    .filter(r => new Date(`${r.date}T${r.time}`) >= new Date())
    .sort((a, b) => new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`))
    .slice(0, 4);
  if (upcoming.length === 0) {
    rList.innerHTML = '<li class="empty-state"><i class="fa fa-leaf"></i> No upcoming reminders</li>';
  } else {
    rList.innerHTML = upcoming.map(r => `
      <li class="dash-reminder-item">
        <i class="fa fa-bell" style="color:var(--green)"></i>
        <span style="flex:1">${escHtml(r.title)}</span>
        <span style="font-size:11px;color:var(--text-muted)">${r.date} ${r.time}</span>
      </li>
    `).join('');
  }

  // Quick links
  const qGrid = document.getElementById('dash-quick-grid');
  if (state.quickLinks.length === 0) {
    qGrid.innerHTML = '<div class="empty-state full-center"><i class="fa fa-link"></i> No quick links yet</div>';
  } else {
    qGrid.innerHTML = state.quickLinks.slice(0, 8).map(l => `
      <a href="${escHtml(l.url)}" target="_blank" class="quick-chip">
        <i class="${escHtml(l.icon)}"></i> ${escHtml(l.name)}
      </a>
    `).join('');
  }
}

// ══════════════════════════════════════
// TASKS
// ══════════════════════════════════════
function addTask() {
  const title = document.getElementById('task-title').value.trim();
  if (!title) { alert('Please enter a task title.'); return; }
  const desc = document.getElementById('task-desc').value.trim();
  const priority = document.getElementById('task-priority').value;
  const due = document.getElementById('task-due').value;

  state.tasks.unshift({ id: uid(), title, desc, priority, due, done: false, created: Date.now() });
  saveState();
  closeModal('task-modal');
  clearInputs(['task-title', 'task-desc', 'task-due']);
  renderTasks();
  renderDashboard();
  updateBadges();
}

function toggleTask(id) {
  const t = state.tasks.find(t => t.id === id);
  if (t) { t.done = !t.done; saveState(); renderTasks(); renderDashboard(); }
}

function deleteTask(id) {
  state.tasks = state.tasks.filter(t => t.id !== id);
  saveState(); renderTasks(); renderDashboard(); updateBadges();
}

function filterTasks(filter, btn) {
  taskFilter = filter;
  document.querySelectorAll('.filter-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderTasks();
}

function renderTasks() {
  const container = document.getElementById('tasks-container');
  let tasks = [...state.tasks];
  if (taskFilter === 'pending') tasks = tasks.filter(t => !t.done);
  if (taskFilter === 'done') tasks = tasks.filter(t => t.done);

  if (tasks.length === 0) {
    container.innerHTML = '<div class="empty-state full-center"><i class="fa fa-tasks"></i><p>No tasks here. Add one!</p></div>';
    return;
  }
  container.innerHTML = tasks.map(t => `
    <div class="task-card ${t.done ? 'done' : ''}" id="task-${t.id}">
      <div class="task-check ${t.done ? 'checked' : ''}" onclick="toggleTask('${t.id}')"></div>
      <div class="task-body">
        <p class="task-title">${escHtml(t.title)}</p>
        ${t.desc ? `<p class="task-desc">${escHtml(t.desc)}</p>` : ''}
        <div class="task-meta">
          <span class="priority-chip ${t.priority}">${t.priority}</span>
          ${t.due ? `<span class="task-due"><i class="fa fa-calendar"></i> ${t.due}</span>` : ''}
        </div>
      </div>
      <div class="task-actions">
        <button class="btn-icon" onclick="deleteTask('${t.id}')"><i class="fa fa-trash"></i></button>
      </div>
    </div>
  `).join('');
}

// ══════════════════════════════════════
// REMINDERS
// ══════════════════════════════════════
function addReminder() {
  const title = document.getElementById('rem-title').value.trim();
  const date = document.getElementById('rem-date').value;
  const time = document.getElementById('rem-time').value;
  if (!title || !date || !time) { alert('Please fill in all reminder fields.'); return; }
  const note = document.getElementById('rem-note').value.trim();

  state.reminders.push({ id: uid(), title, date, time, note, fired: false });
  saveState();
  closeModal('reminder-modal');
  clearInputs(['rem-title', 'rem-date', 'rem-time', 'rem-note']);
  renderReminders();
  renderDashboard();
  updateBadges();
}

function deleteReminder(id) {
  state.reminders = state.reminders.filter(r => r.id !== id);
  saveState(); renderReminders(); renderDashboard(); updateBadges();
}

function renderReminders() {
  const container = document.getElementById('reminders-container');
  if (state.reminders.length === 0) {
    container.innerHTML = '<div class="empty-state full-center"><i class="fa fa-bell"></i><p>No reminders yet.</p></div>';
    return;
  }
  const sorted = [...state.reminders].sort((a, b) =>
    new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`)
  );
  const now = new Date();
  container.innerHTML = sorted.map(r => {
    const dt = new Date(`${r.date}T${r.time}`);
    const passed = dt < now;
    return `
      <div class="reminder-card ${passed ? 'passed' : ''}">
        <div class="reminder-top">
          <p class="reminder-title">${escHtml(r.title)}</p>
          <span class="reminder-time-badge">${passed ? 'Passed' : 'Upcoming'}</span>
        </div>
        ${r.note ? `<p class="reminder-note">${escHtml(r.note)}</p>` : ''}
        <div class="reminder-datetime">
          <i class="fa fa-calendar"></i> ${r.date}
          <i class="fa fa-clock" style="margin-left:8px"></i> ${r.time}
          <button class="btn-icon" style="margin-left:auto" onclick="deleteReminder('${r.id}')"><i class="fa fa-trash"></i></button>
        </div>
      </div>
    `;
  }).join('');
}

function startReminderCheck() {
  if (reminderInterval) clearInterval(reminderInterval);
  reminderInterval = setInterval(() => {
    const now = new Date();
    state.reminders.forEach(r => {
      if (r.fired) return;
      const dt = new Date(`${r.date}T${r.time}`);
      const diff = dt - now;
      if (diff >= 0 && diff < 60000) { // within next minute
        r.fired = true;
        saveState();
        showToast(r.title, r.note || `${r.date} at ${r.time}`);
        updateBadges();
      }
    });
  }, 10000);
}

function showToast(title, body) {
  document.getElementById('toast-title').textContent = title;
  document.getElementById('toast-body').textContent = body;
  const toast = document.getElementById('reminder-toast');
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 8000);
}

function dismissToast() {
  document.getElementById('reminder-toast').classList.remove('show');
}

// ══════════════════════════════════════
// MUSIC
// ══════════════════════════════════════
function addMusic() {
  const title = document.getElementById('music-title').value.trim();
  const artist = document.getElementById('music-artist').value.trim();
  const url = document.getElementById('music-url').value.trim();
  const cover = document.getElementById('music-cover').value.trim();
  if (!title || !url) { alert('Please enter a title and URL.'); return; }

  state.music.push({ id: uid(), title, artist, url, cover });
  saveState();
  closeModal('music-modal');
  clearInputs(['music-title', 'music-artist', 'music-url', 'music-cover']);
  renderMusic();
  renderDashboard();
  updateBadges();
}

function deleteMusic(id) {
  state.music = state.music.filter(m => m.id !== id);
  saveState(); renderMusic(); renderDashboard(); updateBadges();
}

function renderMusic() {
  const grid = document.getElementById('music-grid');
  if (state.music.length === 0) {
    grid.innerHTML = '<div class="empty-state full-center"><i class="fa fa-music"></i><p>No songs saved yet.</p></div>';
    return;
  }
  grid.innerHTML = state.music.map(m => `
    <div class="music-card" onclick="window.open('${escHtml(m.url)}','_blank')">
      <div class="music-cover">
        ${m.cover ? `<img src="${escHtml(m.cover)}" alt="${escHtml(m.title)}" onerror="this.style.display='none'">` : ''}
        <div class="music-cover-placeholder" ${m.cover ? 'style="display:none"' : ''}><i class="fa fa-music"></i></div>
        <div class="music-play-overlay"><i class="fa fa-play"></i></div>
      </div>
      <div class="music-info">
        <p class="music-title">${escHtml(m.title)}</p>
        <p class="music-artist">${escHtml(m.artist || 'Unknown artist')}</p>
        <div class="music-spotify-badge"><i class="fab fa-spotify"></i> Spotify</div>
      </div>
    </div>
  `).join('');
}

// ══════════════════════════════════════
// VIDEOS
// ══════════════════════════════════════
function addVideo() {
  const title = document.getElementById('vid-title').value.trim();
  const channel = document.getElementById('vid-channel').value.trim();
  const url = document.getElementById('vid-url').value.trim();
  if (!title || !url) { alert('Please enter a title and URL.'); return; }

  // Extract YouTube thumbnail
  let thumb = '';
  const ytMatch = url.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) thumb = `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;

  state.videos.push({ id: uid(), title, channel, url, thumb });
  saveState();
  closeModal('video-modal');
  clearInputs(['vid-title', 'vid-channel', 'vid-url']);
  renderVideos();
  renderDashboard();
  updateBadges();
}

function deleteVideo(id) {
  state.videos = state.videos.filter(v => v.id !== id);
  saveState(); renderVideos(); renderDashboard(); updateBadges();
}

function renderVideos() {
  const grid = document.getElementById('videos-grid');
  if (state.videos.length === 0) {
    grid.innerHTML = '<div class="empty-state full-center"><i class="fab fa-youtube"></i><p>No videos saved yet.</p></div>';
    return;
  }
  grid.innerHTML = state.videos.map(v => `
    <div class="video-card">
      <div class="video-thumb">
        ${v.thumb ? `<img src="${escHtml(v.thumb)}" alt="${escHtml(v.title)}">` : ''}
        <div class="video-play-btn" ${v.thumb ? 'style="background:rgba(0,0,0,0.2)"' : ''}>
          ${!v.thumb ? '<div class="video-thumb-placeholder"><i class="fab fa-youtube"></i></div>' : ''}
          <i class="fa fa-play-circle" style="font-size:50px;color:white;opacity:0.9;z-index:2;position:relative"></i>
        </div>
      </div>
      <div class="video-info">
        <p class="video-title">${escHtml(v.title)}</p>
        <p class="video-channel">${escHtml(v.channel || 'Unknown channel')}</p>
        <div class="video-yt-badge"><i class="fab fa-youtube"></i> YouTube</div>
      </div>
      <div class="video-actions">
        <a href="${escHtml(v.url)}" target="_blank" class="btn-watch"><i class="fa fa-play"></i> Watch</a>
        <button class="btn-icon" onclick="deleteVideo('${v.id}')"><i class="fa fa-trash"></i></button>
      </div>
    </div>
  `).join('');
}

// ══════════════════════════════════════
// QUICK LINKS
// ══════════════════════════════════════
function addQuickLink() {
  const name = document.getElementById('ql-name').value.trim();
  const url = document.getElementById('ql-url').value.trim();
  const icon = document.getElementById('ql-icon').value;
  if (!name || !url) { alert('Please enter name and URL.'); return; }

  state.quickLinks.push({ id: uid(), name, url, icon });
  saveState();
  closeModal('quick-modal');
  clearInputs(['ql-name', 'ql-url']);
  renderQuickLinks();
  renderDashboard();
}

function deleteQuickLink(id) {
  state.quickLinks = state.quickLinks.filter(l => l.id !== id);
  saveState(); renderQuickLinks(); renderDashboard();
}

function renderQuickLinks() {
  const grid = document.getElementById('quick-links-grid');
  if (state.quickLinks.length === 0) {
    grid.innerHTML = '<div class="empty-state full-center"><i class="fa fa-link"></i><p>No links yet.</p></div>';
    return;
  }
  grid.innerHTML = state.quickLinks.map(l => `
    <div class="quick-link-card" onclick="window.open('${escHtml(l.url)}','_blank')">
      <div class="quick-link-icon"><i class="${escHtml(l.icon)}"></i></div>
      <p class="quick-link-name">${escHtml(l.name)}</p>
      <p class="quick-link-url">${escHtml(l.url)}</p>
      <button class="quick-link-del" onclick="event.stopPropagation();deleteQuickLink('${l.id}')">
        <i class="fa fa-times"></i>
      </button>
    </div>
  `).join('');
}

// ══════════════════════════════════════
// BADGES
// ══════════════════════════════════════
function updateBadges() {
  const now = new Date();
  const upcoming = state.reminders.filter(r => {
    const dt = new Date(`${r.date}T${r.time}`);
    return dt >= now;
  }).length;

  const badge = document.getElementById('reminder-badge');
  const dot = document.getElementById('notif-dot');
  if (upcoming > 0) {
    badge.textContent = upcoming;
    badge.style.display = 'inline-block';
    dot.style.display = 'block';
  } else {
    badge.style.display = 'none';
    dot.style.display = 'none';
  }
}

// ══════════════════════════════════════
// HELPERS
// ══════════════════════════════════════
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function clearInputs(ids) {
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
}
