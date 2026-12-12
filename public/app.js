const $ = (selector) => document.querySelector(selector);
const API = '/api';
const reportModal = $('#reportModal');
let citizenToken = sessionStorage.getItem('citizenToken');
let currentUser = null;

async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (citizenToken) headers.set('Authorization', `Bearer ${citizenToken}`);
    const response = await fetch(API + path, { ...options, headers });
    const data = await response.json().catch(() => ({ message: 'Unexpected server response' }));
    if (!response.ok) throw new Error(data.message || 'Request failed');
    return data;
}

function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, (char) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
}

function updateAccountUI() {
    $('#logoutBtn').hidden = !currentUser;
    $('#accountBtn').textContent = currentUser ? 'My Dashboard' : 'Login';
    $('#myReportsMessage').textContent = currentUser
        ? `Reports submitted by ${currentUser.name}. Open your dashboard to view and track them.`
        : 'Sign in to see reports submitted from your account.';
    loadMyReports();
}

function endSession() {
    citizenToken = null;
    currentUser = null;
    sessionStorage.removeItem('citizenToken');
    updateAccountUI();
}

$('#logoutBtn').addEventListener('click', endSession);

function closeReport() {
    reportModal.classList.remove('active');
    document.body.style.overflow = '';
}

async function openReport() {
    if (!citizenToken) {
        window.location.assign('/login.html?next=report');
        return;
    }
    try {
        if (!currentUser) currentUser = (await request('/auth/me')).user;
        $('#signedInReporter').textContent = `Submitting as ${currentUser.name} (${currentUser.email})`;
        reportModal.classList.add('active');
        document.body.style.overflow = 'hidden';
        $('#problem').focus();
    } catch {
        endSession();
        window.location.assign('/login.html?next=report');
    }
}

$('#reportBtn').addEventListener('click', openReport);
$('#closeReport').addEventListener('click', closeReport);
reportModal.addEventListener('click', (event) => {
    if (event.target === reportModal) closeReport();
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeReport();
});
$('#learnBtn').addEventListener('click', () => $('#how').scrollIntoView({ behavior: 'smooth' }));

async function restoreSession() {
    const params = new URLSearchParams(window.location.search);
    if (!citizenToken) {
        updateAccountUI();
        if (params.get('report') === '1') window.location.replace('/login.html?next=report');
        return;
    }
    try {
        const { user } = await request('/auth/me');
        currentUser = user;
        updateAccountUI();
        if (params.get('report') === '1') openReport();
    } catch {
        endSession();
        if (params.get('report') === '1') window.location.replace('/login.html?next=report');
    }
}

function showTrack(reportId) {
    const box = $('#trackResult');
    box.className = 'track-empty';
    box.textContent = 'Looking up report…';

    request('/reports/' + encodeURIComponent(reportId.trim())).then(({ report }) => {
        const statuses = ['Submitted', 'Under Review', 'In Progress', 'Resolved'];
        const currentStep = statuses.indexOf(report.status);
        box.className = 'track-result';
        box.innerHTML = `
            <h3>Report ${escapeHtml(report.reportId)}</h3>
            <div class="report-meta">
                <div><strong>Type</strong>${escapeHtml(report.problem)}</div>
                <div><strong>Status</strong>${escapeHtml(report.status)}</div>
                <div><strong>Location</strong>${escapeHtml(report.location)}</div>
                <div><strong>Submitted</strong>${new Date(report.createdAt).toLocaleString()}</div>
                <div><strong>Description</strong>${escapeHtml(report.description)}</div>
                ${report.adminNote ? `<div><strong>Latest update</strong>${escapeHtml(report.adminNote)}</div>` : ''}
            </div>
            <div class="timeline">
                ${statuses.map((status, index) => `
                    <div class="timeline-step ${currentStep >= index ? 'active' : ''}">
                        <div class="timeline-dot"><i class="fa-solid ${currentStep >= index ? 'fa-check' : 'fa-circle'}"></i></div>
                        <span>${escapeHtml(status)}</span>
                    </div>`).join('')}
            </div>`;
    }).catch((error) => {
        box.className = 'track-empty';
        box.textContent = error.message;
    });
}

$('#trackForm').addEventListener('submit', (event) => {
    event.preventDefault();
    showTrack($('#trackReportId').value);
});

