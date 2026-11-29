// src/Login.jsx
import React, { useState, useEffect } from 'react';
import './Login.css';

const Login = ({ onSwitchToSignUp, onLoginSuccess }) => {
  // --- STATE ---
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false); // Beni hatırla için state
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Sayfa yüklendiğinde hafızada kayıtlı e-posta varsa getir
  useEffect(() => {
    const savedEmail = localStorage.getItem('rememberedEmail');
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  const togglePassword = () => {
    setShowPassword(!showPassword);
  };

  // --- ŞİFREMİ UNUTTUM (API İSTEĞİ) ---
  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError(''); // Önceki hataları temizle

    if (!email) {
      setError("Please enter your email address to reset password.");
      return;
    }

    // Kullanıcıya bir geri bildirim verelim
    const originalBtnText = e.target.innerText;
    e.target.innerText = "Sending...";
    e.target.style.pointerEvents = "none";

    try {
      const response = await fetch('http://localhost:5000/api/auth/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (response.ok) {
        // Backend'den başarılı yanıt geldiyse alert göster
        alert(data.message || `Password reset link sent to: ${email}`);
      } else {
        // Backend (kullanıcı bulunamadı vb.) bir hata döndürdüyse
        setError(data.message || "Failed to send reset email.");
      }
    } catch (err) {
      console.error("Forgot Password Error:", err);
      setError("Server connection failed. Is the backend running?");
    } finally {
      // Butonu eski haline getir
      e.target.innerText = originalBtnText;
      e.target.style.pointerEvents = "auto";
    }
  };

  // --- FORM GÖNDERME (LOGIN API İSTEĞİ) ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        // Beni Hatırla İşlemi
        if (rememberMe) {
          localStorage.setItem('rememberedEmail', email);
        } else {
          localStorage.removeItem('rememberedEmail');
        }

        // BAŞARILI: Token ve Kullanıcıyı kaydet
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        
        if (onLoginSuccess) {
          onLoginSuccess();
        }
      } else {
        setError(data.message || "Login failed. Please check your credentials.");
      }
    } catch (err) {
      console.error("Login Error:", err);
      setError("Server connection failed. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page-wrapper">
      {/* Sol Bölüm */}
      <div className="left-pane">
        <div className="brand">
          <i className="fa-solid fa-building"></i>
          <span>Smart Condo</span>
        </div>
        
        <div className="hero-text">
          <h1>Elevate your living experience.</h1>
          <p>Join property managers and residents using our cloud-based SaaS platform to simplify site operations and enhance community living.</p>
        </div>

        {/* RATING BOX BURADAN KALDIRILDI */}
        
      </div>

      {/* Sağ Bölüm */}
      <div className="right-pane">
        <div className="login-container">
          <div className="login-header">
            <h2>Welcome back</h2>
            <p>Enter your credentials to access your account</p>
          </div>

          {error && (
            <div style={{ 
              color: '#D8000C', 
              backgroundColor: '#FFBABA', 
              padding: '10px', 
              borderRadius: '5px', 
              marginBottom: '15px', 
              fontSize: '0.85rem', 
              textAlign: 'center' 
            }}>
              <i className="fa-solid fa-circle-exclamation" style={{ marginRight: '5px' }}></i>
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Email Address</label>
              <input 
                type="email" 
                placeholder="name@company.com" 
                required 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Password</label>
              <div className="input-wrapper">
                <input 
                  type={showPassword ? "text" : "password"} 
                  placeholder="Enter your password" 
                  required 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <i 
                  className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'} toggle-password`}
                  onClick={togglePassword}
                  style={{ cursor: 'pointer' }}
                ></i>
              </div>
            </div>

            <div className="form-options">
              <label className="remember-me" style={{ cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                /> Remember me
              </label>
              <a 
                href="#" 
                className="forgot-link" 
                onClick={handleForgotPassword}
              >
                Forgot password?
              </a>
            </div>

            <button type="submit" className="submit-btn" disabled={loading}>
              {loading ? (
                <>
                  <i className="fa-solid fa-circle-notch fa-spin" style={{ marginRight: '8px' }}></i>
                  Logging in...
                </>
              ) : 'Log In'}
            </button>
          </form>

          <p className="footer-text" style={{ marginTop: '30px' }}>
            Don't have an account?{' '}
            <a 
              href="#" 
              onClick={(e) => {
                e.preventDefault();
                onSwitchToSignUp();
              }}
              style={{ fontWeight: 'bold', color: '#1a73e8' }}
            >
              Sign Up
            </a>
          </p>

          <div className="security-badge">
            <i className="fa-solid fa-lock"></i>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;