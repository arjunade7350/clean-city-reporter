const $ = (selector) => document.querySelector(selector);

function showForm(mode) {
    const registering = mode === 'register';
    $('#unifiedLoginForm').hidden = registering;
    $('#unifiedRegisterForm').hidden = !registering;
    $('#authHeading').textContent = registering ? 'Create an account' : 'Sign in';
}

async function postAuth(path, payload) {
    const response = await fetch('/api/auth/' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({ message: 'Unexpected server response' }));
    if (!response.ok) throw new Error(data.message || 'Sign in failed');
    return data;
}

function openDashboard(session) {
    sessionStorage.removeItem('citizenToken');
    sessionStorage.removeItem('adminToken');

    if (session.role === 'admin') {
        sessionStorage.setItem('adminToken', session.token);
        window.location.replace('/admin.html');
        return;
    }

    if (session.role === 'user') {
        sessionStorage.setItem('citizenToken', session.token);
        const next = new URLSearchParams(window.location.search).get('next');
        window.location.replace(next === 'report' ? '/?report=1' : '/user.html');
        return;
    }

    throw new Error('This account could not be assigned a dashboard. Please contact support.');
}

$('#showRegister').addEventListener('click', () => showForm('register'));
$('#showLogin').addEventListener('click', () => showForm('login'));

$('#unifiedLoginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = $('#loginMessage');
    const button = event.currentTarget.querySelector('[type="submit"]');
    message.textContent = 'Checking your account…';
    button.disabled = true;
    try {
        const session = await postAuth('login', {
            email: $('#loginEmail').value.trim(),
            password: $('#loginPassword').value
        });
        openDashboard(session);
    } catch (error) {
        message.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

$('#unifiedRegisterForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = $('#registerMessage');
    const button = event.currentTarget.querySelector('[type="submit"]');
    message.textContent = 'Creating your citizen account…';
    button.disabled = true;
    try {
        const session = await postAuth('register', {
            name: $('#registerName').value.trim(),
            email: $('#registerEmail').value.trim(),
            password: $('#registerPassword').value
        });
        openDashboard(session);
    } catch (error) {
        message.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

const requestedNext = new URLSearchParams(window.location.search).get('next');
if (requestedNext === 'report') {
    $('#authHeading').insertAdjacentHTML('afterend', '<p class="auth-message">Sign in first, then you can submit your report.</p>');
}
