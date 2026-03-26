// Login Page JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Oturum kontrolü - zaten giriş yapılmışsa ana sayfaya yönlendir
    checkAuthStatus();
    
    // Form submit
    const loginForm = document.getElementById('loginForm');
    loginForm.addEventListener('submit', handleLogin);
});

// Oturum durumunu kontrol et
async function checkAuthStatus() {
    // localStorage'dan token kontrol et
    const token = localStorage.getItem('auth_token');
    
    if (token) {
        try {
            const response = await fetch('/api/auth/check', {
                headers: {
                    'Authorization': 'Basic ' + token
                }
            });
            const data = await response.json();
            
            if (data.authenticated) {
                // Zaten giriş yapılmış, ana sayfaya yönlendir
                window.location.href = '/';
            } else {
                // Token geçersiz, temizle
                localStorage.removeItem('auth_token');
                localStorage.removeItem('username');
            }
        } catch (error) {
            // Hata durumunda login sayfasında kal
            console.log('Auth check error:', error);
        }
    }
}

// Login işlemi
async function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const errorDiv = document.getElementById('errorMessage');
    const submitBtn = document.querySelector('.btn-login');
    const btnText = submitBtn.querySelector('.btn-text');
    const btnLoader = submitBtn.querySelector('.btn-loader');
    
    // Validation
    if (!username || !password) {
        showError('Lütfen kullanıcı adı ve şifre girin.');
        return;
    }
    
    // Loading state
    submitBtn.disabled = true;
    btnText.style.display = 'none';
    btnLoader.style.display = 'inline';
    errorDiv.classList.remove('show');
    
    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Token'ı localStorage'a kaydet (Vercel için)
            localStorage.setItem('auth_token', data.token);
            localStorage.setItem('username', username);
            
            // Başarılı giriş animasyonu
            document.querySelector('.login-card').classList.add('success');
             
            // Ana sayfaya yönlendir
            setTimeout(() => {
                window.location.href = '/';
            }, 500);
        } else {
            showError(data.message || 'Giriş başarısız. Lütfen tekrar deneyin.');
            resetButton();
        }
    } catch (error) {
        console.error('Login error:', error);
        showError('Sunucu bağlantı hatası. Lütfen daha sonra tekrar deneyin.');
        resetButton();
    }
}

// Hata mesajı göster
function showError(message) {
    const errorDiv = document.getElementById('errorMessage');
    errorDiv.textContent = message;
    errorDiv.classList.add('show');
    
    // Şifreyi temizle
    document.getElementById('password').value = '';
}

// Butonu sıfırla
function resetButton() {
    const submitBtn = document.querySelector('.btn-login');
    const btnText = submitBtn.querySelector('.btn-text');
    const btnLoader = submitBtn.querySelector('.btn-loader');
    
    submitBtn.disabled = false;
    btnText.style.display = 'inline';
    btnLoader.style.display = 'none';
}

// Şifre göster/gizle
function togglePassword() {
    const passwordInput = document.getElementById('password');
    const eyeIcon = document.getElementById('eyeIcon');
    
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        eyeIcon.textContent = '🙈';
    } else {
        passwordInput.type = 'password';
        eyeIcon.textContent = '👁️';
    }
}

// Enter tuşu ile giriş
document.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        const form = document.getElementById('loginForm');
        if (form) {
            form.dispatchEvent(new Event('submit'));
        }
    }
});
