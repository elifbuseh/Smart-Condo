// src/Settings.jsx
import React, { useState, useEffect, useRef } from 'react';
import './Dashboard.css';
import './Settings.css';

// DİKKAT: App.jsx'ten gelen isDarkMode ve toggleTheme proplarını alıyoruz
const Settings = ({ onNavigate, onLogout, isDarkMode, toggleTheme }) => {
  const [loading, setLoading] = useState(true);

  // --- KULLANICI BİLGİSİ ---
  const [currentUser, setCurrentUser] = useState({ fullName: 'Loading...', role: '', email: '' });
  const isAdminOrManager = currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER';

  // --- HEADER & NOTIFICATION STATES ---
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const notifRef = useRef(null);

  // --- PROFİL VE ŞİFRE DEĞİŞTİRME STATES ---
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
  });

  // --- BASIC SETTINGS STATES ---
  const [personalInfo, setPersonalInfo] = useState({
      phone: '+1 (555) 000-0000'
  });

  const [notifPreferences, setNotifPreferences] = useState({
      emailAlerts: true,
      inAppAlerts: true 
  });

  // --- API BAĞLANTILARI ---
  useEffect(() => {
    const fetchAllData = async () => {
        const token = localStorage.getItem('token');
        if (!token) {
            onLogout();
            return;
        }

        try {
            setLoading(true);

            // 1. Kullanıcıyı Getir
            const userRes = await fetch('http://localhost:5000/api/auth/me', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (userRes.ok) {
                const userData = await userRes.json();
                setCurrentUser({
                    fullName: userData.fullName || 'User', 
                    role: userData.role,
                    email: userData.email || 'user@smartcondo.com',
                    displayRole: userData.role === 'ADMIN' || userData.role === 'MANAGER' ? 'Site Manager' : userData.role
                });
            }

            // 2. Bildirimleri Getir
            const notifRes = await fetch('http://localhost:5000/api/auth/notifications', { 
                headers: { 'Authorization': `Bearer ${token}` } 
            });
            if (notifRes.ok) {
                const notifData = await notifRes.json();
                setNotifications(Array.isArray(notifData) ? notifData : []);
            }

        } catch (error) {
            console.error("Settings fetch error:", error);
        } finally {
            setLoading(false);
        }
    };

    fetchAllData();
  }, [onLogout]);

  // Menüler dışına tıklayınca kapatma işlemleri
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) setShowNotifications(false);
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) setShowProfileMenu(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [notifRef, profileMenuRef]);

  // --- GÜVENLİ BİLDİRİM LİSTESİ ---
  const safeNotifications = Array.isArray(notifications) ? notifications : [];
  const unreadNotifsCount = safeNotifications.filter(n => !n.isRead).length;

  // --- HEADER HANDLERS ---
  const markNotificationsRead = async () => {
      try {
          const token = localStorage.getItem('token');
          await fetch('http://localhost:5000/api/auth/notifications/read', { 
              method: 'PUT', 
              headers: { 'Authorization': `Bearer ${token}` } 
          });
          setNotifications(safeNotifications.map(n => ({...n, isRead: true})));
      } catch (error) {
          console.error(error);
      }
  };

  const handlePasswordSubmit = async (e) => {
      e.preventDefault();
      if (passwordForm.newPassword !== passwordForm.confirmPassword) return alert("New passwords do not match!");

      try {
          const token = localStorage.getItem('token');
          const response = await fetch('http://localhost:5000/api/auth/change-password', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
              body: JSON.stringify({ currentPassword: passwordForm.currentPassword, newPassword: passwordForm.newPassword })
          });

          const data = await response.json();
          if (response.ok) {
              alert("Password successfully updated!");
              setShowPasswordModal(false);
              setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
          } else {
              alert(data.message || "Failed to update password.");
          }
      } catch (error) {
          console.error("Change Password Error:", error);
          alert("Server error occurred while updating password.");
      }
  };

  // --- SETTINGS HANDLERS ---
  const toggleNotification = (key) => {
      setNotifPreferences({ ...notifPreferences, [key]: !notifPreferences[key] });
  };

  const handleSave = () => {
    const btn = document.getElementById('saveBtn');
    const originalText = btn.innerText;
    btn.innerText = "Saving...";
    btn.style.backgroundColor = "#16a34a"; 
    
    setTimeout(() => {
        alert("Your preferences have been saved successfully!");
        btn.innerText = originalText;
        btn.style.backgroundColor = "#1a73e8"; 
    }, 600);
  };

  const handleReset = () => {
    if(window.confirm("Are you sure you want to discard unsaved changes?")) {
        window.location.reload();
    }
  };

  return (
    <div className="dashboard-layout">
      
      {/* ŞİFRE DEĞİŞTİRME MODALI */}
      {showPasswordModal && (
          <div className="modal-overlay" style={{zIndex: 9999}}>
              <div className="modal-content small" style={{maxWidth: '400px'}}>
                  <div className="modal-header">
                      <h3>Change Password</h3>
                      <button onClick={() => setShowPasswordModal(false)} style={{background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#64748b'}}>
                          <i className="fa-solid fa-xmark"></i>
                      </button>
                  </div>
                  <form className="modal-form" onSubmit={handlePasswordSubmit}>
                      <div className="form-group" style={{marginBottom: '15px'}}>
                          <label style={{display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#475569', fontWeight: '500'}}>Current Password</label>
                          <input type="password" required style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px'}} value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({...passwordForm, currentPassword: e.target.value})} />
                      </div>
                      <div className="form-group" style={{marginBottom: '15px'}}>
                          <label style={{display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#475569', fontWeight: '500'}}>New Password</label>
                          <input type="password" required style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px'}} value={passwordForm.newPassword} onChange={(e) => setPasswordForm({...passwordForm, newPassword: e.target.value})} />
                      </div>
                      <div className="form-group" style={{marginBottom: '20px'}}>
                          <label style={{display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#475569', fontWeight: '500'}}>Confirm New Password</label>
                          <input type="password" required style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px'}} value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm({...passwordForm, confirmPassword: e.target.value})} />
                      </div>
                      <div className="modal-actions" style={{display: 'flex', gap: '10px', justifyContent: 'flex-end'}}>
                          <button type="button" onClick={() => setShowPasswordModal(false)} style={{padding: '10px 15px', background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontWeight: '500'}}>Cancel</button>
                          <button type="submit" style={{padding: '10px 20px', background: '#1a73e8', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500'}}>Update Password</button>
                      </div>
                  </form>
              </div>
          </div>
      )}

      {/* --- SIDEBAR --- */}
      <aside className="sidebar">
        <div className="sidebar-brand">
            <div className="brand-logo"><i className="fa-solid fa-building"></i></div>
            <div className="brand-text">
                <h3>Smart Condo</h3>
                <span>{isAdminOrManager ? 'Admin Portal' : 'Resident Portal'}</span>
            </div>
        </div>

        <nav className="sidebar-menu">
            <a href="#" onClick={() => onNavigate('dashboard')} className="menu-item"><i className="fa-solid fa-table-columns"></i> Dashboard</a>
            
            {isAdminOrManager && (
                <a href="#" onClick={() => onNavigate('residents')} className="menu-item"><i className="fa-solid fa-users"></i> Residents</a>
            )}
            
            <a href="#" onClick={() => onNavigate('finances')} className="menu-item"><i className="fa-solid fa-wallet"></i> Finances</a>
            <a href="#" onClick={() => onNavigate('voting')} className="menu-item"><i className="fa-solid fa-check-to-slot"></i> Voting</a>
            <a href="#" onClick={() => onNavigate('maintenance')} className="menu-item"><i className="fa-solid fa-screwdriver-wrench"></i> Maintenance</a>
            <a href="#" onClick={() => onNavigate('meetings')} className="menu-item"><i className="fa-solid fa-calendar-days"></i> Meetings</a>
            
            <a href="#" onClick={() => onNavigate('settings')} className="menu-item active"><i className="fa-solid fa-gear"></i> Settings</a>
        </nav>

        <div className="sidebar-footer">
            <button onClick={onLogout} className="logout-link" style={{width: '100%', justifyContent: 'center'}}><i className="fa-solid fa-arrow-right-from-bracket"></i> Logout</button>
        </div>
      </aside>

      {/* --- MAIN CONTENT --- */}
      <main className="main-content settings-page">
        
        {/* ÜST HEADER ÇUBUĞU */}
        <header className="top-header">
            <div className="header-left"></div>
            <div className="header-actions">
                
                {/* BİLDİRİM ZİLİ */}
                <div className="notification-wrapper" ref={notifRef}>
                    <button className="icon-btn relative" onClick={() => setShowNotifications(!showNotifications)}>
                        <i className="fa-regular fa-bell"></i>
                        {unreadNotifsCount > 0 && <span className="notify-dot"></span>}
                    </button>
                    {showNotifications && (
                        <div className="notification-dropdown">
                            <div className="notif-header">
                                <strong>Notifications</strong>
                                <span onClick={markNotificationsRead}>Mark all read</span>
                            </div>
                            <div className="notif-list">
                                {safeNotifications.length > 0 ? safeNotifications.map(notif => (
                                    <div key={notif.id} className={`notif-item ${!notif.isRead ? 'unread' : ''}`}>
                                        <p><strong>{notif.title}</strong><br/>{notif.message}</p>
                                        <small>{new Date(notif.createdAt).toLocaleString()}</small>
                                    </div>
                                )) : (
                                    <p style={{padding: '15px', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem'}}>No notifications yet.</p>
                                )}
                            </div>
                            <div className="notif-footer">View All</div>
                        </div>
                    )}
                </div>

                {/* PROFİL MENÜSÜ */}
                <div className="user-profile" ref={profileMenuRef} onClick={() => setShowProfileMenu(!showProfileMenu)} style={{cursor: 'pointer', position: 'relative'}}>
                    <div className="user-info">
                        <h4>{currentUser.fullName}</h4>
                        <span style={{textTransform: 'capitalize'}}>{currentUser.displayRole}</span>
                    </div>
                    <div className="avatar-placeholder" style={{width: '40px', height: '40px', backgroundColor: '#f1f5f9', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '1.2rem'}}>
                        <i className="fa-solid fa-user"></i>
                    </div>
                    
                    {showProfileMenu && (
                        <div style={{
                            position: 'absolute', top: '110%', right: '0', backgroundColor: '#fff', 
                            border: '1px solid #e2e8f0', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', 
                            zIndex: 100, minWidth: '180px', overflow: 'hidden'
                        }}>
                            <div 
                                style={{padding: '12px 15px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: '10px', color: '#475569', fontSize: '0.9rem', transition: 'background-color 0.2s'}}
                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8fafc'}
                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                onClick={() => { setShowPasswordModal(true); setShowProfileMenu(false); }}
                            >
                                <i className="fa-solid fa-key" style={{color: '#94a3b8'}}></i> Change Password
                            </div>
                            <div 
                                style={{padding: '12px 15px', display: 'flex', alignItems: 'center', gap: '10px', color: '#ef4444', fontSize: '0.9rem', transition: 'background-color 0.2s'}}
                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#fef2f2'}
                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                onClick={onLogout}
                            >
                                <i className="fa-solid fa-arrow-right-from-bracket"></i> Logout
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </header>

        {loading ? (
             <div style={{textAlign: 'center', padding: '50px', color: '#64748b'}}>
                <i className="fa-solid fa-circle-notch fa-spin fa-2x"></i>
                <p style={{marginTop:'10px'}}>Loading settings...</p>
             </div>
        ) : (
            <div style={{maxWidth: '800px', margin: '20px auto'}}>
                <div className="settings-header" style={{marginBottom: '30px'}}>
                    <h2>Account Settings & Preferences</h2>
                    <p style={{color: '#64748b', marginTop: '5px'}}>Manage your personal information and application preferences.</p>
                </div>

                <div className="settings-container" style={{display: 'flex', flexDirection: 'column', gap: '20px'}}>
                    
                    {/* 1. PERSONAL INFORMATION */}
                    <div className="settings-card" style={{padding: '25px'}}>
                        <div className="card-top-flex" style={{marginBottom: '20px'}}>
                            <label className="card-label-bold" style={{fontSize: '1.1rem', color: '#1e293b'}}><i className="fa-solid fa-address-card" style={{color:'#1a73e8', marginRight:'10px'}}></i>Personal Information</label>
                        </div>
                        <div className="inputs-row" style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px'}}>
                            <div className="input-wrap">
                                <label style={{fontSize: '0.85rem', color: '#64748b', fontWeight: '600', marginBottom: '5px', display: 'block'}}>FULL NAME</label>
                                <input 
                                    type="text" 
                                    disabled
                                    value={currentUser.fullName} 
                                    style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: '#f1f5f9', color: '#475569'}}
                                />
                            </div>
                            <div className="input-wrap">
                                <label style={{fontSize: '0.85rem', color: '#64748b', fontWeight: '600', marginBottom: '5px', display: 'block'}}>ACCOUNT ROLE</label>
                                <input 
                                    type="text" 
                                    disabled
                                    value={currentUser.displayRole} 
                                    style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: '#f1f5f9', color: '#475569'}}
                                />
                            </div>
                            <div className="input-wrap">
                                <label style={{fontSize: '0.85rem', color: '#64748b', fontWeight: '600', marginBottom: '5px', display: 'block'}}>EMAIL ADDRESS</label>
                                <input 
                                    type="email" 
                                    disabled
                                    value={currentUser.email} 
                                    style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: '#f1f5f9', color: '#475569'}}
                                />
                            </div>
                            <div className="input-wrap">
                                <label style={{fontSize: '0.85rem', color: '#64748b', fontWeight: '600', marginBottom: '5px', display: 'block'}}>PHONE NUMBER</label>
                                <input 
                                    type="text" 
                                    value={personalInfo.phone} 
                                    onChange={(e) => setPersonalInfo({...personalInfo, phone: e.target.value})}
                                    style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px', outline: 'none'}}
                                />
                            </div>
                        </div>
                    </div>

                    {/* 2. NOTIFICATION PREFERENCES */}
                    <div className="settings-card" style={{padding: '25px'}}>
                        <div className="card-top-flex" style={{marginBottom: '20px'}}>
                            <label className="card-label-bold" style={{fontSize: '1.1rem', color: '#1e293b'}}><i className="fa-solid fa-bell" style={{color:'#f59e0b', marginRight:'10px'}}></i>Notification Preferences</label>
                        </div>
                        
                        <div style={{display: 'flex', flexDirection: 'column', gap: '15px'}}>
                            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0'}}>
                                <div>
                                    <strong style={{display: 'block', color: '#1e293b', marginBottom: '4px'}}>Email Alerts</strong>
                                    <small style={{color: '#64748b'}}>Receive updates about dues, meetings, and important announcements.</small>
                                </div>
                                <label className="switch">
                                    <input type="checkbox" checked={notifPreferences.emailAlerts} onChange={() => toggleNotification('emailAlerts')} />
                                    <span className="slider round"></span>
                                </label>
                            </div>

                            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0'}}>
                                <div>
                                    <strong style={{display: 'block', color: '#1e293b', marginBottom: '4px'}}>In-App Notifications</strong>
                                    <small style={{color: '#64748b'}}>Show alerts and badges inside the application dashboard.</small>
                                </div>
                                <label className="switch">
                                    <input type="checkbox" checked={notifPreferences.inAppAlerts} onChange={() => toggleNotification('inAppAlerts')} />
                                    <span className="slider round"></span>
                                </label>
                            </div>
                        </div>
                    </div>

                    {/* 3. APPEARANCE (YENİ: TEMA DEĞİŞTİRME) */}
                    <div className="settings-card" style={{padding: '25px'}}>
                        <div className="card-top-flex" style={{marginBottom: '20px'}}>
                            <label className="card-label-bold" style={{fontSize: '1.1rem', color: '#1e293b'}}><i className="fa-solid fa-moon" style={{color:'#6366f1', marginRight:'10px'}}></i>Appearance</label>
                        </div>
                        
                        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0'}}>
                            <div>
                                <strong style={{display: 'block', color: '#1e293b', marginBottom: '4px'}}>Dark Mode</strong>
                                <small style={{color: '#64748b'}}>Switch between light and dark themes for the dashboard.</small>
                            </div>
                            <label className="switch">
                                <input type="checkbox" checked={isDarkMode} onChange={toggleTheme} />
                                <span className="slider round"></span>
                            </label>
                        </div>
                    </div>

                </div>

                {/* FOOTER ACTIONS */}
                <div className="settings-footer" style={{marginTop: '30px', display: 'flex', justifyContent: 'flex-end', gap: '15px'}}>
                    <button className="btn-text-reset" onClick={handleReset} style={{padding: '12px 24px', backgroundColor: 'transparent', border: 'none', color: '#64748b', fontWeight: '600', cursor: 'pointer'}}>Discard Changes</button>
                    <button id="saveBtn" className="btn-save-primary" onClick={handleSave} style={{padding: '12px 24px', backgroundColor: '#1a73e8', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', transition: 'background-color 0.2s'}}>Save Preferences</button>
                </div>
            </div>
        )}
      </main>
    </div>
  );
};

export default Settings;