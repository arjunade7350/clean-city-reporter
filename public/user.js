const $ = (selector) => document.querySelector(selector);
const token = sessionStorage.getItem('citizenToken');
const statuses = ['Submitted', 'Under Review', 'In Progress', 'Resolved'];
let allReports = [];

function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, (char) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
}

async function api(path) {
    const response = await fetch('/api' + path, {
        headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json().catch(() => ({ message: 'Unexpected server response' }));
    if (!response.ok) throw new Error(data.message || 'Request failed');
    return data;
}

function showReports() {
    const term = $('#reportSearch').value.trim().toLowerCase();
    const filtered = allReports.filter((report) => [
        report.reportId, report.problem, report.location, report.status
    ].some((value) => String(value || '').toLowerCase().includes(term)));
    const list = $('#dashboardReports');

    if (!filtered.length) {
        list.innerHTML = `<div class="dashboard-empty"><i class="fa-solid fa-clipboard-check" aria-hidden="true"></i><h3>${allReports.length ? 'No matching reports' : 'No reports yet'}</h3><p>${allReports.length ? 'Try another search.' : 'When you submit a report, it will appear here.'}</p>${allReports.length ? '' : '<a class="primary" href="/?report=1">Submit your first report</a>'}</div>`;
        return;
    }

    list.innerHTML = filtered.map((report) => {
        const currentStep = statuses.indexOf(report.status);
        return `
            <article class="dashboard-report-card">
                <div class="dashboard-report-topline">
                    <div>
                        <span class="report-id">${escapeHtml(report.reportId)}</span>
                        <h3>${escapeHtml(report.problem)}</h3>
                    </div>
                    <span class="status-badge">${escapeHtml(report.status)}</span>
                </div>
                <div class="dashboard-report-meta">
                    <span><i class="fa-solid fa-location-dot" aria-hidden="true"></i> ${escapeHtml(report.location)}</span>
                    <span><i class="fa-regular fa-calendar" aria-hidden="true"></i> ${new Date(report.createdAt).toLocaleString()}</span>
                </div>
                <div class="user-status-timeline" aria-label="Report progress">
                    ${statuses.map((status, index) => `<div class="user-status-step ${currentStep >= index ? 'active' : ''}"><span class="user-status-dot"><i class="fa-solid ${currentStep >= index ? 'fa-check' : 'fa-circle'}" aria-hidden="true"></i></span><span>${escapeHtml(status)}</span></div>`).join('')}
                </div>
                <details class="dashboard-report-details">
                    <summary>Report details and updates</summary>
                    <p><strong>Description:</strong> ${escapeHtml(report.description)}</p>
                    ${report.adminNote ? `<p class="admin-update"><strong>Latest city update:</strong> ${escapeHtml(report.adminNote)}</p>` : '<p class="admin-update">There are no city team updates yet.</p>'}
                    ${report.photoUrl ? `<a href="${escapeHtml(report.photoUrl)}" target="_blank" rel="noopener">View uploaded photo</a>` : ''}
                </details>
            </article>`;
    }).join('');
}

async function loadDashboard() {
    $('#dashboardMessage').textContent = 'Loading your reports…';
    try {
        const [{ user }, { reports }] = await Promise.all([
            api('/auth/me'),
            api('/reports/mine')
        ]);
        $('#dashboardUserName').textContent = user.name;
        $('#welcomeName').textContent = user.name;
        allReports = reports;
        $('#totalCount').textContent = reports.length;
        $('#resolvedCount').textContent = reports.filter((report) => report.status === 'Resolved').length;
        $('#openCount').textContent = reports.filter((report) => report.status !== 'Resolved').length;
        $('#dashboardMessage').textContent = '';
        showReports();
    } catch (error) {
        sessionStorage.removeItem('citizenToken');
        $('#dashboardMessage').textContent = `${error.message}. Redirecting to sign in…`;
        window.setTimeout(() => window.location.replace('/login.html'), 800);
    }
}

$('#dashboardLogout').addEventListener('click', () => {
    sessionStorage.removeItem('citizenToken');
    window.location.replace('/login.html');
});
$('#refreshReports').addEventListener('click', loadDashboard);
$('#reportSearch').addEventListener('input', showReports);

if (!token) {
    window.location.replace('/login.html');
} else {
    loadDashboard();
}
