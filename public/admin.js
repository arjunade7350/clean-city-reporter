const $ = (selector) => document.querySelector(selector);
const API = '/api';
const token = sessionStorage.getItem('adminToken');
const statuses = ['Submitted', 'Under Review', 'In Progress', 'Resolved'];
let allReports = [];

function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, (char) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
}

async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('Authorization', `Bearer ${token}`);
    const response = await fetch(API + path, { ...options, headers });
    const data = await response.json().catch(() => ({ message: 'Unexpected server response' }));
    if (!response.ok) {
        const error = new Error(data.message || 'Request failed');
        error.status = response.status;
        throw error;
    }
    return data;
}

function renderReports() {
    const query = $('#search').value.trim().toLowerCase();
    const matching = allReports.filter((report) => [
        report.reportId, report.location, report.email, report.name, report.problem
    ].some((value) => String(value || '').toLowerCase().includes(query)));

    $('#reports').innerHTML = matching.length ? matching.map((report) => `
        <article class="report-row">
            <div>
                <h2>${escapeHtml(report.problem)} <small>${escapeHtml(report.reportId)}</small></h2>
                <p><b>${escapeHtml(report.name)}</b> · ${escapeHtml(report.email)} · ${new Date(report.createdAt).toLocaleString()}</p>
                <p><b>Location:</b> ${escapeHtml(report.location)}</p>
                <p>${escapeHtml(report.description)}</p>
                ${report.photoUrl ? `<a href="${escapeHtml(report.photoUrl)}" target="_blank" rel="noopener">View photo</a>` : ''}
            </div>
            <div class="row-actions">
                <select data-status="${escapeHtml(report._id)}" aria-label="Report status">
                    ${statuses.map((status) => `<option ${status === report.status ? 'selected' : ''}>${status}</option>`).join('')}
                </select>
                <textarea data-note="${escapeHtml(report._id)}" placeholder="Optional update for citizen">${escapeHtml(report.adminNote || '')}</textarea>
                <button data-save="${escapeHtml(report._id)}" type="button">Save update</button>
                <span class="muted">Current: ${escapeHtml(report.status)}</span>
            </div>
        </article>`).join('') : '<p>No reports match these filters.</p>';

    document.querySelectorAll('[data-save]').forEach((button) => {
        button.addEventListener('click', async () => {
            const id = button.dataset.save;
            button.disabled = true;
            try {
                await request('/reports/' + encodeURIComponent(id), {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        status: $(`[data-status="${id}"]`).value,
                        adminNote: $(`[data-note="${id}"]`).value
                    })
                });
                await loadReports();
            } catch (error) {
                window.alert(error.message);
                if (error.status === 401) redirectToLogin();
            } finally {
                button.disabled = false;
            }
        });
    });
}

function redirectToLogin() {
    sessionStorage.removeItem('adminToken');
    window.location.replace('/login.html');
}

async function loadReports() {
    $('#reports').textContent = 'Loading reports…';
    try {
        const filters = new URLSearchParams();
        if ($('#statusFilter').value) filters.set('status', $('#statusFilter').value);
        if ($('#problemFilter').value) filters.set('problem', $('#problemFilter').value);
        const [{ reports }, { stats }] = await Promise.all([
            request('/reports?' + filters),
            request('/reports/stats')
        ]);
        allReports = reports;
        $('#statTotal').textContent = stats.total;
        $('#statOpen').textContent = stats.open;
        $('#statResolved').textContent = stats.resolved;
        renderReports();
    } catch (error) {
        $('#reports').textContent = error.message;
        if (error.status === 401 || error.message.toLowerCase().includes('admin')) redirectToLogin();
    }
}

$('#logout').addEventListener('click', redirectToLogin);
$('#refresh').addEventListener('click', loadReports);
$('#search').addEventListener('input', renderReports);
$('#statusFilter').addEventListener('change', loadReports);
$('#problemFilter').addEventListener('change', loadReports);

if (!token) redirectToLogin();
else loadReports();
