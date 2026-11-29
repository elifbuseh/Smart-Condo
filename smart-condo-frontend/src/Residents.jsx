// src/Residents.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import './Dashboard.css';
import './Residents.css';

const Residents = ({ onNavigate, onLogout, isDarkMode, toggleTheme }) => {
  // --- STATE ---
  // YENİ EKLENEN: 'Active', 'Waitlist' ve artık 'Passive' sekmeleri var.
  const [activeTab, setActiveTab] = useState('Active'); 
  const [showRequestsModal, setShowRequestsModal] = useState(false); 
  
  // Header & Notification States
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const notifRef = useRef(null);
  
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);
  const [currentUser, setCurrentUser] = useState({ name: 'Loading...', role: '' });

  // Add Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newResident, setNewResident] = useState({
      unit: '',
      name: '',
      email: '',
      role: 'Tenant',
      status: 'Paid',
      password: ''
  });

  // Edit Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingResident, setEditingResident] = useState(null);

  // Bulk Message Modal State
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkMessage, setBulkMessage] = useState("");

  // --- DATA STATES (Backend Bağlantısı) ---
  const [residents, setResidents] = useState([]); 
  const [loading, setLoading] = useState(true);   

  // Filtreler
  const [searchTerm, setSearchTerm] = useState("");
  const [filterBlock, setFilterBlock] = useState("All");
  const [filterRole, setFilterRole] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");
  const [selectedIds, setSelectedIds] = useState([]);

  // --- API BAĞLANTISI (Sakinleri ve Header Bilgilerini Getir) ---
  useEffect(() => {
    const fetchAllData = async () => {
        const token = localStorage.getItem('token');
        if (!token) return;

        try {
            // 1. Kullanıcı Bilgisi (Header İçin)
            const userRes = await fetch('http://localhost:5000/api/auth/me', { headers: { 'Authorization': `Bearer ${token}` } });
            if (userRes.ok) {
                const user = await userRes.json();
                setCurrentUser({ name: user.fullName || 'User', role: user.role === 'ADMIN' || user.role === 'MANAGER' ? 'Site Manager' : user.role });
            }

            // 2. Bildirimler 
            const notifRes = await fetch('http://localhost:5000/api/auth/notifications', { headers: { 'Authorization': `Bearer ${token}` } });
            if (notifRes.ok) {
                const notifData = await notifRes.json();
                setNotifications(Array.isArray(notifData) ? notifData : []);
            }

            // 3. Sakinler 
            const response = await fetch('http://localhost:5000/api/residents', { headers: { 'Authorization': `Bearer ${token}` } });
            if (response.ok) {
                const data = await response.json();
                setResidents(Array.isArray(data) ? data : []);
            } else {
                console.error("Failed to fetch residents");
            }
        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            setLoading(false);
        }
    };

    fetchAllData();
  }, []);

  // Bildirim ve profil menüsü dışına tıklayınca kapatma
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) setShowNotifications(false);
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) setShowProfileMenu(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // --- BEYAZ EKRAN KORUMALI LİSTELER ---
  const safeResidents = Array.isArray(residents) ? residents : [];
  const safeNotifications = Array.isArray(notifications) ? notifications : [];

  // YENİ EKLENEN/GÜNCELLENEN MANTIK: 
  // - activeResidents: Sadece 'ACTIVE' olanları içerir (eski mantıkta 'PENDING' olmayan herkesi alıyordu, şimdi daha kesin).
  // - passiveResidents: Sadece 'MOVED_OUT' veya 'BANNED' olanları içerir.
  const activeResidents = safeResidents.filter(r => r.status && r.status.toUpperCase() !== 'PENDING' && r.status.toUpperCase() !== 'MOVED_OUT' && r.status.toUpperCase() !== 'BANNED');
  const waitlistResidents = safeResidents.filter(r => r.status && r.status.toUpperCase() === 'PENDING');
  const passiveResidents = safeResidents.filter(r => r.status && (r.status.toUpperCase() === 'MOVED_OUT' || r.status.toUpperCase() === 'BANNED'));
  
  const approvals = waitlistResidents;
  const unreadNotifsCount = safeNotifications.filter(n => !n.isRead).length;

  // --- CANLI İSTATİSTİK HESAPLAMALARI ---
  const totalResidentsCount = safeResidents.length;
  const activeResidentsCount = activeResidents.length;
  const activeRate = totalResidentsCount > 0 ? ((activeResidentsCount / totalResidentsCount) * 100).toFixed(1) : 0;
  
  const totalDebtAmount = activeResidents.reduce((acc, curr) => acc + (Number(curr.debt) || 0), 0);
  const residentsInDebt = activeResidents.filter(r => (Number(r.debt) || 0) > 0).length;

  // --- API BAĞLANTILARI ---
  const handleAddResident = async (e) => {
      e.preventDefault();
      if(!newResident.name || !newResident.email) {
          alert("Name and Email are required!");
          return;
      }

      try {
          const token = localStorage.getItem('token');
          const response = await fetch('http://localhost:5000/api/residents', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
              body: JSON.stringify(newResident)
          });

          const data = await response.json();

          if (response.ok) {
              const addedResident = {
                  id: data.id, unit: newResident.unit || 'No Unit', name: data.fullName, email: data.email,
                  role: data.role, status: newResident.status, debt: 0, lastActivity: "Just now", avatar: null 
              };
              setResidents([addedResident, ...safeResidents]); 
              setShowAddModal(false); 
              setNewResident({ unit: '', name: '', email: '', role: 'Tenant', status: 'Paid', password: '' }); 
              alert("New resident added successfully!");
          } else {
              alert(data.message || "Failed to add resident.");
          }
      } catch (error) {
          console.error("Error adding resident:", error);
          alert("Server error occurred.");
      }
  };

  const openEditModal = (resident) => {
      setEditingResident({
          id: resident.id, unit: resident.unit === 'No Unit' ? '' : resident.unit,
          name: resident.name, email: resident.email, role: resident.role, status: resident.status
      });
      setShowEditModal(true);
  };

  const handleUpdateResident = async (e) => {
      e.preventDefault();
      try {
          const token = localStorage.getItem('token');
          const response = await fetch(`http://localhost:5000/api/residents/${editingResident.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
              body: JSON.stringify(editingResident)
          });

          if (response.ok) {
              const updatedData = await response.json();
              setResidents(safeResidents.map(r => r.id === updatedData.id ? { ...r, ...updatedData } : r));
              setShowEditModal(false);
              alert("Resident information updated successfully!");
          } else {
              const errorData = await response.json();
              alert(errorData.message || "Failed to update resident.");
          }
      } catch (error) {
          console.error("Error updating resident:", error);
          alert("Server error occurred.");
      }
  };

  const handleApprove = async (id) => {
      try {
          const token = localStorage.getItem('token');
          const response = await fetch(`http://localhost:5000/api/residents/${id}/approve`, {
              method: 'PUT',
              headers: { 'Authorization': `Bearer ${token}` }
          });

          if (response.ok) {
              setResidents(safeResidents.map(r => r.id === id ? { ...r, status: 'Paid' } : r));
              alert("Resident successfully approved!");
              if (approvals.length <= 1) setShowRequestsModal(false);
          } else {
              alert("Approval failed.");
          }
      } catch (error) {
          console.error("Approve Error:", error);
          alert("Server error occurred.");
      }
  };

  const markNotificationsRead = async () => {
      try {
          const token = localStorage.getItem('token');
          await fetch('http://localhost:5000/api/auth/notifications/read', { method: 'PUT', headers: { 'Authorization': `Bearer ${token}` } });
          setNotifications(safeNotifications.map(n => ({...n, isRead: true})));
      } catch (error) {
          console.error(error);
      }
  };

  // YENİ EKLENEN MANTIK: Hangi sekme seçiliyse o listeyi döner.
  const currentDataList = activeTab === 'Active' ? activeResidents : (activeTab === 'Waitlist' ? waitlistResidents : passiveResidents);

  const filteredResidents = useMemo(() => {
    return currentDataList.filter(r => {
      const rName = String(r.name || "");
      const rUnit = String(r.unit || "");
      const rRole = String(r.role || "");
      const rStatus = String(r.status || "");

      const matchesSearch = rName.toLowerCase().includes(searchTerm.toLowerCase()) || rUnit.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesBlock = filterBlock === "All" || rUnit.startsWith(filterBlock) || (activeTab === 'Waitlist'); 
      const matchesRole = filterRole === "All" || rRole.toLowerCase() === filterRole.toLowerCase();
      
      let matchesStatus = true;
      if (filterStatus === 'Debt') {
          matchesStatus = (Number(r.debt) || 0) > 0;
      } else if (filterStatus !== 'All') {
          matchesStatus = rStatus.toLowerCase() === filterStatus.toLowerCase();
      }
      
      return matchesSearch && matchesBlock && matchesRole && matchesStatus;
    });
  }, [currentDataList, searchTerm, filterBlock, filterRole, filterStatus, activeTab]);

  const handleExport = () => {
      if (filteredResidents.length === 0) return alert("No data available to export.");
      
      const headers = ["Unit", "Name", "Email", "Role", "Status", "Debt Amount"];
      const csvData = filteredResidents.map(r => `${r.unit},${r.name},${r.email},${r.role},${r.status},${r.debt || 0}`);
      const csvString = [headers.join(","), ...csvData].join("\n");
      
      const blob = new Blob([csvString], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `SmartCondo_Residents_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
  };

  const handleReviewDelinquencies = () => {
    setActiveTab('Active'); setFilterStatus('Debt'); setFilterBlock('All'); setFilterRole('All'); setSearchTerm('');
  };
  
  const handleSelectAll = (e) => {
    if (e.target.checked) setSelectedIds(filteredResidents.map(r => r.id));
    else setSelectedIds([]);
  };
  
  const handleSelectOne = (id) => {
    if (selectedIds.includes(id)) setSelectedIds(selectedIds.filter(sid => sid !== id));
    else setSelectedIds([...selectedIds, id]);
  };
  
  const handleBulkMessageClick = () => {
    if (selectedIds.length === 0) return alert("Please select at least one resident to send a message.");
    setShowBulkModal(true);
  };

  const handleBulkMessageSubmit = async (e) => {
      e.preventDefault();
      if (!bulkMessage.trim()) return alert("Message cannot be empty.");
      
      try {
          const token = localStorage.getItem('token');
          const response = await fetch('http://localhost:5000/api/residents/bulk-message', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
              body: JSON.stringify({ userIds: selectedIds, message: bulkMessage })
          });

          if (response.ok) {
              alert(`Message successfully sent to ${selectedIds.length} resident(s)!`);
              setShowBulkModal(false);
              setBulkMessage("");
              setSelectedIds([]); 
          } else {
              alert("Failed to send message.");
          }
      } catch (error) {
          console.error("Bulk message error:", error);
          alert("Server error occurred.");
      }
  };

  return (
    <div className="dashboard-layout">
      
      {/* ADD RESIDENT MODAL */}
      {showAddModal && (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h3>Add New Resident</h3>
                    <button onClick={() => setShowAddModal(false)}><i className="fa-solid fa-xmark"></i></button>
                </div>
                <form className="modal-form" onSubmit={handleAddResident}>
                    <div className="form-row">
                        <div className="form-group">
                            <label>Unit Number</label>
                            <input type="text" placeholder="e.g. A-101 (Optional)" value={newResident.unit} onChange={(e) => setNewResident({...newResident, unit: e.target.value})} />
                        </div>
                        <div className="form-group">
                            <label>Role</label>
                            <select value={newResident.role} onChange={(e) => setNewResident({...newResident, role: e.target.value})}>
                                <option value="Tenant">Tenant</option>
                                <option value="Landlord">Landlord</option>
                            </select>
                        </div>
                    </div>
                    <div className="form-group">
                        <label>Full Name *</label>
                        <input type="text" placeholder="John Doe" required value={newResident.name} onChange={(e) => setNewResident({...newResident, name: e.target.value})} />
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <label>Email Address *</label>
                            <input type="email" placeholder="email@example.com" required value={newResident.email} onChange={(e) => setNewResident({...newResident, email: e.target.value})} />
                        </div>
                        <div className="form-group">
                            <label>Initial Password</label>
                            <input type="text" placeholder="Leave blank for '123456'" value={newResident.password} onChange={(e) => setNewResident({...newResident, password: e.target.value})} />
                        </div>
                    </div>
                    <div className="form-group">
                        <label>Initial Payment Status</label>
                        <select value={newResident.status} onChange={(e) => setNewResident({...newResident, status: e.target.value})}>
                            <option value="Paid">Paid</option>
                            <option value="Arrears">Arrears (Debt)</option>
                            <option value="Pending">Pending (Waitlist)</option>
                        </select>
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="btn-reject" style={{padding: '10px 20px', backgroundColor: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', fontWeight: '500'}} onClick={() => setShowAddModal(false)}>Cancel</button>
                        <button type="submit" className="btn-primary" style={{padding: '10px 20px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontWeight: '500'}}>Save Resident</button>
                    </div>
                </form>
            </div>
        </div>
      )}

      {/* EDIT RESIDENT MODAL */}
      {showEditModal && editingResident && (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h3>Edit Resident Information</h3>
                    <button onClick={() => setShowEditModal(false)}><i className="fa-solid fa-xmark"></i></button>
                </div>
                <form className="modal-form" onSubmit={handleUpdateResident}>
                    <div className="form-row">
                        <div className="form-group">
                            <label>Unit Number</label>
                            <input type="text" placeholder="e.g. A-101" value={editingResident.unit} onChange={(e) => setEditingResident({...editingResident, unit: e.target.value})} />
                        </div>
                        <div className="form-group">
                            <label>Role</label>
                            <select value={editingResident.role} onChange={(e) => setEditingResident({...editingResident, role: e.target.value})}>
                                <option value="TENANT">Tenant</option>
                                <option value="LANDLORD">Landlord</option>
                                <option value="APPLICANT">Applicant</option>
                            </select>
                        </div>
                    </div>
                    <div className="form-group">
                        <label>Full Name *</label>
                        <input type="text" required value={editingResident.name} onChange={(e) => setEditingResident({...editingResident, name: e.target.value})} />
                    </div>
                    <div className="form-group">
                        <label>Email Address *</label>
                        <input type="email" required value={editingResident.email} onChange={(e) => setEditingResident({...editingResident, email: e.target.value})} />
                    </div>
                    {/* YENİ EKLENEN ALAN: Yönetici, kullanıcıyı MOVED_OUT (Taşındı) veya BANNED yapabilsin diye */}
                    <div className="form-group">
                        <label>Status</label>
                        <select value={editingResident.status} onChange={(e) => setEditingResident({...editingResident, status: e.target.value})}>
                            <option value="ACTIVE">Active</option>
                            <option value="PENDING">Pending</option>
                            <option value="MOVED_OUT">Moved Out (Past Resident)</option>
                            <option value="BANNED">Banned</option>
                        </select>
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="btn-reject" style={{padding: '10px 20px', backgroundColor: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontWeight: '500'}} onClick={() => setShowEditModal(false)}>Cancel</button>
                        <button type="submit" className="btn-primary" style={{padding: '10px 20px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontWeight: '500'}}>Update Info</button>
                    </div>
                </form>
            </div>
        </div>
      )}

      {/* BULK MESSAGE MODAL */}
      {showBulkModal && (
        <div className="modal-overlay">
            <div className="modal-content small" style={{maxWidth: '500px'}}>
                <div className="modal-header">
                    <h3>Send Bulk Message</h3>
                    <button onClick={() => setShowBulkModal(false)}><i className="fa-solid fa-xmark"></i></button>
                </div>
                <form className="modal-form" onSubmit={handleBulkMessageSubmit}>
                    <div className="form-group" style={{marginBottom: '15px'}}>
                        <label>Recipients</label>
                        <div style={{padding: '10px', backgroundColor: '#f1f5f9', borderRadius: '6px', color: '#1e293b', fontWeight: '500'}}>
                            <i className="fa-solid fa-users" style={{color: '#1a73e8', marginRight: '8px'}}></i> Sending to {selectedIds.length} resident(s)
                        </div>
                    </div>
                    <div className="form-group">
                        <label>Message Content</label>
                        <textarea required placeholder="Type your message here..." value={bulkMessage} onChange={(e) => setBulkMessage(e.target.value)} style={{width: '100%', height: '120px', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px', resize: 'none', fontFamily: 'inherit'}}></textarea>
                    </div>
                    <div className="modal-actions" style={{marginTop: '20px'}}>
                        <button type="button" className="btn-reject" style={{padding: '10px 20px', backgroundColor: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontWeight: '500'}} onClick={() => setShowBulkModal(false)}>Cancel</button>
                        <button type="submit" className="btn-primary" style={{padding: '10px 20px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontWeight: '500'}}><i className="fa-regular fa-paper-plane"></i> Send Message</button>
                    </div>
                </form>
            </div>
        </div>
      )}

      {/* APPROVALS MODAL */}
      {showRequestsModal && (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h3>Pending Role Approvals</h3>
                    <button onClick={() => setShowRequestsModal(false)}><i className="fa-solid fa-xmark"></i></button>
                </div>
                <div className="approval-modal-list">
                    {approvals.length > 0 ? approvals.map(app => (
                        <div key={app.id} className="approval-item-modal" style={{display: 'flex', justifyContent: 'space-between', padding: '15px 0', borderBottom: '1px solid #e2e8f0'}}>
                            <div className="app-info-modal">
                                <strong style={{display: 'block', color: '#1e293b'}}>{app.name}</strong>
                                <span style={{fontSize: '0.85rem', color: '#64748b'}}>{app.role} • Unit {app.unit}</span>
                            </div>
                            <div className="app-actions-modal">
                                <button style={{backgroundColor: '#1a73e8', color: 'white', border: 'none', borderRadius: '50%', width: '30px', height: '30px', cursor: 'pointer'}} onClick={() => handleApprove(app.id)}><i className="fa-solid fa-check"></i></button>
                            </div>
                        </div>
                    )) : (
                        <p style={{textAlign:'center', padding:'20px', color:'#999'}}>No pending requests.</p>
                    )}
                </div>
            </div>
        </div>
      )}

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-brand">
            <div className="brand-logo"><i className="fa-solid fa-building"></i></div>
            <div className="brand-text">
                <h3>Smart Condo</h3>
                <span>Admin Portal</span>
            </div>
        </div>
        <nav className="sidebar-menu">
            <a href="#" onClick={() => onNavigate('dashboard')} className="menu-item"><i className="fa-solid fa-table-columns"></i> Dashboard</a>
            <a href="#" onClick={() => onNavigate('residents')} className="menu-item active"><i className="fa-solid fa-users"></i> Residents</a>
            <a href="#" onClick={() => onNavigate('finances')} className="menu-item"><i className="fa-solid fa-wallet"></i> Finances</a>
            <a href="#" onClick={() => onNavigate('voting')} className="menu-item"><i className="fa-solid fa-check-to-slot"></i> Voting</a>
            <a href="#" onClick={() => onNavigate('maintenance')} className="menu-item"><i className="fa-solid fa-screwdriver-wrench"></i> Maintenance</a>
            <a href="#" onClick={() => onNavigate('meetings')} className="menu-item"><i className="fa-solid fa-calendar-days"></i> Meetings</a>
            <a href="#" onClick={() => onNavigate('settings')} className="menu-item"><i className="fa-solid fa-gear"></i> Settings</a>
        </nav>
        
        <div className="sidebar-footer" style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
            <button className="add-resident-btn-sidebar" onClick={() => setShowAddModal(true)} style={{width: '100%'}}>
                <i className="fa-solid fa-user-plus"></i> Add Resident
            </button>
            <button onClick={onLogout} className="logout-link" style={{width: '100%', justifyContent: 'center'}}>
                <i className="fa-solid fa-arrow-right-from-bracket"></i> Logout
            </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content resident-page">
        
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

                <div className="user-profile" ref={profileMenuRef} onClick={() => setShowProfileMenu(!showProfileMenu)} style={{cursor: 'pointer', position: 'relative'}}>
                    <div className="user-info">
                        <h4>{currentUser.name}</h4>
                        <span style={{textTransform: 'capitalize'}}>{currentUser.role}</span>
                    </div>
                    <div className="avatar-placeholder" style={{width: '40px', height: '40px', backgroundColor: '#f1f5f9', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '1.2rem'}}>
                        <i className="fa-solid fa-user"></i>
                    </div>
                    {showProfileMenu && (
                        <div style={{ position: 'absolute', top: '110%', right: '0', backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', zIndex: 100, minWidth: '180px', overflow: 'hidden' }}>
                            <div style={{padding: '12px 15px', display: 'flex', alignItems: 'center', gap: '10px', color: '#475569', fontSize: '0.9rem', transition: 'background-color 0.2s'}} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8fafc'} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'} onClick={() => { setShowProfileMenu(false); }}>
                                <i className="fa-solid fa-key" style={{color: '#94a3b8'}}></i> Change Password
                            </div>
                            <div style={{padding: '12px 15px', display: 'flex', alignItems: 'center', gap: '10px', color: '#ef4444', fontSize: '0.9rem', transition: 'background-color 0.2s'}} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#fef2f2'} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'} onClick={onLogout}>
                                <i className="fa-solid fa-arrow-right-from-bracket"></i> Logout
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </header>

        <div className="residents-layout-split" style={{marginTop: '20px'}}>
            
            {/* LEFT PANEL */}
            <div className="residents-left-panel">
                <div className="res-page-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px'}}>
                    <div>
                        <h2 style={{margin: '0 0 15px 0', color: '#1e293b'}}>Resident Management</h2>
                        <div className="res-tabs">
                            <button className={`res-tab ${activeTab === 'Active' ? 'active' : ''}`} onClick={() => { setActiveTab('Active'); setFilterStatus('All'); }}>Active</button>
                            <button className={`res-tab ${activeTab === 'Waitlist' ? 'active' : ''}`} onClick={() => { setActiveTab('Waitlist'); setFilterStatus('All'); }}>Waitlist</button>
                            {/* YENİ EKLENEN BUTON: Past Residents */}
                            <button className={`res-tab ${activeTab === 'Passive' ? 'active' : ''}`} onClick={() => { setActiveTab('Passive'); setFilterStatus('All'); }}>Past Residents</button>
                        </div>
                    </div>
                    <div className="header-actions" style={{display: 'flex', gap: '10px'}}>
                        <button className="btn-blue" style={{padding: '8px 15px', backgroundColor: '#1a73e8', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500'}} onClick={handleBulkMessageClick}>
                            <i className="fa-solid fa-envelope"></i> Bulk Message
                        </button>
                        <button className="btn-white" style={{padding: '8px 15px', backgroundColor: '#fff', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', fontWeight: '500'}} onClick={handleExport}>
                            <i className="fa-solid fa-download"></i> Export
                        </button>
                    </div>
                </div>

                <div className="res-filters" style={{display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '20px', backgroundColor: '#fff', padding: '15px', borderRadius: '12px', border: '1px solid #e2e8f0'}}>
                    <div className="res-search" style={{position: 'relative'}}>
                        <i className="fa-solid fa-magnifying-glass" style={{position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8'}}></i>
                        <input type="text" placeholder="Search by name, unit number, or email..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={{width: '100%', padding: '12px 12px 12px 40px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.95rem'}} />
                    </div>
                    <div className="res-dropdowns" style={{display: 'flex', gap: '10px', alignItems: 'center'}}>
                        <select onChange={(e) => setFilterBlock(e.target.value)} value={filterBlock} style={{padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', color: '#475569'}}><option value="All">All Blocks</option><option value="A">Block A</option><option value="B">Block B</option><option value="C">Block C</option></select>
                        <select onChange={(e) => setFilterRole(e.target.value)} value={filterRole} style={{padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', color: '#475569'}}><option value="All">All Roles</option><option value="Tenant">Tenant</option><option value="Landlord">Landlord</option><option value="Applicant">Applicant</option></select>
                        {/* Status filtresi Pasif sekmesinde anlamsız olacağı için gizleyebilir veya açık bırakabiliriz */}
                        <select onChange={(e) => setFilterStatus(e.target.value)} value={filterStatus} style={{padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', color: '#475569'}}><option value="All">All Statuses</option><option value="Paid">Paid</option><option value="Debt">In Debt / Arrears</option><option value="Pending">Pending</option></select>
                    </div>
                </div>

                <div className="res-table-container" style={{backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden'}}>
                    {loading ? (
                        <div style={{textAlign: 'center', padding: '40px', color: '#64748b'}}><i className="fa-solid fa-circle-notch fa-spin fa-2x" style={{marginBottom: '10px'}}></i><p>Loading residents data...</p></div>
                    ) : (
                        <table className="res-table" style={{width: '100%', borderCollapse: 'collapse', textAlign: 'left'}}>
                            <thead style={{backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0'}}>
                                <tr>
                                    <th style={{padding: '15px', color: '#64748b', fontWeight: '600', fontSize: '0.8rem', width: '40px'}}><input type="checkbox" onChange={handleSelectAll} checked={selectedIds.length === filteredResidents.length && filteredResidents.length > 0} /></th>
                                    <th style={{padding: '15px', color: '#64748b', fontWeight: '600', fontSize: '0.8rem'}}>UNIT</th>
                                    <th style={{padding: '15px', color: '#64748b', fontWeight: '600', fontSize: '0.8rem'}}>RESIDENT</th>
                                    <th style={{padding: '15px', color: '#64748b', fontWeight: '600', fontSize: '0.8rem'}}>ROLE</th>
                                    <th style={{padding: '15px', color: '#64748b', fontWeight: '600', fontSize: '0.8rem'}}>STATUS</th>
                                    <th style={{padding: '15px', color: '#64748b', fontWeight: '600', fontSize: '0.8rem', textAlign: 'center'}}>ACTIONS</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredResidents.length > 0 ? filteredResidents.map(resident => (
                                    <tr key={resident.id} style={{borderBottom: '1px solid #f1f5f9'}} className={`${selectedIds.includes(resident.id) ? 'selected' : ''} ${activeTab === 'Passive' ? 'passive-row' : ''}`}>
                                        <td style={{padding: '15px'}}><input type="checkbox" checked={selectedIds.includes(resident.id)} onChange={() => handleSelectOne(resident.id)} /></td>
                                        {/* Pasif ise gri renkte (opacity) göster */}
                                        <td style={{padding: '15px', color: activeTab === 'Passive' ? '#94a3b8' : '#475569', fontWeight: '500'}}>{resident.unit}</td>
                                        <td style={{padding: '15px', opacity: activeTab === 'Passive' ? 0.6 : 1}}>
                                            <div className="res-profile" style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                                                <div className="avatar-placeholder" style={{width: '35px', height: '35px', backgroundColor: '#f1f5f9', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b'}}><i className="fa-solid fa-user"></i></div>
                                                <div><strong style={{display: 'block', color: '#1e293b', fontSize: '0.95rem'}}>{resident.name}</strong></div>
                                            </div>
                                        </td>
                                        <td style={{padding: '15px', opacity: activeTab === 'Passive' ? 0.6 : 1}}><span style={{color: '#64748b', fontSize: '0.9rem', textTransform: 'capitalize'}}>{(resident.role || '').toLowerCase()}</span></td>
                                        <td style={{padding: '15px'}}>
                                            <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                                                {/* Pasif (MOVED_OUT/BANNED) durumu için özel stil eklendi */}
                                                <span className={`pay-dot ${activeTab === 'Passive' ? 'banned' : resident.status ? resident.status.toLowerCase() : 'pending'}`}></span>
                                                <span style={{color: '#475569', fontSize: '0.9rem'}}>{resident.status}</span>
                                            </div>
                                        </td>
                                        <td style={{padding: '15px', textAlign: 'center'}}>
                                            {/* Pasif sekmesinde ise editleme yapılamasın (opsiyonel ama daha iyi UX) */}
                                            {activeTab !== 'Passive' ? (
                                                <button style={{background: 'none', border: 'none', cursor: 'pointer', padding: '5px 10px'}} onClick={() => openEditModal(resident)} title="Edit Resident"><i className="fa-solid fa-pen" style={{color: '#94a3b8', fontSize: '1rem'}}></i></button>
                                            ) : (
                                                <i className="fa-solid fa-lock" style={{color: '#cbd5e1', fontSize: '1rem'}} title="Archived Record"></i>
                                            )}
                                        </td>
                                    </tr>
                                )) : (<tr><td colSpan="6" style={{textAlign:'center', padding:'40px', color:'#64748b'}}>No residents found matching filters.</td></tr>)}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* RIGHT PANEL */}
            <div className="residents-right-panel" style={{display: 'flex', flexDirection: 'column', gap: '20px'}}>
                <div className="right-card" style={{backgroundColor: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0'}}>
                    <h4 style={{margin: '0 0 15px 0', color: '#1e293b'}}>Aggregate Stats</h4>
                    <div className="stat-row-large">
                        <div className="stat-label" style={{display: 'flex', justifyContent: 'space-between', marginBottom: '5px'}}>
                            <small style={{color: '#64748b', fontWeight: '600'}}>ACTIVE RESIDENTS</small>
                            <span style={{color: '#16a34a', fontSize: '0.85rem', fontWeight: '600'}}>Live</span>
                        </div>
                        <div className="big-number" style={{fontSize: '2rem', fontWeight: '700', color: '#1e293b', display: 'flex', alignItems: 'baseline', gap: '10px'}}>
                            {activeResidentsCount} <small style={{fontSize: '0.9rem', color: '#94a3b8', fontWeight: '400'}}> / {totalResidentsCount} Total</small>
                        </div>
                        <div className="progress-bar-bg" style={{width: '100%', height: '6px', backgroundColor: '#f1f5f9', borderRadius: '3px', marginTop: '10px', overflow: 'hidden'}}>
                            <div className="progress-bar-fill" style={{width: `${activeRate}%`, height: '100%', backgroundColor: '#1a73e8', borderRadius: '3px', transition: 'width 0.5s ease-in-out'}}></div>
                        </div>
                    </div>
                    <hr style={{border: 'none', borderTop: '1px solid #e2e8f0', margin: '20px 0'}} />
                    <div className="stat-row-large">
                        <div className="stat-label" style={{display: 'flex', justifyContent: 'space-between', marginBottom: '5px'}}>
                            <small style={{color: '#64748b', fontWeight: '600'}}>TOTAL DEBT AMOUNT</small>
                            {totalDebtAmount > 0 && <i className="fa-solid fa-triangle-exclamation" style={{color: '#ef4444'}}></i>}
                        </div>
                        <div className={`big-number ${totalDebtAmount > 0 ? 'red' : ''}`} style={{fontSize: '2rem', fontWeight: '700', color: totalDebtAmount > 0 ? '#ef4444' : '#16a34a', display: 'flex', alignItems: 'baseline', gap: '10px', marginBottom: '15px'}}>
                            ${totalDebtAmount.toLocaleString()} 
                            <small style={{fontSize: '0.9rem', color: '#94a3b8', fontWeight: '400'}}>{residentsInDebt} Resident{residentsInDebt !== 1 ? 's' : ''}</small>
                        </div>
                        <button style={{width: '100%', padding: '10px', backgroundColor: 'transparent', border: '1px solid #cbd5e1', borderRadius: '6px', color: '#475569', fontWeight: '600', cursor: 'pointer', transition: 'background-color 0.2s'}} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8fafc'} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'} onClick={handleReviewDelinquencies}>
                            REVIEW DELINQUENCIES
                        </button>
                    </div>
                </div>

                <div className="right-card" style={{backgroundColor: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0'}}>
                    <div className="card-head" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px'}}>
                        <h4 style={{margin: 0, color: '#1e293b'}}>Role Approvals</h4>
                        <span style={{backgroundColor: '#fef3c7', color: '#d97706', padding: '4px 8px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600'}}>{approvals.length} Pending</span>
                    </div>
                    <div className="approval-list" style={{display: 'flex', flexDirection: 'column', gap: '15px'}}>
                        {approvals.slice(0, 2).map(app => (
                            <div key={app.id} className="approval-item" style={{display: 'flex', alignItems: 'center', gap: '12px', backgroundColor: '#f8fafc', padding: '10px', borderRadius: '8px'}}>
                                <div className="app-icon" style={{width: '32px', height: '32px', backgroundColor: '#e2e8f0', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b'}}><i className="fa-solid fa-user"></i></div>
                                <div className="app-info" style={{flex: 1}}>
                                    <strong style={{display: 'block', fontSize: '0.9rem', color: '#1e293b'}}>{app.name}</strong>
                                    <small style={{color: '#64748b'}}>{app.unit} • {app.role}</small>
                                </div>
                                <button style={{backgroundColor: '#1a73e8', color: 'white', border: 'none', borderRadius: '50%', width: '28px', height: '28px', cursor: 'pointer'}} onClick={() => handleApprove(app.id)}><i className="fa-solid fa-check"></i></button>
                            </div>
                        ))}
                        {approvals.length === 0 && <p style={{textAlign: 'center', color: '#94a3b8', fontSize: '0.9rem', margin: 0}}>No pending requests.</p>}
                    </div>
                    {approvals.length > 2 && <div style={{textAlign: 'center', marginTop: '15px', color: '#1a73e8', fontSize: '0.85rem', cursor: 'pointer', fontWeight: '600'}} onClick={() => setShowRequestsModal(true)}>View All Requests</div>}
                </div>

                <div className="insight-card" style={{backgroundColor: '#f0f9ff', padding: '20px', borderRadius: '12px', border: '1px solid #bae6fd'}}>
                    <div className="insight-header" style={{fontSize: '0.75rem', fontWeight: '700', color: '#0284c7', letterSpacing: '1px', marginBottom: '10px'}}>MANAGEMENT INSIGHT</div>
                    <p style={{fontSize: '0.9rem', color: '#0f172a', lineHeight: '1.5', marginBottom: '15px'}}>
                        {residentsInDebt > 0 ? `${residentsInDebt} residents currently have outstanding debts. It's recommended to review delinquencies and send legal notices.` : 'All clear! There are currently no residents with outstanding debts. Great job.'}
                    </p>
                </div>
            </div>

        </div>
      </main>
    </div>
  );
};

export default Residents;