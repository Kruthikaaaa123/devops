(function (global) {
  const DASHBOARD_BY_ROLE = {
    student: 'student-dashboard.html',
    faculty: 'faculty-dashboard.html',
    admin: 'admin-dashboard.html'
  };

  function getDashboardUrl(role) {
    return DASHBOARD_BY_ROLE[role] || 'index.html';
  }

  function requireAuth(allowedRoles = []) {
    const token = global.CampusAPI.getToken();
    const user = global.CampusAPI.getStoredUser();

    if (!token || !user) {
      global.location.href = 'login.html';
      return null;
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
      global.location.href = getDashboardUrl(user.role);
      return null;
    }

    return user;
  }

  function bindUserHeader() {
    const user = global.CampusAPI.getStoredUser();
    const nameEl = document.getElementById('navUserName');
    const roleEl = document.getElementById('navUserRole');
    const dashLink = document.getElementById('navDashboardLink');
    const loginBtn = document.getElementById('navLoginBtn');
    const logoutBtn = document.getElementById('navLogoutBtn');

    if (user) {
      if (nameEl) nameEl.textContent = user.name;
      if (roleEl) roleEl.textContent = user.role.toUpperCase();
      if (dashLink) {
        dashLink.href = getDashboardUrl(user.role);
        dashLink.classList.remove('d-none');
      }
      if (loginBtn) loginBtn.classList.add('d-none');
      if (logoutBtn) logoutBtn.classList.remove('d-none');
    } else {
      if (dashLink) dashLink.classList.add('d-none');
      if (loginBtn) loginBtn.classList.remove('d-none');
      if (logoutBtn) logoutBtn.classList.add('d-none');
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        logout();
      });
    }

    const sidebarLogout = document.getElementById('sidebarLogoutBtn');
    if (sidebarLogout) {
      sidebarLogout.addEventListener('click', (e) => {
        e.preventDefault();
        logout();
      });
    }
  }

  function logout() {
    global.CampusAPI.clearSession();
    global.location.href = 'login.html';
  }

  async function initLoginPage() {
    const form = document.getElementById('loginForm');
    if (!form) return;

    // Quick-fill demo credentials buttons
    document.querySelectorAll('[data-demo-email]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('loginEmail').value = btn.getAttribute('data-demo-email');
        document.getElementById('loginPassword').value = btn.getAttribute('data-demo-password');
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      global.CampusAPI.clearAlert('authAlert');
      const submitBtn = document.getElementById('loginSubmitBtn');
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';

      try {
        const res = await global.CampusAPI.request('/auth/login', {
          method: 'POST',
          body: { email, password },
          skipAuthRedirect: true
        });

        global.CampusAPI.setSession(res.data.token, res.data.user);
        const params = new URLSearchParams(global.location.search);
        const nextUrl = params.get('next');
        global.location.href = nextUrl || getDashboardUrl(res.data.user.role);
      } catch (err) {
        global.CampusAPI.showAlert('authAlert', err.message, 'danger');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In';
      }
    });
  }

  async function initRegisterPage() {
    const form = document.getElementById('registerForm');
    if (!form) return;

    // Populate departments dropdown if present
    const deptSelect = document.getElementById('regDepartment');
    if (deptSelect) {
      try {
        const deptRes = await global.CampusAPI.request('/departments');
        deptRes.data.forEach((d) => {
          const opt = document.createElement('option');
          opt.value = d.id;
          opt.textContent = d.name;
          deptSelect.appendChild(opt);
        });
      } catch (_err) {
        // Non-blocking if backend is offline during static inspection
      }
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      global.CampusAPI.clearAlert('authAlert');
      const submitBtn = document.getElementById('registerSubmitBtn');

      const password = document.getElementById('regPassword').value;
      const confirmPassword = document.getElementById('regConfirmPassword').value;
      if (password !== confirmPassword) {
        global.CampusAPI.showAlert('authAlert', 'Passwords do not match.', 'warning');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';

      try {
        const res = await global.CampusAPI.request('/auth/register', {
          method: 'POST',
          body: {
            name: document.getElementById('regName').value.trim(),
            email: document.getElementById('regEmail').value.trim(),
            password,
            campus_id_number: document.getElementById('regCampusId').value.trim() || null,
            phone: document.getElementById('regPhone').value.trim() || null,
            department_id: deptSelect && deptSelect.value ? parseInt(deptSelect.value, 10) : null
          }
        });

        global.CampusAPI.setSession(res.data.token, res.data.user);
        global.CampusAPI.showAlert('authAlert', 'Account created! Redirecting to your Student Dashboard...', 'success');
        setTimeout(() => {
          global.location.href = getDashboardUrl(res.data.user.role);
        }, 900);
      } catch (err) {
        global.CampusAPI.showAlert('authAlert', err.message, 'danger');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Student Account';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindUserHeader();
    initLoginPage();
    initRegisterPage();
  });

  global.CampusAuth = {
    requireAuth,
    logout,
    getDashboardUrl,
    bindUserHeader
  };
})(window);
