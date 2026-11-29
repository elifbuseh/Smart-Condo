// src/SignUp.jsx
import React, { useState } from 'react';
import './SignUp.css';

const SignUp = ({ onSwitchToLogin }) => {
  // --- STATE ---
  const [role, setRole] = useState('tenant'); // 'manager', 'landlord', 'tenant'
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // MODAL STATE'LERİ
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  // Form Verileri
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: ''
  });

  // Input Değişikliklerini Yakala
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // --- API İSTEĞİ (KAYIT OL) ---
  const handleSignUp = async (e) => {
    e.preventDefault();
    setError('');

    // 1. ŞİFRE UZUNLUK KONTROLÜ
    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    // 2. AD SOYAD KONTROLÜ (En az 2 kelime)
    const nameParts = formData.fullName.trim().split(/\s+/);
    if (nameParts.length < 2) {
      setError("Please enter your full name (First and Last name).");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fullName: formData.fullName,
          email: formData.email,
          password: formData.password,
          phoneNumber: formData.phoneNumber,
          role: role.toUpperCase() // Backend ENUM formatı (örn: TENANT)
        }),
      });

      const data = await response.json();

      if (response.ok) {
        alert("Registration Successful! You can now log in.");
        onSwitchToLogin(); // Başarılıysa giriş ekranına at
      } else {
        setError(data.message || "Registration failed.");
      }
    } catch (err) {
      console.error("Signup Error:", err);
      setError("Server connection failed. Is backend running?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="signup-wrapper">
      {/* Üst Navigasyon */}
      <nav className="navbar">
        <div className="nav-brand">
          <i className="fa-solid fa-building"></i>
          <span>Smart Condo</span>
        </div>
        
        <button className="nav-login-btn" onClick={onSwitchToLogin}>Log in</button>
      </nav>

      {/* Kart Alanı */}
      <div className="signup-container">
        <div className="signup-card">
          <div className="card-header">
            <h2>Create your account</h2>
            <p>Join the cloud-based management platform for modern living.</p>
          </div>

          {/* Hata Mesajı Gösterimi */}
          {error && <div style={{color: 'red', marginBottom: '10px', fontSize: '0.9rem'}}>{error}</div>}

          <div className="form-section">
            <label className="input-label">I am a...</label>
            <div className="role-selector">
              <button 
                type="button" 
                className={role === 'manager' ? 'active' : ''} 
                onClick={() => setRole('manager')}
              >
                Manager
              </button>
              <button 
                type="button" 
                className={role === 'landlord' ? 'active' : ''} 
                onClick={() => setRole('landlord')}
              >
                Landlord
              </button>
              <button 
                type="button" 
                className={role === 'tenant' ? 'active' : ''} 
                onClick={() => setRole('tenant')}
              >
                Tenant
              </button>
            </div>
            <small className="role-note">This determines your dashboard features and permissions.</small>
          </div>

          <form onSubmit={handleSignUp}>
            <div className="form-group">
              <label>Full Name</label>
              <input 
                type="text" 
                name="fullName"
                placeholder="e.g. John Doe" 
                required
                value={formData.fullName}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label>Email Address</label>
              <input 
                type="email" 
                name="email"
                placeholder="name@company.com" 
                required
                value={formData.email}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label>Phone Number</label>
              <input 
                type="tel" 
                name="phoneNumber"
                placeholder="+1 (555) 000-0000" 
                value={formData.phoneNumber}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label>Password</label>
              <div className="password-wrapper">
                <input 
                  type={showPassword ? "text" : "password"} 
                  name="password"
                  placeholder="Min. 8 characters" 
                  required
                  minLength={8}
                  value={formData.password}
                  onChange={handleChange}
                />
                <i 
                  className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'} toggle-pass`}
                  onClick={() => setShowPassword(!showPassword)}
                ></i>
              </div>
              <div className="strength-meter">
                <div className={`bar ${formData.password.length > 0 ? 'weak' : ''}`}></div>
                <div className={`bar ${formData.password.length > 6 ? 'medium' : ''}`}></div>
                <div className={`bar ${formData.password.length > 10 ? 'strong' : ''}`}></div>
                <div className="bar"></div>
              </div>
            </div>

            <div className="checkbox-group">
              <input type="checkbox" id="terms" required />
              <label htmlFor="terms">
                I agree to the{' '} 
                <a 
                  href="#" 
                  onClick={(e) => { e.preventDefault(); setShowTermsModal(true); }}
                >
                  Terms of Service
                </a> 
                {' '}and{' '}
                <a 
                  href="#" 
                  onClick={(e) => { e.preventDefault(); setShowPrivacyModal(true); }}
                >
                  Privacy Policy
                </a>.
              </label>
            </div>

            <button type="submit" className="create-btn" disabled={loading}>
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <div className="card-footer">
            Already have an account? <a href="#" onClick={(e) => { e.preventDefault(); onSwitchToLogin(); }}>Log in here</a>
          </div>
        </div>
      </div>

      {/* --- MODAL PENCERELERİ --- */}

      {/* TERMS OF SERVICE MODAL */}
      {showTermsModal && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div className="modal-content" style={{ backgroundColor: 'white', padding: '30px', borderRadius: '12px', width: '500px', maxWidth: '90%', maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0, color: '#1e293b' }}>Terms of Service</h3>
              <button onClick={() => setShowTermsModal(false)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#64748b' }}>&times;</button>
            </div>
            <div style={{ color: '#475569', fontSize: '0.9rem', lineHeight: '1.6' }}>
              <p><strong>1. Acceptance of Terms:</strong> By creating an account on Smart Condo, you agree to comply with and be bound by these terms. If you do not agree, please do not use the platform.</p>
              
              <p><strong>2. User Responsibilities:</strong> You are responsible for maintaining the confidentiality of your account credentials. You agree to provide accurate, current, and complete information during the registration process.</p>
              
              <p><strong>3. Platform Usage:</strong> Smart Condo is designed for community management, voting, and financial tracking. Any misuse of the platform, including spamming maintenance tickets or manipulating poll results, will result in account suspension.</p>
              
              <p><strong>4. Modifications:</strong> The property management reserves the right to modify these terms at any time. Users will be notified of any significant changes.</p>
              
              <hr style={{ margin: '15px 0', borderColor: '#e2e8f0' }} />
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic' }}>
                *Disclaimer: Smart Condo is a graduation project. These terms are for demonstration purposes only and hold no legal binding.*
              </p>
            </div>
            <div style={{ marginTop: '20px', textAlign: 'right' }}>
              <button onClick={() => setShowTermsModal(false)} style={{ padding: '10px 20px', backgroundColor: '#1a73e8', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* PRIVACY POLICY MODAL */}
      {showPrivacyModal && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div className="modal-content" style={{ backgroundColor: 'white', padding: '30px', borderRadius: '12px', width: '500px', maxWidth: '90%', maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0, color: '#1e293b' }}>Privacy Policy</h3>
              <button onClick={() => setShowPrivacyModal(false)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#64748b' }}>&times;</button>
            </div>
            <div style={{ color: '#475569', fontSize: '0.9rem', lineHeight: '1.6' }}>
              <p><strong>1. Information We Collect:</strong> When you register, we collect basic personal information such as your Full Name, Email Address, Phone Number, and your specific Condo Unit.</p>
              
              <p><strong>2. How We Use Your Data:</strong> Your data is used exclusively for internal property management operations. This includes processing maintenance tickets, verifying your identity for community voting, and tracking financial dues.</p>
              
              <p><strong>3. Data Security:</strong> We take your security seriously. All passwords are cryptographically hashed in our PostgreSQL database using industry-standard algorithms (e.g., bcrypt). We do not store your passwords in plain text.</p>
              
              <p><strong>4. Third-Party Sharing:</strong> Smart Condo respects your privacy. We will never sell, rent, or share your personal data with third-party advertisers or marketing agencies.</p>

              <hr style={{ margin: '15px 0', borderColor: '#e2e8f0' }} />
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic' }}>
                *Disclaimer: Smart Condo is a graduation project. Real user data should not be used for demonstration purposes.*
              </p>
            </div>
            <div style={{ marginTop: '20px', textAlign: 'right' }}>
              <button onClick={() => setShowPrivacyModal(false)} style={{ padding: '10px 20px', backgroundColor: '#1a73e8', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Close</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default SignUp;