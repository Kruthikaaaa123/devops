(function (global) {
  let allMyIncidents = [];

  async function loadStudentDashboard() {
    const user = global.CampusAuth.requireAuth(['student']);
    if (!user) return;

    document.getElementById('studentWelcomeName').textContent = user.name;
    document.getElementById('studentCampusId').textContent = user.campus_id_number || user.email;

    await Promise.all([fetchStudentIncidents(), loadStudentQrLocations()]);

    document.getElementById('studentStatusFilter').addEventListener('change', renderStudentTable);
    document.getElementById('studentSearchInput').addEventListener('input', renderStudentTable);
  }

  async function fetchStudentIncidents() {
    const api = global.CampusAPI;
    try {
      const res = await api.request('/incidents');
      allMyIncidents = res.data || [];

      const total = allMyIncidents.length;
      const pending = allMyIncidents.filter((i) => i.status === 'Pending').length;
      const inProgress = allMyIncidents.filter((i) => i.status === 'In Progress').length;
      const resolved = allMyIncidents.filter((i) => i.status === 'Resolved').length;

      document.getElementById('statTotal').textContent = total;
      document.getElementById('statPending').textContent = pending;
      document.getElementById('statProgress').textContent = inProgress;
      document.getElementById('statResolved').textContent = resolved;

      renderStudentTable();
    } catch (err) {
      api.showAlert('studentAlert', err.message, 'danger');
    }
  }

  function renderStudentTable() {
    const api = global.CampusAPI;
    const statusFilter = document.getElementById('studentStatusFilter').value;
    const search = document.getElementById('studentSearchInput').value.trim().toLowerCase();
    const tbody = document.getElementById('studentIncidentsBody');

    const filtered = allMyIncidents.filter((inc) => {
      if (statusFilter && inc.status !== statusFilter) return false;
      if (search) {
        const hay = `${inc.complaint_code} ${inc.title} ${inc.category} ${inc.location_name || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No complaints found matching your filters.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(
        (inc) => `
        <tr>
          <td><span class="fw-semibold text-primary">${api.escapeHtml(inc.complaint_code)}</span></td>
          <td>${api.escapeHtml(inc.title)}</td>
          <td>${api.escapeHtml(inc.category)}</td>
          <td>${api.escapeHtml(inc.location_name || inc.location_text || '—')}</td>
          <td>${api.statusBadge(inc.status)}</td>
          <td class="small text-muted">${api.formatDate(inc.created_at)}</td>
          <td class="text-end">
            <button class="btn btn-sm btn-outline-primary me-1" data-view-id="${inc.id}">Details</button>
            <a href="track-complaint.html?code=${encodeURIComponent(inc.complaint_code)}" class="btn btn-sm btn-outline-secondary">Track</a>
          </td>
        </tr>
      `
      )
      .join('');

    tbody.querySelectorAll('[data-view-id]').forEach((btn) => {
      btn.addEventListener('click', () => openIncidentModal(btn.getAttribute('data-view-id')));
    });
  }

  async function openIncidentModal(id) {
    const api = global.CampusAPI;
    try {
      const res = await api.request(`/incidents/${id}`);
      const inc = res.data;

      document.getElementById('modalIncidentCode').textContent = inc.complaint_code;
      document.getElementById('modalIncidentTitle').textContent = inc.title;
      document.getElementById('modalIncidentStatus').innerHTML = api.statusBadge(inc.status);
      document.getElementById('modalIncidentPriority').innerHTML = api.priorityBadge(inc.priority);
      document.getElementById('modalIncidentCategory').textContent = inc.category;
      document.getElementById('modalIncidentLocation').textContent = inc.location_name || inc.location_text || 'General Campus';
      document.getElementById('modalIncidentDepartment').textContent = inc.department_name || 'Pending Assignment';
      document.getElementById('modalIncidentStaff').textContent = inc.staff_name || 'Unassigned';
      document.getElementById('modalIncidentDesc').textContent = inc.description;
      document.getElementById('modalIncidentResolution').textContent = inc.resolution_notes || 'No resolution notes yet.';

      const imgWrap = document.getElementById('modalIncidentImageWrap');
      const img = document.getElementById('modalIncidentImage');
      if (inc.image_path) {
        img.src = api.resolveAssetUrl(inc.image_path);
        imgWrap.classList.remove('d-none');
      } else {
        imgWrap.classList.add('d-none');
      }

      const timeline = document.getElementById('modalIncidentUpdates');
      timeline.innerHTML = (inc.updates || [])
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

      const modal = new global.bootstrap.Modal(document.getElementById('studentDetailModal'));
      modal.show();
    } catch (err) {
      api.showAlert('studentAlert', err.message, 'danger');
    }
  }

  async function loadStudentQrLocations() {
    const container = document.getElementById('studentQrGrid');
    if (!container) return;
    try {
      const res = await global.CampusAPI.request('/locations');
      global.CampusIncidents.renderQrCards('studentQrGrid', res.data);
    } catch (_err) {
      container.innerHTML = '<div class="col-12 text-muted">Unable to load QR locations.</div>';
    }
  }

  document.addEventListener('DOMContentLoaded', loadStudentDashboard);
})(window);
