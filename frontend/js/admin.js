(function (global) {
  let incidentsCache = [];
  let departmentsCache = [];
  let staffCache = [];

  async function initAdminDashboard() {
    const user = global.CampusAuth.requireAuth(['admin']);
    if (!user) return;

    document.getElementById('adminWelcomeName').textContent = user.name;

    await Promise.all([
      loadAnalytics(),
      loadDepartmentsAndStaff(),
      loadIncidents(),
      loadUsers(),
      loadAdminQrLocations()
    ]);

    document.getElementById('adminStatusFilter').addEventListener('change', renderIncidentsTable);
    document.getElementById('adminCategoryFilter').addEventListener('change', renderIncidentsTable);
    document.getElementById('adminSearchInput').addEventListener('input', renderIncidentsTable);

    document.getElementById('adminAssignForm').addEventListener('submit', handleAssignSubmit);
    document.getElementById('adminStatusForm').addEventListener('submit', handleStatusSubmit);
    document.getElementById('adminDeptForm').addEventListener('submit', handleCreateDepartment);
    document.getElementById('adminStaffForm').addEventListener('submit', handleCreateStaff);
  }

  async function loadAnalytics() {
    const api = global.CampusAPI;
    try {
      const res = await api.request('/admin/analytics');
      const { summary, byStatus, byCategory } = res.data;

      document.getElementById('admTotal').textContent = summary.total || 0;
      document.getElementById('admPending').textContent = summary.pending || 0;
      document.getElementById('admProgress').textContent = summary.in_progress || 0;
      document.getElementById('admResolved').textContent = summary.resolved || 0;

      drawBarChart('statusChartCanvas', byStatus.map((r) => ({ label: r.status, value: Number(r.count) })), {
        Pending: '#d97706',
        'In Progress': '#0ea5e9',
        Resolved: '#16a34a',
        Rejected: '#dc2626'
      });

      drawBarChart('categoryChartCanvas', byCategory.map((r) => ({ label: r.category, value: Number(r.count) })));
    } catch (err) {
      api.showAlert('adminAlert', `Failed to load analytics: ${err.message}`, 'warning');
    }
  }

  function drawBarChart(canvasId, items, colorMap = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = (canvas.width = canvas.parentElement.clientWidth || 440);
    const height = (canvas.height = 220);

    ctx.clearRect(0, 0, width, height);
    if (!items || items.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '14px Segoe UI, sans-serif';
      ctx.fillText('No incident data yet', 20, 110);
      return;
    }

    const padding = { top: 24, right: 20, bottom: 48, left: 40 };
    const chartW = width - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;
    const maxVal = Math.max(...items.map((i) => i.value), 1);

    // Axis line
    ctx.strokeStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, padding.top + chartH);
    ctx.lineTo(padding.left + chartW, padding.top + chartH);
    ctx.stroke();

    const palette = ['#1d4ed8', '#0ea5e9', '#16a34a', '#d97706', '#7c3aed', '#dc2626', '#0d9488'];
    const barSlot = chartW / items.length;
    const barW = Math.min(48, barSlot * 0.6);

    items.forEach((item, idx) => {
      const barH = (item.value / maxVal) * (chartH - 10);
      const x = padding.left + idx * barSlot + (barSlot - barW) / 2;
      const y = padding.top + chartH - barH;

      ctx.fillStyle = colorMap[item.label] || palette[idx % palette.length];
      ctx.fillRect(x, y, barW, barH);

      // Value label
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(item.value), x + barW / 2, y - 6);

      // X label
      ctx.fillStyle = '#475569';
      ctx.font = '11px Segoe UI, sans-serif';
      const shortLabel = item.label.length > 11 ? `${item.label.slice(0, 10)}..` : item.label;
      ctx.fillText(shortLabel, x + barW / 2, padding.top + chartH + 18);
    });
  }

  async function loadDepartmentsAndStaff() {
    const api = global.CampusAPI;
    try {
      const [deptRes, staffRes] = await Promise.all([api.request('/departments'), api.request('/admin/staff')]);
      departmentsCache = deptRes.data || [];
      staffCache = staffRes.data || [];

      const assignDept = document.getElementById('assignDepartmentSelect');
      const staffDept = document.getElementById('newStaffDept');
      [assignDept, staffDept].forEach((sel) => {
        if (!sel) return;
        sel.innerHTML = '<option value="">-- Select Department --</option>';
        departmentsCache.forEach((d) => {
          const opt = document.createElement('option');
          opt.value = d.id;
          opt.textContent = `${d.name} (${d.code})`;
          sel.appendChild(opt);
        });
      });

      const assignStaff = document.getElementById('assignStaffSelect');
      if (assignStaff) {
        assignStaff.innerHTML = '<option value="">-- Select Staff Member --</option>';
        staffCache.forEach((s) => {
          const opt = document.createElement('option');
          opt.value = s.id;
          opt.textContent = `${s.name} — ${s.department_name} (${s.designation})`;
          assignStaff.appendChild(opt);
        });
      }

      renderDepartmentsTable();
      renderStaffTable();
    } catch (err) {
      api.showAlert('adminAlert', err.message, 'danger');
    }
  }

  function renderDepartmentsTable() {
    const api = global.CampusAPI;
    const tbody = document.getElementById('adminDepartmentsBody');
    if (!tbody) return;
    tbody.innerHTML = departmentsCache
      .map(
        (d) => `
        <tr>
          <td><span class="badge bg-secondary">${api.escapeHtml(d.code)}</span></td>
          <td class="fw-semibold">${api.escapeHtml(d.name)}</td>
          <td>${api.escapeHtml(d.head_name || '—')}</td>
          <td>${api.escapeHtml(d.contact_email || '—')}</td>
          <td>${d.staff_count || 0}</td>
          <td>${d.total_incidents || 0}</td>
        </tr>
      `
      )
      .join('');
  }

  function renderStaffTable() {
    const api = global.CampusAPI;
    const tbody = document.getElementById('adminStaffBody');
    if (!tbody) return;
    tbody.innerHTML = staffCache
      .map(
        (s) => `
        <tr>
          <td class="fw-semibold">${api.escapeHtml(s.name)}</td>
          <td>${api.escapeHtml(s.email)}</td>
          <td>${api.escapeHtml(s.department_name)}</td>
          <td>${api.escapeHtml(s.designation)}</td>
          <td>${s.is_available ? '<span class="badge bg-success-subtle text-success">Available</span>' : '<span class="badge bg-secondary">Busy</span>'}</td>
        </tr>
      `
      )
      .join('');
  }

  async function loadIncidents() {
    const api = global.CampusAPI;
    try {
      const res = await api.request('/incidents');
      incidentsCache = res.data || [];
      renderIncidentsTable();
    } catch (err) {
      api.showAlert('adminAlert', err.message, 'danger');
    }
  }

  function renderIncidentsTable() {
    const api = global.CampusAPI;
    const status = document.getElementById('adminStatusFilter').value;
    const category = document.getElementById('adminCategoryFilter').value;
    const search = document.getElementById('adminSearchInput').value.trim().toLowerCase();
    const tbody = document.getElementById('adminIncidentsBody');

    const filtered = incidentsCache.filter((inc) => {
      if (status && inc.status !== status) return false;
      if (category && inc.category !== category) return false;
      if (search) {
        const hay = `${inc.complaint_code} ${inc.title} ${inc.reporter_name} ${inc.department_name || ''} ${inc.location_name || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted py-4">No incidents found.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(
        (inc) => `
        <tr>
          <td><span class="fw-semibold text-primary">${api.escapeHtml(inc.complaint_code)}</span></td>
          <td>
            <div class="fw-semibold">${api.escapeHtml(inc.title)}</div>
            <small class="text-muted">By ${api.escapeHtml(inc.reporter_name)}</small>
          </td>
          <td>${api.escapeHtml(inc.category)}</td>
          <td>${api.escapeHtml(inc.location_name || inc.location_text || '—')}</td>
          <td>${api.priorityBadge(inc.priority)}</td>
          <td>${api.statusBadge(inc.status)}</td>
          <td>
            <div>${api.escapeHtml(inc.department_name || 'Unassigned')}</div>
            <small class="text-muted">${api.escapeHtml(inc.staff_name || '')}</small>
          </td>
          <td class="small text-muted">${api.formatDate(inc.created_at)}</td>
          <td class="text-end text-nowrap">
            <button class="btn btn-sm btn-outline-primary me-1" data-assign-id="${inc.id}">Assign</button>
            <button class="btn btn-sm btn-primary me-1" data-status-id="${inc.id}">Update</button>
            <button class="btn btn-sm btn-outline-danger" data-delete-id="${inc.id}">Delete</button>
          </td>
        </tr>
      `
      )
      .join('');

    tbody.querySelectorAll('[data-assign-id]').forEach((b) => {
      b.addEventListener('click', () => openAssignModal(b.getAttribute('data-assign-id')));
    });
    tbody.querySelectorAll('[data-status-id]').forEach((b) => {
      b.addEventListener('click', () => openStatusModal(b.getAttribute('data-status-id')));
    });
    tbody.querySelectorAll('[data-delete-id]').forEach((b) => {
      b.addEventListener('click', () => deleteIncidentById(b.getAttribute('data-delete-id')));
    });
  }

  function openAssignModal(id) {
    const inc = incidentsCache.find((i) => String(i.id) === String(id));
    if (!inc) return;
    document.getElementById('assignIncidentId').value = inc.id;
    document.getElementById('assignIncidentCode').textContent = `${inc.complaint_code} — ${inc.title}`;
    document.getElementById('assignDepartmentSelect').value = inc.department_id || '';
    document.getElementById('assignStaffSelect').value = inc.assigned_staff_id || '';
    document.getElementById('assignComment').value = '';
    new global.bootstrap.Modal(document.getElementById('adminAssignModal')).show();
  }

  async function handleAssignSubmit(e) {
    e.preventDefault();
    const api = global.CampusAPI;
    const id = document.getElementById('assignIncidentId').value;
    const department_id = document.getElementById('assignDepartmentSelect').value || null;
    const staff_id = document.getElementById('assignStaffSelect').value || null;
    const comment = document.getElementById('assignComment').value.trim();

    try {
      await api.request(`/incidents/${id}/assign`, {
        method: 'PUT',
        body: {
          department_id: department_id ? parseInt(department_id, 10) : null,
          staff_id: staff_id ? parseInt(staff_id, 10) : null,
          comment
        }
      });
      global.bootstrap.Modal.getInstance(document.getElementById('adminAssignModal')).hide();
      api.showAlert('adminAlert', 'Incident assigned successfully.', 'success');
      await Promise.all([loadIncidents(), loadAnalytics(), loadDepartmentsAndStaff()]);
    } catch (err) {
      api.showAlert('adminAssignAlert', err.message, 'danger');
    }
  }

  async function openStatusModal(id) {
    const api = global.CampusAPI;
    try {
      const res = await api.request(`/incidents/${id}`);
      const inc = res.data;

      document.getElementById('statusIncidentId').value = inc.id;
      document.getElementById('statusIncidentCode').textContent = inc.complaint_code;
      document.getElementById('statusIncidentTitle').textContent = inc.title;
      document.getElementById('statusIncidentDesc').textContent = inc.description;
      document.getElementById('statusSelect').value = inc.status;
      document.getElementById('statusResolutionNotes').value = inc.resolution_notes || '';
      document.getElementById('statusComment').value = '';

      const imgWrap = document.getElementById('statusIncidentImgWrap');
      const img = document.getElementById('statusIncidentImg');
      if (inc.image_path) {
        img.src = api.resolveAssetUrl(inc.image_path);
        imgWrap.classList.remove('d-none');
      } else {
        imgWrap.classList.add('d-none');
      }

      document.getElementById('statusTimeline').innerHTML = (inc.updates || [])
        .map(
          (u) => `
          <div class="cg-timeline-item">
            <div class="d-flex justify-content-between">
              <strong>${api.escapeHtml(u.new_status)}</strong>
              <small class="text-muted">${api.formatDate(u.created_at)}</small>
            </div>
            <p class="mb-0">${api.escapeHtml(u.comment)}</p>
            <small class="text-muted">${api.escapeHtml(u.updated_by_name)} (${api.escapeHtml(u.updated_by_role)})</small>
          </div>
        `
        )
        .join('');

      new global.bootstrap.Modal(document.getElementById('adminStatusModal')).show();
    } catch (err) {
      api.showAlert('adminAlert', err.message, 'danger');
    }
  }

  async function handleStatusSubmit(e) {
    e.preventDefault();
    const api = global.CampusAPI;
    const id = document.getElementById('statusIncidentId').value;
    const status = document.getElementById('statusSelect').value;
    const resolution_notes = document.getElementById('statusResolutionNotes').value.trim();
    const comment = document.getElementById('statusComment').value.trim();

    try {
      await api.request(`/incidents/${id}/status`, {
        method: 'PUT',
        body: { status, resolution_notes, comment }
      });
      global.bootstrap.Modal.getInstance(document.getElementById('adminStatusModal')).hide();
      api.showAlert('adminAlert', 'Complaint status and notes updated.', 'success');
      await Promise.all([loadIncidents(), loadAnalytics()]);
    } catch (err) {
      api.showAlert('adminStatusAlert', err.message, 'danger');
    }
  }

  async function deleteIncidentById(id) {
    if (!global.confirm('Are you sure you want to delete this incident permanently?')) {
      return;
    }
    const api = global.CampusAPI;
    try {
      await api.request(`/incidents/${id}`, { method: 'DELETE' });
      api.showAlert('adminAlert', 'Incident deleted.', 'success');
      await Promise.all([loadIncidents(), loadAnalytics()]);
    } catch (err) {
      api.showAlert('adminAlert', err.message, 'danger');
    }
  }

  async function loadUsers() {
    const api = global.CampusAPI;
    const tbody = document.getElementById('adminUsersBody');
    if (!tbody) return;
    try {
      const res = await api.request('/admin/users');
      tbody.innerHTML = (res.data || [])
        .map(
          (u) => `
          <tr>
            <td class="fw-semibold">${api.escapeHtml(u.name)}</td>
            <td>${api.escapeHtml(u.email)}</td>
            <td><span class="badge bg-info-subtle text-dark text-uppercase">${api.escapeHtml(u.role)}</span></td>
            <td>${api.escapeHtml(u.campus_id_number || '—')}</td>
            <td>${u.is_active ? '<span class="badge bg-success-subtle text-success">Active</span>' : '<span class="badge bg-danger-subtle text-danger">Inactive</span>'}</td>
            <td class="text-end">
              <button class="btn btn-sm btn-outline-secondary" data-toggle-user="${u.id}" data-active="${u.is_active ? 1 : 0}">
                ${u.is_active ? 'Deactivate' : 'Activate'}
              </button>
            </td>
          </tr>
        `
        )
        .join('');

      tbody.querySelectorAll('[data-toggle-user]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const userId = btn.getAttribute('data-toggle-user');
          const currentlyActive = btn.getAttribute('data-active') === '1';
          try {
            await api.request(`/admin/users/${userId}`, {
              method: 'PUT',
              body: { is_active: !currentlyActive }
            });
            loadUsers();
          } catch (err) {
            api.showAlert('adminAlert', err.message, 'danger');
          }
        });
      });
    } catch (err) {
      api.showAlert('adminAlert', err.message, 'danger');
    }
  }

  async function handleCreateDepartment(e) {
    e.preventDefault();
    const api = global.CampusAPI;
    try {
      await api.request('/departments', {
        method: 'POST',
        body: {
          name: document.getElementById('newDeptName').value.trim(),
          code: document.getElementById('newDeptCode').value.trim(),
          head_name: document.getElementById('newDeptHead').value.trim() || null,
          contact_email: document.getElementById('newDeptEmail').value.trim() || null
        }
      });
      e.target.reset();
      api.showAlert('adminAlert', 'Department created.', 'success');
      await loadDepartmentsAndStaff();
    } catch (err) {
      api.showAlert('adminAlert', err.message, 'danger');
    }
  }

  async function handleCreateStaff(e) {
    e.preventDefault();
    const api = global.CampusAPI;
    try {
      await api.request('/admin/staff', {
        method: 'POST',
        body: {
          name: document.getElementById('newStaffName').value.trim(),
          email: document.getElementById('newStaffEmail').value.trim(),
          department_id: parseInt(document.getElementById('newStaffDept').value, 10),
          designation: document.getElementById('newStaffDesignation').value.trim()
        }
      });
      e.target.reset();
      api.showAlert('adminAlert', 'Staff member added.', 'success');
      await loadDepartmentsAndStaff();
    } catch (err) {
      api.showAlert('adminAlert', err.message, 'danger');
    }
  }

  async function loadAdminQrLocations() {
    try {
      const res = await global.CampusAPI.request('/locations');
      global.CampusIncidents.renderQrCards('adminQrGallery', res.data);
    } catch (_err) {
      // ignore if offline
    }
  }

  document.addEventListener('DOMContentLoaded', initAdminDashboard);
})(window);
