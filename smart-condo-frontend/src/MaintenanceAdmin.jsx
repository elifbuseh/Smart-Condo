// src/MaintenanceAdmin.jsx
import React, { useState, useEffect, useRef } from 'react';
import './Dashboard.css';
import './MaintenanceAdmin.css';

// YENİ EKLENEN: isDarkMode ve toggleTheme propları eklendi
const MaintenanceAdmin = ({ onNavigate, onLogout, isDarkMode, toggleTheme }) => {
  // --- STATE ---
  const [tickets, setTickets] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [activeTab, setActiveTab] = useState('All Tickets');
  const [sortOrder, setSortOrder] = useState('newest'); 
  const [loading, setLoading] = useState(true);

  // KULLANICI BİLGİSİ
  const [currentUser, setCurrentUser] = useState({ fullName: 'Loading...', role: '' });

  // Header & Notification States
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const notifRef = useRef(null);

  // Profil ve Şifre Değiştirme State'leri
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
  });

  // Modals State
  const [showNewTicketModal, setShowNewTicketModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);

  // Ticket Menu State
  const [showTicketMenu, setShowTicketMenu] = useState(false);
  const ticketMenuRef = useRef(null);

  // Form Inputs State
  const [updateNote, setUpdateNote] = useState("");
  const [updateStatus, setUpdateStatus] = useState(""); 
  const [assignee, setAssignee] = useState("");

  const [newTicketForm, setNewTicketForm] = useState({
    resident: '', unit: '', category: 'Plumbing', priority: 'Low', title: '', description: '', photo: null
  });

  // --- API: BİLETLERİ, KULLANICIYI VE BİLDİRİMLERİ GETİR ---
  useEffect(() => {
    const fetchData = async () => {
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
                setCurrentUser(userData);
            }

            // 2. Bildirimleri Getir (Beyaz Ekran Korumalı)
            const notifRes = await fetch('http://localhost:5000/api/auth/notifications', { 
                headers: { 'Authorization': `Bearer ${token}` } 
            });
            if (notifRes.ok) {
                const notifData = await notifRes.json();
                setNotifications(Array.isArray(notifData) ? notifData : []);
            }

            // 3. Biletleri Getir (Beyaz Ekran Korumalı)
            const ticketsRes = await fetch('http://localhost:5000/api/maintenance', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (ticketsRes.ok) {
                const ticketsData = await ticketsRes.json();
                const safeTicketsData = Array.isArray(ticketsData) ? ticketsData : [];
                setTickets(safeTicketsData);
                if (safeTicketsData.length > 0) setSelectedTicket(safeTicketsData[0]);
            }
        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            setLoading(false);
        }
    };

    fetchData();
  }, [onLogout]);

  // --- ROL KONTROLÜ ---
  const isAdminOrManager = currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER';

  useEffect(() => {
    if (selectedTicket) {
      setUpdateStatus(selectedTicket.status);
      setUpdateNote("");
    }
  }, [selectedTicket]);

  // Menüler dışına tıklayınca kapatma işlemleri
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (ticketMenuRef.current && !ticketMenuRef.current.contains(event.target)) setShowTicketMenu(false);
      if (notifRef.current && !notifRef.current.contains(event.target)) setShowNotifications(false);
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) setShowProfileMenu(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [ticketMenuRef, notifRef, profileMenuRef]);

  // --- GÜVENLİ BİLDİRİM LİSTESİ ---
  const safeNotifications = Array.isArray(notifications) ? notifications : [];
  const unreadNotifsCount = safeNotifications.filter(n => !n.isRead).length;

  // --- LOGIC ---
  const getFilteredTickets = () => {
    let filtered = Array.isArray(tickets) ? tickets : [];
    
    if (activeTab !== 'All Tickets') {
      const statusKey = activeTab === 'New' ? 'New' : activeTab === 'Resolved' ? 'Resolved' : 'In Progress';
      filtered = filtered.filter(t => t.status === statusKey);
    }

    if (sortOrder === 'newest') {
        filtered = [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date));
    } else if (sortOrder === 'priority') {
        const priorityMap = { 'Emergency': 4, 'High': 3, 'Medium': 2, 'Low': 1 };
        filtered = [...filtered].sort((a, b) => priorityMap[(b.priority || 'Low')] - priorityMap[(a.priority || 'Low')]);
    }

    return filtered;
  };

  const displayedTickets = getFilteredTickets();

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

  // --- HANDLERS ---
  const refreshTickets = async () => {
    const token = localStorage.getItem('token');
    const res = await fetch('http://localhost:5000/api/maintenance', { headers: { 'Authorization': `Bearer ${token}` }});
    if (res.ok) {
        const data = await res.json();
        const safeData = Array.isArray(data) ? data : [];
        setTickets(safeData);
        if (selectedTicket) {
            const updated = safeData.find(t => t.id === selectedTicket.id);
            if(updated) setSelectedTicket(updated);
        }
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    
    try {
        const token = localStorage.getItem('token');
        
        const formData = new FormData();
        formData.append('resident', isAdminOrManager ? newTicketForm.resident : currentUser.fullName);
        formData.append('unit', newTicketForm.unit);
        formData.append('category', newTicketForm.category);
        formData.append('priority', newTicketForm.priority);
        formData.append('title', newTicketForm.title);
        formData.append('description', newTicketForm.description);
        
        if (newTicketForm.photo) {
            formData.append('photo', newTicketForm.photo);
        }

        const response = await fetch('http://localhost:5000/api/maintenance', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
        });

        const data = await response.json();

        if (response.ok) {
            await refreshTickets(); 
            setShowNewTicketModal(false);
            setNewTicketForm({ resident: '', unit: '', category: 'Plumbing', priority: 'Low', title: '', description: '', photo: null });
            setActiveTab('All Tickets');
            alert("New ticket created successfully!");
        } else {
            alert(data.message || "Failed to create ticket.");
        }
    } catch (error) {
        console.error("Error creating ticket:", error);
        alert("Server error occurred.");
    }
  };

  const handleSubmitUpdate = async () => {
    if (!updateNote && updateStatus === selectedTicket.status) {
        alert("Please change status or add a note.");
        return;
    }

    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/maintenance/${selectedTicket.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status: updateStatus, note: updateNote })
        });

        if (response.ok) {
            await refreshTickets();
            setUpdateNote("");
            alert("Ticket updated successfully!");
        }
    } catch (error) {
        console.error("Error updating ticket:", error);
    }
  };

  const handleAssignStaff = async () => {
    if (!assignee) return;
    
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/maintenance/${selectedTicket.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status: 'In Progress', note: `Assigned to ${assignee}` })
        });

        if (response.ok) {
            await refreshTickets();
            setShowAssignModal(false);
            setAssignee("");
        }
    } catch (error) {
        console.error("Error assigning staff:", error);
    }
  };

  const handleDeleteTicket = async () => {
    if(!selectedTicket) return;
    if(window.confirm("Are you sure you want to delete this ticket?")) {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`http://localhost:5000/api/maintenance/${selectedTicket.id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                const updatedList = Array.isArray(tickets) ? tickets.filter(t => t.id !== selectedTicket.id) : [];
                setTickets(updatedList);
                setShowTicketMenu(false);
                setSelectedTicket(updatedList.length > 0 ? updatedList[0] : null);
            }
        } catch (error) {
            console.error("Error deleting ticket:", error);
        }
    }
  };

  const handleEscalate = async () => {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/maintenance/${selectedTicket.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ priority: 'Emergency', note: "Marked as Emergency" })
        });

        if (response.ok) {
            await refreshTickets();
            setShowTicketMenu(false);
        }
    } catch (error) {
        console.error("Error escalating ticket:", error);
    }
  };

  const handleContactResident = () => {
    alert(`Starting chat with ${selectedTicket.resident} regarding Unit ${selectedTicket.unit}...`);
    setShowTicketMenu(false);
  };

  const toggleFilter = () => {
      setSortOrder(prev => prev === 'newest' ? 'priority' : 'newest');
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

      {/* --- MODALS --- */}
      {showAssignModal && isAdminOrManager && (
        <div className="modal-overlay">
            <div className="modal-content small">
                <div className="modal-header">
                    <h3>Assign Staff</h3>
                    <button onClick={() => setShowAssignModal(false)}><i className="fa-solid fa-xmark"></i></button>
                </div>
                <div className="modal-body">
                    <label>Select Staff Member</label>
                    <select className="modal-select" onChange={(e) => setAssignee(e.target.value)}>
                        <option value="">Choose...</option>
                        <option value="Marcus Richardson">Marcus Richardson (Manager)</option>
                        <option value="Dave Plumber">Dave (Plumbing)</option>
                        <option value="Sarah Tech">Sarah (Electrical)</option>
                    </select>
                    <button className="btn-modal-action" onClick={handleAssignStaff}>Assign</button>
                </div>
            </div>
        </div>
      )}

      {showPhotoModal && selectedTicket && (
        <div className="modal-overlay" onClick={() => setShowPhotoModal(false)}>
            <div className="modal-content photo-view" onClick={(e) => e.stopPropagation()}>
                <button className="close-photo" onClick={() => setShowPhotoModal(false)}><i className="fa-solid fa-xmark"></i></button>
                <h3>Attached Photos</h3>
                <div className="photo-gallery-large">
                    {selectedTicket.photos && selectedTicket.photos.length > 0 ? (
                        selectedTicket.photos.map((img, idx) => (
                            <img key={idx} src={`http://localhost:5000${img}`} alt="Evidence" />
                        ))
                    ) : (
                        <p>No photos attached.</p>
                    )}
                </div>
            </div>
        </div>
      )}

      {showNewTicketModal && (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h3>Create New Ticket</h3>
                    <button onClick={() => setShowNewTicketModal(false)}><i className="fa-solid fa-xmark"></i></button>
                </div>
                <form onSubmit={handleCreateTicket}>
                    <div className="form-row">
                        <div className="form-group">
                            <label>Resident Name</label>
                            <input 
                                type="text" 
                                placeholder="e.g. Merve Yilmaz" 
                                required 
                                value={isAdminOrManager ? newTicketForm.resident : currentUser.fullName}
                                onChange={(e) => setNewTicketForm({...newTicketForm, resident: e.target.value})} 
                                disabled={!isAdminOrManager} 
                            />
                        </div>
                        <div className="form-group">
                            <label>Unit</label>
                            <input type="text" placeholder="e.g. A-101" required value={newTicketForm.unit} onChange={(e) => setNewTicketForm({...newTicketForm, unit: e.target.value})} />
                        </div>
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <label>Category</label>
                            <select value={newTicketForm.category} onChange={(e) => setNewTicketForm({...newTicketForm, category: e.target.value})}>
                                <option value="Plumbing">Plumbing</option>
                                <option value="Security">Security</option>
                                <option value="Electrical">Electrical</option>
                                <option value="Common Area">Common Area</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Priority</label>
                            <select value={newTicketForm.priority} onChange={(e) => setNewTicketForm({...newTicketForm, priority: e.target.value})}>
                                <option value="Low">Low</option>
                                <option value="Medium">Medium</option>
                                <option value="High">High</option>
                                <option value="Emergency">Emergency</option>
                            </select>
                        </div>
                    </div>
                    <div className="form-group">
                        <label>Issue Title</label>
                        <input type="text" required value={newTicketForm.title} onChange={(e) => setNewTicketForm({...newTicketForm, title: e.target.value})} />
                    </div>
                    <div className="form-group">
                        <label>Description</label>
                        <textarea rows="3" required value={newTicketForm.description} onChange={(e) => setNewTicketForm({...newTicketForm, description: e.target.value})}></textarea>
                    </div>
                    
                    <div className="form-group" style={{marginTop: '15px'}}>
                        <label style={{display: 'block', marginBottom: '8px', fontSize: '0.85rem', fontWeight: '600', color: '#475569'}}>Attach a Photo (Optional)</label>
                        <input 
                            type="file" 
                            accept="image/*"
                            onChange={(e) => setNewTicketForm({...newTicketForm, photo: e.target.files[0]})}
                            style={{
                                width: '100%', padding: '10px', border: '1px dashed #cbd5e1', 
                                borderRadius: '8px', backgroundColor: '#f8fafc', color: '#64748b',
                                cursor: 'pointer'
                            }}
                        />
                        {newTicketForm.photo && <small style={{display:'block', marginTop:'5px', color:'#16a34a'}}>✓ {newTicketForm.photo.name} selected.</small>}
                    </div>

                    <div className="modal-actions" style={{marginTop: '25px'}}>
                        <button type="submit" className="btn-modal-action" style={{width: '100%', padding: '12px', fontSize: '1rem'}}>Create Ticket</button>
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
            <a href="#" onClick={() => onNavigate('dashboard')} className="menu-item">
                <i className="fa-solid fa-table-columns"></i> Dashboard
            </a>
            
            {isAdminOrManager && (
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
            
            {/* KIRMIZI ROZET (BADGE) TAMAMEN KALDIRILDI */}
            <a href="#" onClick={() => onNavigate('maintenance')} className="menu-item active">
                <i className="fa-solid fa-screwdriver-wrench"></i> Maintenance
            </a>
            
            <a href="#" onClick={() => onNavigate('meetings')} className="menu-item"><i className="fa-solid fa-calendar-days"></i> Meetings</a>
            
            {isAdminOrManager && (
                <a href="#" onClick={() => onNavigate('settings')} className="menu-item"><i className="fa-solid fa-gear"></i> Settings</a>
            )}
        </nav>

        <div className="sidebar-footer">
            <button className="add-expense-btn" onClick={() => setShowNewTicketModal(true)}>
                <i className="fa-solid fa-plus"></i> New Ticket
            </button>
            <button onClick={onLogout} className="logout-link"><i className="fa-solid fa-arrow-right-from-bracket"></i> Logout</button>
        </div>
      </aside>

      {/* --- MAIN CONTENT --- */}
      <main className="main-content">
        
        {/* ÜST HEADER ÇUBUĞU */}
        <header className="top-header">
            <div className="header-left"></div>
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

                {/* PROFİL MENÜSÜ */}
                <div className="user-profile" ref={profileMenuRef} onClick={() => setShowProfileMenu(!showProfileMenu)} style={{cursor: 'pointer', position: 'relative'}}>
                    <div className="user-info">
                        <h4>{currentUser.fullName}</h4>
                        <span style={{textTransform: 'capitalize'}}>{isAdminOrManager ? 'Site Manager' : currentUser.role}</span>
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
                <p style={{marginTop:'10px'}}>Loading tickets...</p>
            </div>
        ) : (
            <div className="maintenance-admin-container">
                <div className="admin-page-header">
                    <div>
                        <h2>Maintenance & Support</h2>
                        <p>{isAdminOrManager ? `Manage ${Array.isArray(tickets) ? tickets.filter(t => t.status !== 'Resolved').length : 0} open resident requests` : 'Track your maintenance requests'}</p>
                    </div>
                    <div className="header-actions-right">
                        <button className="btn-filter" onClick={toggleFilter}>
                            <i className={`fa-solid ${sortOrder === 'newest' ? 'fa-arrow-down-short-wide' : 'fa-triangle-exclamation'}`}></i> 
                            Sort: {sortOrder === 'newest' ? 'Newest' : 'Priority'}
                        </button>
                        <button className="btn-primary" onClick={() => setShowNewTicketModal(true)}>
                            <i className="fa-solid fa-plus"></i> New Ticket
                        </button>
                    </div>
                </div>

                <div className="split-view">
                    {/* SOL PANEL - TABLO */}
                    <div className="ticket-list-panel">
                        <div className="tabs-row">
                            {['All Tickets', 'New', 'In Progress', 'Resolved'].map(tab => (
                                <button 
                                    key={tab} 
                                    className={`tab-link ${activeTab === tab ? 'active' : ''}`} 
                                    onClick={() => setActiveTab(tab)}
                                >
                                    {tab} 
                                    {tab === 'All Tickets' && <span className="count-badge">{Array.isArray(tickets) ? tickets.length : 0}</span>}
                                </button>
                            ))}
                        </div>

                        <div className="table-scroll-container">
                            <table className="ticket-table">
                                <thead>
                                    <tr>
                                        <th>RESIDENT</th>
                                        <th>UNIT</th>
                                        <th>CATEGORY</th>
                                        <th>PRIORITY</th>
                                        <th>STATUS</th>
                                        <th>ACTION</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {displayedTickets.map(ticket => (
                                        <tr key={ticket.id} className={selectedTicket?.id === ticket.id ? 'selected-row' : ''} onClick={() => setSelectedTicket(ticket)}>
                                            <td>
                                                <div className="res-cell" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    <div className="avatar-placeholder" style={{width: '32px', height: '32px', backgroundColor: '#f1f5f9', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b'}}>
                                                        <i className="fa-solid fa-user"></i>
                                                    </div>
                                                    <strong>{ticket.resident}</strong>
                                                </div>
                                            </td>
                                            <td className="unit-text">{ticket.unit}</td>
                                            <td>
                                                <div className="cat-cell">
                                                    <i className={`fa-solid ${ticket.category === 'Plumbing' ? 'fa-faucet' : ticket.category === 'Security' ? 'fa-shield-halved' : 'fa-building'}`}></i>
                                                    {ticket.category}
                                                </div>
                                            </td>
                                            <td>
                                                <span className={`prio-badge ${(ticket.priority || 'Low').toLowerCase().replace(' ', '-')}`}>{(ticket.priority || 'Low').toUpperCase()}</span>
                                            </td>
                                            <td>
                                                <span className={`status-tag ${(ticket.status || 'New').toLowerCase().replace(' ', '-')}`}>{ticket.status || 'New'}</span>
                                            </td>
                                            <td>
                                                <button className="view-link">View</button>
                                            </td>
                                        </tr>
                                    ))}
                                    {displayedTickets.length === 0 && (
                                        <tr><td colSpan="6" style={{textAlign:'center', padding:'20px', color:'#999'}}>No tickets found.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* SAĞ PANEL - DETAYLAR */}
                    {selectedTicket && (
                        <div className="ticket-detail-panel">
                            <div className="detail-header">
                                <div>
                                    <small className="ticket-id-label">TICKET #{selectedTicket.id}</small>
                                    <h3>{selectedTicket.title}</h3>
                                    <span className="report-time">Created {new Date(selectedTicket.date).toLocaleDateString()} by {selectedTicket.resident}</span>
                                </div>
                                <button className="close-btn" onClick={() => setSelectedTicket(null)}><i className="fa-solid fa-xmark"></i></button>
                            </div>

                            {/* BU AKSİYONLAR SADECE YÖNETİCİLERE GÖZÜKÜR */}
                            {isAdminOrManager && (
                                <div className="detail-actions">
                                    <button className="assign-btn" onClick={() => setShowAssignModal(true)}>
                                        <i className="fa-solid fa-user-plus"></i> Assign Staff
                                    </button>
                                    
                                    <div className="menu-container" ref={ticketMenuRef}>
                                        <button className="more-btn" onClick={() => setShowTicketMenu(!showTicketMenu)}>
                                            <i className="fa-solid fa-ellipsis"></i>
                                        </button>
                                        {showTicketMenu && (
                                            <div className="dropdown-menu-ticket">
                                                <button className="menu-item" onClick={handleEscalate}>
                                                    <i className="fa-solid fa-triangle-exclamation" style={{color:'#ef4444'}}></i> Mark as Emergency
                                                </button>
                                                <button className="menu-item" onClick={handleContactResident}>
                                                    <i className="fa-solid fa-envelope"></i> Contact Resident
                                                </button>
                                                <button className="menu-item" onClick={() => window.print()}>
                                                    <i className="fa-solid fa-print"></i> Print Details
                                                </button>
                                                <hr />
                                                <button className="menu-item delete" onClick={handleDeleteTicket}>
                                                    <i className="fa-solid fa-trash"></i> Delete Ticket
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="detail-body">
                                <div className="detail-section">
                                    <label className="section-label">ISSUE DESCRIPTION</label>
                                    <p className="desc-text">{selectedTicket.description}</p>
                                </div>

                                <div className="detail-section">
                                    <div className="sec-head">
                                        <label className="section-label">UPLOADED PHOTOS</label>
                                        {selectedTicket.photos && selectedTicket.photos.length > 0 && (
                                            <button className="link-btn" onClick={() => setShowPhotoModal(true)}>VIEW ALL</button>
                                        )}
                                    </div>
                                    <div className="photo-grid">
                                        {selectedTicket.photos && selectedTicket.photos.slice(0, 2).map((img, idx) => (
                                            <div key={idx} className="photo-item" style={{backgroundImage: `url(http://localhost:5000${img})`}} onClick={() => setShowPhotoModal(true)}></div>
                                        ))}
                                        {(!selectedTicket.photos || selectedTicket.photos.length === 0) && <div className="no-photo">No Photos</div>}
                                    </div>
                                </div>

                                {/* DURUM GÜNCELLEME SADECE YÖNETİCİLERE GÖZÜKÜR */}
                                {isAdminOrManager && (
                                    <div className="update-box">
                                        <label className="section-label">Update Status & Note</label>
                                        <select 
                                            className="status-select" 
                                            value={updateStatus} 
                                            onChange={(e) => setUpdateStatus(e.target.value)}
                                        >
                                            <option value="New">New</option>
                                            <option value="In Progress">In Progress</option>
                                            <option value="Resolved">Resolved</option>
                                        </select>
                                        
                                        <textarea 
                                            placeholder="Add internal note..." 
                                            rows="3"
                                            value={updateNote}
                                            onChange={(e) => setUpdateNote(e.target.value)}
                                        ></textarea>
                                        <button className="submit-update-btn" onClick={handleSubmitUpdate}>Submit Update</button>
                                    </div>
                                )}

                                <div className="activity-log-section">
                                    <label className="section-label">ACTIVITY LOG</label>
                                    <div className="timeline">
                                        {selectedTicket.activityLog && selectedTicket.activityLog.map((log, idx) => (
                                            <div key={idx} className="log-item">
                                                <div className="timeline-line"></div>
                                                <div className={`log-dot ${log.active ? 'active' : ''}`}></div>
                                                <div className="log-content">
                                                    <strong>{log.title}</strong>
                                                    <small>{log.time} • {log.user}</small>
                                                </div>
                                            </div>
                                        ))}
                                        {(!selectedTicket.activityLog || selectedTicket.activityLog.length === 0) && (
                                            <p style={{fontSize: '0.85rem', color: '#94a3b8'}}>No activity yet.</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        )}
      </main>
    </div>
  );
};

export default MaintenanceAdmin;