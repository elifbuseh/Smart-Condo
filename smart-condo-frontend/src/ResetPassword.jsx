// src/ResetPassword.jsx
import React, { useState, useEffect } from 'react';
import './Login.css'; // Aynı tasarımı kullanmak için Login CSS'ini çekiyoruz

const ResetPassword = ({ onNavigateToLogin }) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [token, setToken] = useState('');

  // Sayfa yüklendiğinde URL'deki ?token= kısmını yakala
  useEffect(() => {
    const queryParams = new URLSearchParams(window.location.search);
    const urlToken = queryParams.get('token');
    
    if (urlToken) {
      setToken(urlToken);
    } else {
      setError("Geçersiz veya eksik şifre sıfırlama bağlantısı.");
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match!");
      return;
    }

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token, newPassword }),
      });

      const data = await response.json();

      if (response.ok) {
        setMessage("Your password has been successfully reset! Redirecting to login...");
        setTimeout(() => {
          // Başarılı olursa URL'yi temizleyip login'e yönlendir
          window.history.pushState({}, '', '/');
          if (onNavigateToLogin) onNavigateToLogin();
        }, 3000);
      } else {
        setError(data.message || "Failed to reset password.");
      }
    } catch (err) {
      console.error("Reset Error:", err);
      setError("Server connection failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page-wrapper">
      <div className="left-pane">
        <div className="brand">
          <i className="fa-solid fa-building"></i>
          <span>Smart Condo</span>
        </div>
        <div className="hero-text">
          <h1>Secure Your Account</h1>
          <p>Create a strong and unique password to keep your Smart Condo profile safe.</p>
        </div>
      </div>

      <div className="right-pane">
        <div className="login-container">
          <div className="login-header">
            <h2>Set New Password</h2>
            <p>Please enter your new password below.</p>
          </div>

          {error && (
            <div style={{ color: '#D8000C', backgroundColor: '#FFBABA', padding: '10px', borderRadius: '5px', marginBottom: '15px', fontSize: '0.85rem', textAlign: 'center' }}>
              <i className="fa-solid fa-circle-exclamation" style={{ marginRight: '5px' }}></i>
              {error}
            </div>
          )}

          {message && (
            <div style={{ color: '#155724', backgroundColor: '#d4edda', padding: '10px', borderRadius: '5px', marginBottom: '15px', fontSize: '0.85rem', textAlign: 'center' }}>
              <i className="fa-solid fa-circle-check" style={{ marginRight: '5px' }}></i>
              {message}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>New Password</label>
              <input 
                type="password" 
                placeholder="Enter new password" 
                required 
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={!token || message}
              />
            </div>

            <div className="form-group">
              <label>Confirm Password</label>
              <input 
                type="password" 
                placeholder="Confirm new password" 
                required 
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={!token || message}
              />
            </div>

            <button type="submit" className="submit-btn" disabled={loading || !token || message}>
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>

          <p className="footer-text" style={{ marginTop: '30px' }}>
            Remembered your password?{' '}
            <a 
              href="/" 
              onClick={(e) => {
                e.preventDefault();
                window.history.pushState({}, '', '/');
                if (onNavigateToLogin) onNavigateToLogin();
              }}
              style={{ fontWeight: 'bold', color: '#1a73e8' }}
            >
              Back to Login
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;