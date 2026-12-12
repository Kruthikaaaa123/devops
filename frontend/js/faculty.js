(function (global) {
  let facultyIncidents = [];

  async function initFacultyDashboard() {
    const user = global.CampusAuth.requireAuth(['faculty']);
    if (!user) return;

    document.getElementById('facultyWelcomeName').textContent = user.name;
    document.getElementById('facultyDeptBadge').textContent = user.department_name || 'All Campus Scope';

    await fetchFacultyIncidents();

    document.getElementById('facultyStatusFilter').addEventListener('change', renderFacultyTable);
    document.getElementById('facultySearchInput').addEventListener('input', renderFacultyTable);

    const statusForm = document.getElementById('facultyUpdateForm');
    if (statusForm) {
      statusForm.addEventListener('submit', handleFacultyUpdate);
    }
  }

  async function fetchFacultyIncidents() {
    const api = global.CampusAPI;
    try {
      const res = await api.request('/incidents');
      facultyIncidents = res.data || [];

      document.getElementById('facStatTotal').textContent = facultyIncidents.length;
      document.getElementById('facStatPending').textContent = facultyIncidents.filter((i) => i.status === 'Pending').length;
      document.getElementById('facStatProgress').textContent = facultyIncidents.filter((i) => i.status === 'In Progress').length;
      document.getElementById('facStatResolved').textContent = facultyIncidents.filter((i) => i.status === 'Resolved').length;

      renderFacultyTable();
    } catch (err) {
      api.showAlert('facultyAlert', err.message, 'danger');
    }
  }

  function renderFacultyTable() {
    const api = global.CampusAPI;
    const status = document.getElementById('facultyStatusFilter').value;
    const search = document.getElementById('facultySearchInput').value.trim().toLowerCase();
    const tbody = document.getElementById('facultyIncidentsBody');

    const filtered = facultyIncidents.filter((inc) => {
      if (status && inc.status !== status) return false;
      if (search) {
        const hay = `${inc.complaint_code} ${inc.title} ${inc.reporter_name} ${inc.location_name || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-4">No incidents found.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(
        (inc) => `
        <tr>
          <td><span class="fw-semibold text-primary">${api.escapeHtml(inc.complaint_code)}</span></td>
          <td>${api.escapeHtml(inc.title)}</td>
          <td>${api.escapeHtml(inc.reporter_name)}</td>
          <td>${api.escapeHtml(inc.location_name || inc.location_text || '—')}</td>
          <td>${api.priorityBadge(inc.priority)}</td>
          <td>${api.statusBadge(inc.status)}</td>
          <td class="small text-muted">${api.formatDate(inc.created_at)}</td>
          <td class="text-end">
            <button class="btn btn-sm btn-primary" data-manage-id="${inc.id}">Inspect & Update</button>
          </td>
        </tr>
      `
      )
      .join('');

    tbody.querySelectorAll('[data-manage-id]').forEach((btn) => {
      btn.addEventListener('click', () => openFacultyModal(btn.getAttribute('data-manage-id')));
    });
  }

  async function openFacultyModal(id) {
    const api = global.CampusAPI;
    try {
      const res = await api.request(`/incidents/${id}`);
      const inc = res.data;

      document.getElementById('facModalIncidentId').value = inc.id;
      document.getElementById('facModalCode').textContent = inc.complaint_code;
      document.getElementById('facModalTitle').textContent = inc.title;
      document.getElementById('facModalReporter').textContent = `${inc.reporter_name} (${inc.reporter_email})`;
      document.getElementById('facModalLocation').textContent = inc.location_name || inc.location_text || 'General';
      document.getElementById('facModalDesc').textContent = inc.description;
      document.getElementById('facModalDept').textContent = inc.department_name || 'Unassigned';
      document.getElementById('facModalStatusSelect').value = inc.status === 'Rejected' ? 'In Progress' : inc.status;
      document.getElementById('facModalNotes').value = inc.resolution_notes || '';
      document.getElementById('facModalComment').value = '';

      const imgWrap = document.getElementById('facModalImgWrap');
      const img = document.getElementById('facModalImg');
      if (inc.image_path) {
        img.src = api.resolveAssetUrl(inc.image_path);
        imgWrap.classList.remove('d-none');
      } else {
        imgWrap.classList.add('d-none');
      }

      const timeline = document.getElementById('facModalTimeline');
      timeline.innerHTML = (inc.updates || [])
        .map(
          (u) => `
          <div class="cg-timeline-item">
            <div class="d-flex justify-content-between">
              <strong>${api.escapeHtml(u.new_status)}</strong>
              <small class="text-muted">${api.formatDate(u.created_at)}</small>
            </div>
            <p class="mb-0">${api.escapeHtml(u.comment)}</p>
            <small class="text-muted">${api.escapeHtml(u.updated_by_name)}</small>
          </div>
        `
        )
        .join('');

      const modal = new global.bootstrap.Modal(document.getElementById('facultyDetailModal'));
      modal.show();
    } catch (err) {
      api.showAlert('facultyAlert', err.message, 'danger');
    }
  }

  async function handleFacultyUpdate(e) {
    e.preventDefault();
    const api = global.CampusAPI;
    const id = document.getElementById('facModalIncidentId').value;
    const status = document.getElementById('facModalStatusSelect').value;
    const resolution_notes = document.getElementById('facModalNotes').value.trim();
    const comment = document.getElementById('facModalComment').value.trim();

    try {
      await api.request(`/incidents/${id}/status`, {
        method: 'PUT',
        body: { status, resolution_notes, comment: comment || `Updated by faculty to ${status}` }
      });

      const modalEl = document.getElementById('facultyDetailModal');
      global.bootstrap.Modal.getInstance(modalEl).hide();
      api.showAlert('facultyAlert', 'Complaint status updated successfully.', 'success');
      await fetchFacultyIncidents();
    } catch (err) {
      api.showAlert('facultyModalAlert', err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', initFacultyDashboard);
})(window);
