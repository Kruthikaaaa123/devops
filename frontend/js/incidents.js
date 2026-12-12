(function (global) {
  function buildLocationReportUrl(location) {
    const base = `${global.location.origin}${global.location.pathname.replace(/[^/]*$/, '')}`;
    return `${base}report-incident.html?location=${encodeURIComponent(location.qr_slug)}&code=${encodeURIComponent(location.code)}`;
  }

  function renderQrCards(containerId, locations) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!locations || locations.length === 0) {
      container.innerHTML = '<div class="col-12 text-muted">No campus locations available.</div>';
      return;
    }

    container.innerHTML = '';
    locations.forEach((loc) => {
      const reportUrl = buildLocationReportUrl(loc);
      const col = document.createElement('div');
      col.className = 'col-sm-6 col-md-4 col-lg-3';
      col.innerHTML = `
        <div class="cg-qr-box h-100 d-flex flex-column justify-content-between">
          <div>
            <span class="badge bg-primary-subtle text-primary mb-2">${global.CampusAPI.escapeHtml(loc.code)}</span>
            <h6 class="fw-bold mb-1">${global.CampusAPI.escapeHtml(loc.name)}</h6>
            <p class="small text-muted mb-2">${global.CampusAPI.escapeHtml(loc.building)}${loc.floor ? ` • ${global.CampusAPI.escapeHtml(loc.floor)}` : ''}</p>
            <div class="cg-qr-canvas my-2" id="qr-target-${loc.id}"></div>
          </div>
          <div class="mt-2">
            <a href="${reportUrl}" class="btn btn-sm btn-outline-primary w-100">Simulate QR Scan</a>
          </div>
        </div>
      `;
      container.appendChild(col);

      const qrEl = document.getElementById(`qr-target-${loc.id}`);
      if (qrEl && typeof global.QRCode === 'function') {
        new global.QRCode(qrEl, {
          text: reportUrl,
          width: 128,
          height: 128,
          colorDark: '#0f172a',
          colorLight: '#ffffff',
          correctLevel: global.QRCode.CorrectLevel.M
        });
      }
    });
  }

  async function initLandingQrGallery() {
    const gallery = document.getElementById('landingQrGallery');
    if (!gallery) return;

    try {
      const res = await global.CampusAPI.request('/locations');
      renderQrCards('landingQrGallery', res.data);
    } catch (_err) {
      gallery.innerHTML = '<div class="col-12"><div class="alert alert-info mb-0">Start the backend server to dynamically load campus QR locations from MySQL.</div></div>';
    }
  }

  async function initReportPage() {
    const form = document.getElementById('reportIncidentForm');
    if (!form) return;

    const user = global.CampusAuth.requireAuth(['student', 'faculty', 'admin']);
    if (!user) return;

    const locationSelect = document.getElementById('incidentLocation');
    const detectedBanner = document.getElementById('qrDetectedBanner');
    const detectedText = document.getElementById('qrDetectedText');
    const imageInput = document.getElementById('incidentImage');
    const previewWrap = document.getElementById('imagePreviewWrap');
    const previewImg = document.getElementById('imagePreview');

    let locations = [];
    try {
      const res = await global.CampusAPI.request('/locations');
      locations = res.data || [];
      locations.forEach((loc) => {
        const opt = document.createElement('option');
        opt.value = loc.id;
        opt.dataset.code = loc.code;
        opt.dataset.slug = loc.qr_slug;
        opt.textContent = `${loc.name} (${loc.building}${loc.floor ? `, ${loc.floor}` : ''})`;
        locationSelect.appendChild(opt);
      });
    } catch (err) {
      global.CampusAPI.showAlert('reportAlert', `Could not load campus locations: ${err.message}`, 'warning');
    }

    function applyLocationByIdentifier(identifier) {
      if (!identifier) return false;
      const norm = identifier.trim().toLowerCase();
      const matched = locations.find(
        (l) => l.qr_slug.toLowerCase() === norm || l.code.toLowerCase() === norm || String(l.id) === norm
      );
      if (matched) {
        locationSelect.value = String(matched.id);
        detectedText.textContent = `${matched.name} (${matched.code} • ${matched.building})`;
        detectedBanner.classList.remove('d-none');
        return true;
      }
      return false;
    }

    // Check URL query params from scanned QR code
    const params = new URLSearchParams(global.location.search);
    const qrParam = params.get('location') || params.get('code');
    if (qrParam) {
      applyLocationByIdentifier(qrParam);
    }

    // Manual / QR URL parser button
    const applyQrBtn = document.getElementById('applyQrInputBtn');
    const qrManualInput = document.getElementById('qrManualInput');
    if (applyQrBtn && qrManualInput) {
      applyQrBtn.addEventListener('click', () => {
        const raw = qrManualInput.value.trim();
        if (!raw) return;
        let identifier = raw;
        try {
          if (raw.startsWith('http://') || raw.startsWith('https://')) {
            const parsed = new URL(raw);
            identifier = parsed.searchParams.get('location') || parsed.searchParams.get('code') || raw;
          }
        } catch (_e) {
          // treat as code/slug
        }
        if (!applyLocationByIdentifier(identifier)) {
          global.CampusAPI.showAlert('reportAlert', `No campus location matched QR input "${raw}".`, 'warning');
        } else {
          global.CampusAPI.clearAlert('reportAlert');
        }
      });
    }

    // Optional live camera QR scanner (uses browser BarcodeDetector when supported)
    const startCamBtn = document.getElementById('startQrCameraBtn');
    const stopCamBtn = document.getElementById('stopQrCameraBtn');
    const videoEl = document.getElementById('qrCameraVideo');
    const camContainer = document.getElementById('qrCameraContainer');
    let activeStream = null;
    let scanTimer = null;

    function stopCamera() {
      if (scanTimer) {
        clearInterval(scanTimer);
        scanTimer = null;
      }
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
        activeStream = null;
      }
      if (camContainer) camContainer.classList.add('d-none');
    }

    if (startCamBtn && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      startCamBtn.addEventListener('click', async () => {
        try {
          activeStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          videoEl.srcObject = activeStream;
          camContainer.classList.remove('d-none');

          if ('BarcodeDetector' in global) {
            const detector = new global.BarcodeDetector({ formats: ['qr_code'] });
            scanTimer = setInterval(async () => {
              try {
                const codes = await detector.detect(videoEl);
                if (codes && codes.length > 0) {
                  qrManualInput.value = codes[0].rawValue;
                  applyQrBtn.click();
                  stopCamera();
                }
              } catch (_err) {
                // ignore frame errors
              }
            }, 500);
          } else {
            global.CampusAPI.showAlert(
              'reportAlert',
              'Camera opened. Your browser does not support native BarcodeDetector; paste the QR URL or select a location below.',
              'info'
            );
          }
        } catch (err) {
          global.CampusAPI.showAlert('reportAlert', `Camera access unavailable: ${err.message}`, 'warning');
        }
      });
    }

    if (stopCamBtn) {
      stopCamBtn.addEventListener('click', stopCamera);
    }

    // Image upload preview
    if (imageInput) {
      imageInput.addEventListener('change', () => {
        const file = imageInput.files[0];
        if (!file) {
          previewWrap.classList.add('d-none');
          return;
        }
        const reader = new FileReader();
        reader.onload = (ev) => {
          previewImg.src = ev.target.result;
          previewWrap.classList.remove('d-none');
        };
        reader.readAsDataURL(file);
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      global.CampusAPI.clearAlert('reportAlert');

      const submitBtn = document.getElementById('submitIncidentBtn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting Complaint...';

      try {
        const fd = new FormData();
        fd.append('title', document.getElementById('incidentTitle').value.trim());
        fd.append('category', document.getElementById('incidentCategory').value);
        fd.append('priority', document.getElementById('incidentPriority').value);
        fd.append('description', document.getElementById('incidentDescription').value.trim());

        if (locationSelect.value) {
          fd.append('location_id', locationSelect.value);
        }
        const extraLoc = document.getElementById('incidentLocationText').value.trim();
        if (extraLoc) {
          fd.append('location_text', extraLoc);
        }
        if (imageInput && imageInput.files[0]) {
          fd.append('image', imageInput.files[0]);
        }

        const res = await global.CampusAPI.request('/incidents', {
          method: 'POST',
          body: fd
        });

        const created = res.data;
        document.getElementById('generatedComplaintCode').textContent = created.complaint_code;
        document.getElementById('trackCreatedLink').href = `track-complaint.html?code=${encodeURIComponent(created.complaint_code)}`;
        document.getElementById('dashboardCreatedLink').href = global.CampusAuth.getDashboardUrl(user.role);

        const modalEl = document.getElementById('complaintSuccessModal');
        const modal = new global.bootstrap.Modal(modalEl);
        modal.show();
        form.reset();
        previewWrap.classList.add('d-none');
        detectedBanner.classList.add('d-none');
      } catch (err) {
        global.CampusAPI.showAlert('reportAlert', err.message, 'danger');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Incident Report';
      }
    });
  }

  async function initTrackPage() {
    const form = document.getElementById('trackSearchForm');
    if (!form) return;

    const codeInput = document.getElementById('trackCodeInput');
    const resultCard = document.getElementById('trackResultCard');

    async function loadComplaint(code) {
      global.CampusAPI.clearAlert('trackAlert');
      resultCard.classList.add('d-none');
      if (!code) return;

      try {
        const res = await global.CampusAPI.request(`/incidents/track/${encodeURIComponent(code.trim())}`);
        const inc = res.data;
        const api = global.CampusAPI;

        document.getElementById('trkCode').textContent = inc.complaint_code;
        document.getElementById('trkTitle').textContent = inc.title;
        document.getElementById('trkStatusBadge').innerHTML = api.statusBadge(inc.status);
        document.getElementById('trkPriorityBadge').innerHTML = api.priorityBadge(inc.priority);
        document.getElementById('trkCategory').textContent = inc.category;
        document.getElementById('trkLocation').textContent = inc.location_name
          ? `${inc.location_name}${inc.location_text ? ` (${inc.location_text})` : ''}`
          : (inc.location_text || 'Campus General');
        document.getElementById('trkDepartment').textContent = inc.department_name || 'Pending Assignment';
        document.getElementById('trkStaff').textContent = inc.staff_name ? `${inc.staff_name} (${inc.staff_designation || 'Staff'})` : 'Unassigned';
        document.getElementById('trkCreatedAt').textContent = api.formatDate(inc.created_at);
        document.getElementById('trkDescription').textContent = inc.description;
        document.getElementById('trkResolutionNotes').textContent = inc.resolution_notes || 'No resolution notes added yet.';

        const imgWrap = document.getElementById('trkImageWrap');
        const imgEl = document.getElementById('trkImage');
        if (inc.image_path) {
          imgEl.src = api.resolveAssetUrl(inc.image_path);
          imgWrap.classList.remove('d-none');
        } else {
          imgWrap.classList.add('d-none');
        }

        // Update Stepper
        const stepPending = document.getElementById('stepPending');
        const stepProgress = document.getElementById('stepProgress');
        const stepResolved = document.getElementById('stepResolved');
        [stepPending, stepProgress, stepResolved].forEach((s) => s.classList.remove('done', 'active', 'rejected'));

        if (inc.status === 'Pending') {
          stepPending.classList.add('active');
        } else if (inc.status === 'In Progress') {
          stepPending.classList.add('done');
          stepProgress.classList.add('active');
        } else if (inc.status === 'Resolved') {
          stepPending.classList.add('done');
          stepProgress.classList.add('done');
          stepResolved.classList.add('done');
        } else if (inc.status === 'Rejected') {
          stepPending.classList.add('done');
          stepResolved.classList.add('rejected');
        }

        // Timeline updates
        const timelineEl = document.getElementById('trkTimeline');
        if (inc.updates && inc.updates.length > 0) {
          timelineEl.innerHTML = inc.updates
            .map(
              (u) => `
              <div class="cg-timeline-item">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <strong>${api.escapeHtml(u.new_status)}</strong>
                  <small class="text-muted">${api.formatDate(u.created_at)}</small>
                </div>
                <p class="mb-1">${api.escapeHtml(u.comment)}</p>
                <small class="text-muted">By ${api.escapeHtml(u.updated_by_name)} (${api.escapeHtml(u.updated_by_role)})</small>
              </div>
            `
            )
            .join('');
        } else {
          timelineEl.innerHTML = '<p class="text-muted mb-0">No status updates yet.</p>';
        }

        resultCard.classList.remove('d-none');
      } catch (err) {
        apiShowTrackError(err.message);
      }
    }

    function apiShowTrackError(msg) {
      global.CampusAPI.showAlert('trackAlert', msg, 'warning');
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      loadComplaint(codeInput.value);
    });

    const params = new URLSearchParams(global.location.search);
    const initialCode = params.get('code');
    if (initialCode) {
      codeInput.value = initialCode;
      loadComplaint(initialCode);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initLandingQrGallery();
    initReportPage();
    initTrackPage();
  });

  global.CampusIncidents = {
    renderQrCards,
    buildLocationReportUrl
  };
})(window);