function loadMyReports() {
    const list = $('#myReportsList');
    if (!citizenToken) {
        list.innerHTML = '<div class="no-reports"><i class="fa-solid fa-user-lock"></i><p>Sign in to view and track your submitted reports.</p><a class="view-report-btn" href="/login.html">Login</a></div>';
        return;
    }

    list.innerHTML = '<div class="no-reports"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading your reports…</p></div>';
    request('/reports/mine').then(({ reports }) => {
        if (!reports.length) {
            list.innerHTML = '<div class="no-reports"><i class="fa-solid fa-clipboard-list"></i><p>You have not submitted any reports yet.</p><button class="view-report-btn" type="button" data-new-report>Report a Problem</button></div>';
            list.querySelector('[data-new-report]').addEventListener('click', openReport);
            return;
        }
        list.innerHTML = reports.map((report) => `
            <article class="report-history-card">
                <h3>${escapeHtml(report.problem)}</h3>
                <span class="report-id">${escapeHtml(report.reportId)}</span>
                <p><i class="fa-solid fa-location-dot"></i> ${escapeHtml(report.location)}</p>
                <p><i class="fa-solid fa-calendar"></i> ${new Date(report.createdAt).toLocaleDateString()}</p>
                <span class="status-badge">${escapeHtml(report.status)}</span>
                <button class="view-report-btn" type="button" data-track-id="${escapeHtml(report.reportId)}">Track this report</button>
            </article>`).join('');
        list.querySelectorAll('[data-track-id]').forEach((button) => {
            button.addEventListener('click', () => {
                $('#trackReportId').value = button.dataset.trackId;
                $('#track-report').scrollIntoView({ behavior: 'smooth' });
                showTrack(button.dataset.trackId);
            });
        });
    }).catch((error) => {
        if (error.message.toLowerCase().includes('sign in')) endSession();
        else list.innerHTML = `<div class="no-reports"><p>${escapeHtml(error.message)}</p></div>`;
    });
}

$('#reportForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!citizenToken) {
        closeReport();
        window.location.assign('/login.html?next=report');
        return;
    }
    const form = event.currentTarget;
    const message = $('#formMessage');
    const submitButton = form.querySelector('[type="submit"]');
    const formData = new FormData();
    for (const field of ['problem', 'description', 'location']) {
        formData.append(field, $('#' + field).value.trim());
    }
    if ($('#photo').files[0]) formData.append('photo', $('#photo').files[0]);

    submitButton.disabled = true;
    message.textContent = 'Submitting report…';
    try {
        const { report } = await request('/reports', { method: 'POST', body: formData });
        const successText = `Report submitted. Tracking ID: ${report.reportId}`;
        $('#trackReportId').value = report.reportId;
        form.reset();
        $('#imagePreview').replaceChildren();
        message.textContent = successText;
        $('#successMessage span').textContent = successText;
        $('#successMessage').classList.add('show');
        window.setTimeout(() => $('#successMessage').classList.remove('show'), 6000);
        loadMyReports();
        loadStats();
        window.setTimeout(closeReport, 1500);
    } catch (error) {
        message.textContent = error.message;
    } finally {
        submitButton.disabled = false;
    }
});

$('#photo').addEventListener('change', () => {
    const preview = $('#imagePreview');
    preview.replaceChildren();
    const file = $('#photo').files[0];
    if (!file || !file.type.startsWith('image/')) return;
    const image = document.createElement('img');
    image.alt = 'Selected report photo preview';
    image.src = URL.createObjectURL(file);
    image.onload = () => URL.revokeObjectURL(image.src);
    preview.append(image);
});

$('#locationBtn').addEventListener('click', () => {
    const button = $('#locationBtn');
    const message = $('#locationMessage');
    message.textContent = '';
    if (!navigator.geolocation) {
        message.textContent = 'This browser does not support location. Enter it manually.';
        return;
    }
    button.disabled = true;
    message.textContent = 'Getting your current location…';
    navigator.geolocation.getCurrentPosition((position) => {
        $('#location').value = `${position.coords.latitude.toFixed(6)}, ${position.coords.longitude.toFixed(6)}`;
        message.textContent = 'Current coordinates added. You can edit the location field.';
        button.disabled = false;
    }, (error) => {
        message.textContent = error.code === 1
            ? 'Location permission was denied. Allow access or enter the location manually.'
            : 'Could not get your location. Try again or enter it manually.';
        button.disabled = false;
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
});

async function loadStats() {
    try {
        const { stats } = await request('/reports/stats');
        $('#reportCount').textContent = stats.total;
        const resolvedPercent = stats.total ? Math.round((stats.resolved / stats.total) * 100) : 0;
        $('#resolvedCount').textContent = resolvedPercent + '%';
    } catch (error) {
        console.warn('Could not load report counts:', error.message);
    }
}

restoreSession();
loadStats();
