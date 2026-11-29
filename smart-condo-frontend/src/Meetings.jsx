// src/Meetings.jsx
import React, { useState, useEffect, useRef } from 'react';
import './Dashboard.css'; 
import './Meetings.css';  

// YENİ EKLENEN: isDarkMode ve toggleTheme propları eklendi
const Meetings = ({ onNavigate, onLogout, isDarkMode, toggleTheme }) => {
  // --- STATE ---
  const [currentDate, setCurrentDate] = useState(new Date()); 
  const [view, setView] = useState('Month'); 
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Gerçek Kullanıcı Bilgisi State'i
  const [currentUser, setCurrentUser] = useState({ fullName: 'Loading...', role: '' });
  const isAdmin = currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER';

  // --- HEADER & NOTIFICATIONS ---
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const notifRef = useRef(null);

  // --- PROFİL VE ŞİFRE MENÜSÜ ---
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
  });

  // GÜNCELLENDİ: linkPoll state'ten kaldırıldı
  const [newEvent, setNewEvent] = useState({
    title: '', date: '', time: '', role: 'All Residents', type: 'general'
  });

  // YENİ EKLENEN STATELER: Etkinlik düzenleme için
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState(null);

  // --- API BAĞLANTILARI ---
  useEffect(() => {
    const fetchData = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        onLogout();
        return;
      }

      try {
        setLoading(true);
        // 1. Giriş Yapan Kullanıcıyı Getir
        const userRes = await fetch('http://localhost:5000/api/auth/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (userRes.ok) {
          const userData = await userRes.json();
          setCurrentUser(userData);
        }

        // 2. Bildirimleri Getir
        const notifRes = await fetch('http://localhost:5000/api/auth/notifications', { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        if (notifRes.ok) {
            const notifData = await notifRes.json();
            setNotifications(Array.isArray(notifData) ? notifData : []);
        }

        // 3. Takvim Etkinliklerini Getir
        await fetchMeetings(token);
        
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [onLogout]);

  const fetchMeetings = async (token) => {
    try {
        const res = await fetch('http://localhost:5000/api/meetings', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            const data = await res.json();
            setEvents(data);
        }
    } catch (err) {
        console.error("Fetch Meetings Error", err);
    }
  };

  // --- Dışarı Tıklama Kontrolü ---
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) setShowNotifications(false);
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) setShowProfileMenu(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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

  // --- CALENDAR LOGIC ---
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const currentYearInt = new Date().getFullYear();
  const years = Array.from({ length: 11 }, (_, i) => currentYearInt - 5 + i);

  // Helper: Tarihi YYYY-MM-DD formatına çevir
  const formatDateStr = (dateObj) => {
    if (!dateObj) return null;
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const generateCalendar = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    if (view === 'Month') {
        const firstDayOfMonth = new Date(year, month, 1).getDay(); 
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const blanks = Array(firstDayOfMonth).fill(null);
        const days = Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1));
        
        return [...blanks, ...days];
    } else {
        const startOfWeek = new Date(currentDate);
        startOfWeek.setDate(currentDate.getDate() - currentDate.getDay()); 

        const weekDays = [];
        for (let i = 0; i < 7; i++) {
            const day = new Date(startOfWeek);
            day.setDate(startOfWeek.getDate() + i);
            weekDays.push(day);
        }
        return weekDays;
    }
  };

  const calendarDays = generateCalendar();

  // --- HANDLERS ---
  const handleNavClick = (direction) => {
    const newDate = new Date(currentDate);
    if (view === 'Month') {
        newDate.setMonth(newDate.getMonth() + direction);
    } else {
        newDate.setDate(newDate.getDate() + (direction * 7));
    }
    setCurrentDate(newDate);
  };

  const handleMonthChange = (e) => {
    const newMonth = parseInt(e.target.value);
    const newDate = new Date(currentDate.getFullYear(), newMonth, 1);
    setCurrentDate(newDate);
  };

  const handleYearChange = (e) => {
    const newYear = parseInt(e.target.value);
    const newDate = new Date(newYear, currentDate.getMonth(), 1);
    setCurrentDate(newDate);
  };

  const handleViewChange = (newView) => {
    setView(newView);
  };

  // YENİ ETKİNLİK OLUŞTUR (POST)
  const handleSchedule = async () => {
    if (!newEvent.title || !newEvent.date) {
        alert("Please fill in Title and Date.");
        return;
    }

    try {
        const token = localStorage.getItem('token');
        
        let eventType = 'general';
        if (newEvent.role === 'Board Members Only') eventType = 'private';
        if (newEvent.role === 'Staff Only') eventType = 'committee';

        const response = await fetch('http://localhost:5000/api/meetings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({
                title: newEvent.title,
                date: newEvent.date,
                time: newEvent.time || "09:00",
                type: eventType,
                role: newEvent.role
            })
        });

        if (response.ok) {
            await fetchMeetings(token);
            setNewEvent({ title: '', date: '', time: '', role: 'All Residents', type: 'general' });
            alert("Meeting Scheduled Successfully!");
        } else {
            alert("Failed to schedule meeting.");
        }
    } catch (error) {
        console.error("Schedule Error:", error);
    }
  };

  // YENİ EKLENEN: TOPLANTI DÜZENLEME VE GÜNCELLEME (PUT)
  const handleUpdateMeeting = async (e) => {
    e?.preventDefault();
    if (!editingMeeting) return;

    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/meetings/${editingMeeting.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify(editingMeeting)
        });

        if (response.ok) {
            await fetchMeetings(token); // Listeyi yenile
            setShowEditModal(false);
            setEditingMeeting(null);
            alert("Meeting updated successfully!");
        } else {
            alert("Failed to update meeting.");
        }
    } catch (error) {
        console.error("Update Meeting Error:", error);
        alert("Server error occurred.");
    }
  };

  // YENİ EKLENEN: HIZLI 'YAPILDI' İŞARETLEME (PUT)
  const handleMarkCompleted = async (meeting) => {
    if (!window.confirm(`Mark "${meeting.title}" as completed?`)) return;

    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/meetings/${meeting.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ ...meeting, status: 'COMPLETED' })
        });

        if (response.ok) {
            await fetchMeetings(token); // Listeyi yenile
        } else {
            alert("Failed to mark as completed.");
        }
    } catch (error) {
        console.error("Mark Completed Error:", error);
    }
  };

  const getEventsForDay = (dateObj) => {
    if (!dateObj) return [];
    const checkDate = formatDateStr(dateObj);
    return events.filter(e => e.date === checkDate);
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

      {/* YENİ EKLENEN: TOPLANTI DÜZENLEME MODALI */}
      {showEditModal && editingMeeting && (
          <div className="modal-overlay" style={{zIndex: 9999}}>
              <div className="modal-content small" style={{maxWidth: '500px'}}>
                  <div className="modal-header">
                      <h3>Edit Meeting</h3>
                      <button onClick={() => { setShowEditModal(false); setEditingMeeting(null); }} style={{background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#64748b'}}>
                          <i className="fa-solid fa-xmark"></i>
                      </button>
                  </div>
                  <form className="modal-form" onSubmit={handleUpdateMeeting}>
                      <div className="form-group" style={{marginBottom: '15px'}}>
                          <label style={{display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#475569', fontWeight: '500'}}>TITLE</label>
                          <input 
                              type="text" 
                              required 
                              style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px'}} 
                              value={editingMeeting.title} 
                              onChange={(e) => setEditingMeeting({...editingMeeting, title: e.target.value})} 
                          />
                      </div>
                      <div className="row-group" style={{display: 'flex', gap: '15px', marginBottom: '15px'}}>
                          <div className="form-group" style={{flex: 1}}>
                              <label style={{display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#475569', fontWeight: '500'}}>DATE</label>
                              <input 
                                  type="date" 
                                  required 
                                  style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px'}} 
                                  value={editingMeeting.date} 
                                  onChange={(e) => setEditingMeeting({...editingMeeting, date: e.target.value})} 
                              />
                          </div>
                          <div className="form-group" style={{flex: 1}}>
                              <label style={{display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#475569', fontWeight: '500'}}>TIME</label>
                              <input 
                                  type="time" 
                                  required 
                                  style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px'}} 
                                  value={editingMeeting.time} 
                                  onChange={(e) => setEditingMeeting({...editingMeeting, time: e.target.value})} 
                              />
                          </div>
                      </div>
                      <div className="form-group" style={{marginBottom: '15px'}}>
                          <label style={{display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#475569', fontWeight: '500'}}>ATTENDEE ROLE</label>
                          <select 
                              style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px'}} 
                              value={editingMeeting.role} 
                              onChange={(e) => setEditingMeeting({...editingMeeting, role: e.target.value})}
                          >
                              <option>All Residents</option>
                              <option>Board Members Only</option>
                              <option>Staff Only</option>
                          </select>
                      </div>
                      <div className="form-group" style={{marginBottom: '20px'}}>
                          <label style={{display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#475569', fontWeight: '500'}}>STATUS</label>
                          <select 
                              style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px'}} 
                              value={editingMeeting.status || 'UPCOMING'} 
                              onChange={(e) => setEditingMeeting({...editingMeeting, status: e.target.value})}
                          >
                              <option value="UPCOMING">Upcoming / Planned</option>
                              <option value="COMPLETED">Completed</option>
                          </select>
                      </div>
                      <div className="modal-actions" style={{display: 'flex', gap: '10px', justifyContent: 'flex-end'}}>
                          <button type="button" onClick={() => { setShowEditModal(false); setEditingMeeting(null); }} style={{padding: '10px 15px', background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontWeight: '500'}}>Cancel</button>
                          <button type="submit" style={{padding: '10px 20px', background: '#1a73e8', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500'}}>Update Meeting</button>
                      </div>
                  </form>
              </div>
          </div>
      )}

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-brand">
            <div className="brand-logo"><i className="fa-solid fa-building"></i></div>
            <div className="brand-text">
                <h3>Smart Condo</h3>
                <span>{isAdmin ? 'Admin Portal' : 'Resident Portal'}</span>
            </div>
        </div>

        <nav className="sidebar-menu">
            <a href="#" onClick={() => onNavigate('dashboard')} className="menu-item">
                <i className="fa-solid fa-table-columns"></i> Dashboard
            </a>
            {isAdmin && (
                <a href="#" onClick={() => onNavigate('residents')} className="menu-item">
                    <i className="fa-solid fa-users"></i> Residents
                </a>
            )}
            <a href="#" onClick={() => onNavigate('finances')} className="menu-item">
                <i className="fa-solid fa-wallet"></i> Finances
            </a>
            <a href="#" onClick={() => onNavigate('voting')} className="menu-item">
                <i className="fa-solid fa-check-to-slot"></i> Voting
            </a>
            <a href="#" onClick={() => onNavigate('maintenance')} className="menu-item">
                <i className="fa-solid fa-screwdriver-wrench"></i> Maintenance
            </a>
            <a href="#" onClick={() => onNavigate('meetings')} className="menu-item active">
                <i className="fa-solid fa-calendar-days"></i> Meetings
            </a>
            {isAdmin && (
                <a href="#" onClick={() => onNavigate('settings')} className="menu-item"><i className="fa-solid fa-gear"></i> Settings</a>
            )}
        </nav>

        <div className="sidebar-footer">
            <button onClick={onLogout} className="logout-link" style={{width: '100%', justifyContent: 'center'}}><i className="fa-solid fa-arrow-right-from-bracket"></i> Logout</button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">
        <header className="top-header">
            <div className="page-title-group">
                <h2>Meetings & Events</h2>
                <span className="status-badge-green">DIGITAL DEMOCRACY ACTIVE</span>
            </div>
            
            <div className="header-actions">
                
                {/* 🔥 YENİ: HIZLI TEMA DEĞİŞTİRME BUTONU 🔥 */}
                <button 
                    className="icon-btn" 
                    onClick={toggleTheme} 
                    title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
                    style={{ fontSize: '1.2rem' }}
                >
                    <i className={isDarkMode ? "fa-solid fa-sun" : "fa-solid fa-moon"}></i>
                </button>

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

                {/* KULLANICI PROFİLİ VE MENÜSÜ */}
                <div className="user-profile" ref={profileMenuRef} onClick={() => setShowProfileMenu(!showProfileMenu)} style={{cursor: 'pointer', position: 'relative'}}>
                    <div className="user-info">
                        <h4>{currentUser.fullName}</h4>
                        <span style={{textTransform: 'capitalize'}}>{isAdmin ? 'Site Manager' : currentUser.role}</span>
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

        <div className="meetings-container">
            
            {/* LEFT: Calendar Grid */}
            <div className="calendar-section">
                <div className="calendar-header">
                    <div className="cal-controls">
                        <button className="nav-arrow" onClick={() => handleNavClick(-1)}>
                            <i className="fa-solid fa-chevron-left"></i>
                        </button>
                        
                        <div className="select-group">
                            <select 
                                className="cal-select" 
                                value={currentDate.getMonth()} 
                                onChange={handleMonthChange}
                            >
                                {months.map((m, index) => (
                                    <option key={index} value={index}>{m}</option>
                                ))}
                            </select>

                            <select 
                                className="cal-select" 
                                value={currentDate.getFullYear()} 
                                onChange={handleYearChange}
                            >
                                {years.map(y => (
                                    <option key={y} value={y}>{y}</option>
                                ))}
                            </select>
                        </div>

                        <button className="nav-arrow" onClick={() => handleNavClick(1)}>
                            <i className="fa-solid fa-chevron-right"></i>
                        </button>

                        <button className="btn-today" onClick={() => setCurrentDate(new Date())}>Today</button>
                    </div>

                    <div className="view-toggle">
                        <button 
                            className={view === 'Month' ? 'active' : ''} 
                            onClick={() => handleViewChange('Month')}
                        >
                            Month
                        </button>
                        <button 
                            className={view === 'Week' ? 'active' : ''} 
                            onClick={() => handleViewChange('Week')}
                        >
                            Week
                        </button>
                    </div>
                </div>

                <div className="calendar-grid">
                    <div className="day-name">SUN</div>
                    <div className="day-name">MON</div>
                    <div className="day-name">TUE</div>
                    <div className="day-name">WED</div>
                    <div className="day-name">THU</div>
                    <div className="day-name">FRI</div>
                    <div className="day-name">SAT</div>

                    {calendarDays.map((dayObj, index) => {
                        const dayEvents = getEventsForDay(dayObj);
                        const isToday = dayObj && formatDateStr(dayObj) === formatDateStr(new Date());

                        return (
                            <div key={index} className={`calendar-day ${dayObj ? '' : 'empty'} ${isToday ? 'today-highlight' : ''}`}>
                                {dayObj && (
                                    <span className="day-number">
                                        {dayObj.getDate()}
                                        {view === 'Week' && dayObj.getDate() === 1 ? ` ${months[dayObj.getMonth()].substring(0,3)}` : ''}
                                    </span>
                                )}
                                <div className="day-events">
                                    {dayEvents.map(ev => (
                                        <div key={ev.id} className={`event-chip ${ev.type}`} style={{ opacity: ev.status === 'COMPLETED' ? 0.6 : 1 }}>
                                            {ev.title} {ev.status === 'COMPLETED' && '✓'}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* RIGHT: Sidebar Panel */}
            <div className="events-sidebar">
                
                {/* YALNIZCA ADMİNLER ETKİNLİK OLUŞTURABİLİR */}
                {isAdmin && (
                    <div className="sidebar-card">
                        <h3>Create New Event</h3>
                        <div className="input-group">
                            <label>TITLE</label>
                            <input 
                                type="text" 
                                placeholder="e.g. Annual General Assembly" 
                                value={newEvent.title}
                                onChange={(e) => setNewEvent({...newEvent, title: e.target.value})}
                            />
                        </div>
                        <div className="row-group">
                            <div className="input-group">
                                <label>DATE</label>
                                <input 
                                    type="date" 
                                    value={newEvent.date}
                                    onChange={(e) => setNewEvent({...newEvent, date: e.target.value})}
                                />
                            </div>
                            <div className="input-group">
                                <label>TIME</label>
                                <input 
                                    type="time" 
                                    value={newEvent.time}
                                    onChange={(e) => setNewEvent({...newEvent, time: e.target.value})}
                                />
                            </div>
                        </div>
                        <div className="input-group">
                            <label>ATTENDEE ROLE</label>
                            <select 
                                value={newEvent.role}
                                onChange={(e) => setNewEvent({...newEvent, role: e.target.value})}
                            >
                                <option>All Residents</option>
                                <option>Board Members Only</option>
                                <option>Staff Only</option>
                            </select>
                        </div>
                        <button className="btn-schedule" onClick={handleSchedule}>Schedule Meeting</button>
                    </div>
                )}

                <div className="sidebar-card">
                    <div className="card-top">
                        <h3>Upcoming Events</h3>
                        <span className="badge-gray">{events.length} Total</span>
                    </div>

                    <div className="upcoming-list">
                        {loading ? (
                            <p style={{textAlign: 'center', color: '#64748b', fontSize: '0.9rem'}}>Loading...</p>
                        ) : events.length > 0 ? (
                            // GÜNCELLENDİ: Tarihe göre sıralar, tamamlanmış etkinlikleri de listeler.
                            events.sort((a,b) => new Date(a.date) - new Date(b.date)).slice(0,6).map(ev => (
                                <div key={ev.id} className="upcoming-item" style={{ opacity: ev.status === 'COMPLETED' ? 0.6 : 1, transition: 'all 0.3s' }}>
                                    <div className="up-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                                        <h4 style={{ textDecoration: ev.status === 'COMPLETED' ? 'line-through' : 'none' }}>{ev.title}</h4>
                                        
                                        {/* YENİ EKLENEN: Etiketler ve Yönetici Aksiyon Butonları */}
                                        <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
                                            {ev.status === 'COMPLETED' ? (
                                                <span className="tag-completed" style={{backgroundColor: '#e2e8f0', color: '#475569', padding: '2px 6px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 'bold'}}>COMPLETED</span>
                                            ) : (
                                                <>
                                                    {ev.type === 'private' && <span className="tag-private">PRIVATE</span>}
                                                    {ev.type === 'mandatory' && <span className="tag-mandatory" style={{backgroundColor: '#fef2f2', color: '#ef4444', padding: '2px 6px', borderRadius: '4px', fontSize: '0.65rem'}}>MANDATORY</span>}
                                                    {ev.type === 'committee' && <span className="tag-private" style={{backgroundColor: '#f0fdf4', color: '#16a34a'}}>COMMITTEE</span>}
                                                </>
                                            )}
                                            
                                            {/* Yöneticiler için Düzenle ve Tamamla Butonları */}
                                            {isAdmin && (
                                                <div style={{display: 'flex', gap: '5px', marginLeft: '5px'}}>
                                                    <button onClick={() => { setEditingMeeting(ev); setShowEditModal(true); }} style={{background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '2px'}} title="Edit Meeting">
                                                        <i className="fa-solid fa-pen"></i>
                                                    </button>
                                                    {ev.status !== 'COMPLETED' && (
                                                        <button onClick={() => handleMarkCompleted(ev)} style={{background: 'none', border: 'none', cursor: 'pointer', color: '#16a34a', padding: '2px'}} title="Mark as Completed">
                                                            <i className="fa-solid fa-check-circle"></i>
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="up-meta">
                                        <small><i className="fa-regular fa-clock"></i> {new Date(ev.date).toLocaleDateString()} {ev.time}</small>
                                        <small><i className="fa-solid fa-video"></i> Zoom</small>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p style={{textAlign: 'center', color: '#94a3b8', fontSize: '0.9rem'}}>No upcoming events.</p>
                        )}
                    </div>
                </div>

            </div>
        </div>
      </main>
    </div>
  );
};

export default Meetings;