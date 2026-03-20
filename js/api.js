const API = (() => {
  const BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? `http://${window.location.hostname}:5000/api` : '/api';

  const getToken   = () => localStorage.getItem('ss_token');
  const getUser    = () => JSON.parse(localStorage.getItem('ss_user') || 'null');
  const setAuth    = (token, user) => { 
    localStorage.setItem('ss_token', token); 
    localStorage.setItem('ss_user', JSON.stringify(user)); 
  };
  const clearAuth  = () => { 
    localStorage.removeItem('ss_token'); 
    localStorage.removeItem('ss_user'); 
  };
  const isLoggedIn = () => !!getToken();

  async function request(path, options = {}) {
    const token = getToken();
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(BASE + path, { ...options, headers });

    const contentType = res.headers.get("content-type");
    let data;

    if (contentType && contentType.includes("application/json")) {
      data = await res.json();
    } else {
      const errorText = await res.text();
      console.error("Backend Error (Non-JSON):", errorText);
      throw new Error("Server returned an HTML error. Check if Backend is running.");
    }

    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  async function upload(path, formData) {
    const token = getToken();
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    
    const res = await fetch(BASE + path, { method: 'POST', headers, body: formData });
    
    const contentType = res.headers.get("content-type");
    let data;
    if (contentType && contentType.includes("application/json")) {
      data = await res.json();
    } else {
      throw new Error("Upload failed: Server returned non-JSON response.");
    }

    if (!res.ok) throw new Error(data.error || 'Upload failed');
    return data;
  }

  const auth = {
    sendOtp:        (b) => request('/auth/send-otp',        { method:'POST', body:JSON.stringify(b) }),
    verifyOtp:      (b) => request('/auth/verify-otp',      { method:'POST', body:JSON.stringify(b) }),
    resendOtp:      (b) => request('/auth/resend-otp',      { method:'POST', body:JSON.stringify(b) }),
    setPassword:    (b) => request('/auth/set-password',    { method:'POST', body:JSON.stringify(b) }),
    login:          (b) => request('/auth/login',           { method:'POST', body:JSON.stringify(b) }),
    forgotPassword: (email) => request('/auth/forgot-password',  { method:'POST', body:JSON.stringify({ email }) }),
    verifyResetOtp: (b)     => request('/auth/verify-reset-otp', { method:'POST', body:JSON.stringify(b) }),
    resetPassword:  (b)     => request('/auth/reset-password',   { method:'POST', body:JSON.stringify(b) }),
    getProfile:     ()  => request('/auth/profile'),
    updateProfile:  (b) => request('/auth/profile',         { method:'PUT', body:JSON.stringify(b) }),
    changePassword: (b) => request('/auth/change-password', { method:'PUT', body:JSON.stringify(b) }),
  };

  const tasks = {
    getAll:           () => request('/tasks'),
    create:           (b)    => request('/tasks',                   { method:'POST', body:JSON.stringify(b) }),
    update:           (id,b) => request(`/tasks/${id}`,             { method:'PUT',  body:JSON.stringify(b) }),
    delete:           (id)   => request(`/tasks/${id}`,             { method:'DELETE' }),
    generateSchedule: ()     => request('/tasks/generate-schedule', { method:'POST' }),
    getDashboard:     ()     => request('/tasks/stats/dashboard'),
  };

  const subjects = {
    getAll:      ()        => request('/subjects'),
    create:      (fd)      => upload('/subjects', fd),
    update:      (id,b)    => request(`/subjects/${id}`,              { method:'PUT', body:JSON.stringify(b) }),
    delete:      (id)      => request(`/subjects/${id}`,              { method:'DELETE' }),
    toggleTopic: (sid,tid) => request(`/subjects/${sid}/topic/${tid}`, { method:'PUT' }),
    getProgress: (period)  => request(`/subjects/progress/${period}`),
  };

  return { getToken, getUser, setAuth, clearAuth, isLoggedIn, auth, tasks, subjects };
})();