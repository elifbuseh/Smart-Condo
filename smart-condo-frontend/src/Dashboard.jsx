// src/Dashboard.jsx
import React, { useState, useEffect, useRef } from 'react';
import { Line, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
} from 'chart.js';
import './Dashboard.css';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

const Dashboard = ({ onLogout, onNavigate, isDarkMode, toggleTheme }) => {
  // --- STATE ---
  const [showNotifications, setShowNotifications] = useState(false);
  const notifRef = useRef(null);
  const [loading, setLoading] = useState(true);

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
  });

  const [userData, setUserData] = useState({
    name: "Loading...",
    role: "...",
    rawRole: null 
  });

  const [dashboardData, setDashboardData] = useState({
    stats: {
        balance: 0,
        balanceChange: 0,
        income: 0,
        incomeChange: 0,
        pendingDues: 0,
        pendingCount: 0
    },
    charts: {
        incomeExpense: {
            labels: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN'],
            incomeData: [0, 0, 0, 0, 0, 0],
            expenseData: [0, 0, 0, 0, 0, 0]
        },
        dues: {
            collectedPercentage: 0,
            paidUnits: 0,
            totalUnits: 0,
            amountReceived: 0,
            amountPending: 0
        }
    },
    maintenance: [],
    meetings: [],
    notifications: [] 
  });

  // --- API BAĞLANTISI ---
  useEffect(() => {
    const fetchDashboardData = async () => {
      const token = localStorage.getItem('token');
      
      if (!token) {
        onLogout();
        return;
      }

      try {
        setLoading(true);

        const userRes = await fetch('http://localhost:5000/api/auth/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (userRes.ok) {
          const user = await userRes.json();
          setUserData({
            name: user.fullName,
            role: user.role === 'ADMIN' || user.role === 'MANAGER' ? 'Site Manager' : user.role, 
            rawRole: user.role 
          });
        }

        const notifRes = await fetch('http://localhost:5000/api/auth/notifications', {
             headers: { 'Authorization': `Bearer ${token}` }
        });
        let liveNotifications = [];
        if (notifRes.ok) {
             const rawNotifs = await notifRes.json();
             liveNotifications = Array.isArray(rawNotifs) ? rawNotifs.map(n => ({
                 id: n.id,
                 title: n.title,
                 text: n.message,
                 time: new Date(n.createdAt).toLocaleString(),
                 unread: !n.isRead
             })) : [];
        }

        const financeRes = await fetch('http://localhost:5000/api/finances/summary', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        let financeSummary = null;
        if (financeRes.ok) {
             financeSummary = await financeRes.json();
        }

        const maintenanceRes = await fetch('http://localhost:5000/api/maintenance', {
             headers: { 'Authorization': `Bearer ${token}` }
        });
        let maintenanceTickets = [];
        if(maintenanceRes.ok){
             maintenanceTickets = await maintenanceRes.json();
        }

        const meetingsRes = await fetch('http://localhost:5000/api/meetings', {
             headers: { 'Authorization': `Bearer ${token}` }
        });
        let upcomingMeetings = [];
        if(meetingsRes.ok){
            upcomingMeetings = await meetingsRes.json();
        }

        if(financeSummary) {
            const income = Number(financeSummary.income) || 0;
            const pending = Number(financeSummary.pendingDues) || 0;
            const totalAmount = income + pending;
            const collectedPerc = totalAmount > 0 ? Math.round((income / totalAmount) * 100) : 0;

            const liveTotalUnits = financeSummary.liveStats?.totalUnits || 0;
            const livePaidUnits = financeSummary.liveStats?.paidUnits || 0;
            const livePendingCount = financeSummary.liveStats?.pendingCount || 0;

            setDashboardData(prev => ({
                ...prev,
                stats: {
                    ...prev.stats,
                    balance: Number(financeSummary.balance) || 0,
                    balanceChange: 5.2,
                    income: income,
                    incomeChange: 2.1,
                    pendingDues: pending,
                    pendingCount: livePendingCount
                },
                charts: {
                    ...prev.charts,
                    dues: {
                        collectedPercentage: collectedPerc,
                        paidUnits: livePaidUnits,
                        totalUnits: liveTotalUnits, 
                        amountReceived: income,
                        amountPending: pending
                    },
                    incomeExpense: financeSummary.chartData || prev.charts.incomeExpense
                },
                maintenance: maintenanceTickets.slice(0, 4).map(t => ({
                     id: t.id,
                     title: t.title,
                     reporter: t.resident,
                     time: new Date(t.date).toLocaleDateString(),
                     priority: t.priority.toLowerCase(),
                     status: t.status,
                     icon: t.category === 'Plumbing' ? 'fa-droplet' : (t.category === 'Security' ? 'fa-shield-halved' : 'fa-screwdriver-wrench')
                })),
                meetings: upcomingMeetings
                    .filter(m => new Date(m.date) >= new Date())
                    .sort((a,b) => new Date(a.date) - new Date(b.date))
                    .slice(0, 2)
                    .map(m => {
                        const dateObj = new Date(m.date);
                        const monthStr = dateObj.toLocaleString('en-US', { month: 'short' }).toUpperCase();
                        return {
                            id: m.id,
                            title: m.title,
                            date: `${monthStr} ${String(dateObj.getDate()).padStart(2, '0')}`,
                            time: m.time,
                            location: m.type === 'private' ? 'Board Room' : 'Zoom'
                        }
                    }),
                notifications: liveNotifications
            }));
        }

      } catch (error) {
        console.error("Dashboard Data Fetch Error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [onLogout]);

  const activeMaintenanceCount = dashboardData.maintenance.filter(m => m.status !== 'Resolved').length;
  const unreadNotifsCount = dashboardData.notifications.filter(n => n.unread).length;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [notifRef, profileMenuRef]);

  const markAllRead = async () => {
      try {
          const token = localStorage.getItem('token');
          await fetch('http://localhost:5000/api/auth/notifications/read', {
              method: 'PUT',
              headers: { 'Authorization': `Bearer ${token}` }
          });
          
          const updatedNotifs = dashboardData.notifications.map(n => ({...n, unread: false}));
          setDashboardData({...dashboardData, notifications: updatedNotifs});
      } catch (error) {
          console.error(error);
      }
  };

  const handlePasswordSubmit = async (e) => {
      e.preventDefault();
      
      if (passwordForm.newPassword !== passwordForm.confirmPassword) {
          return alert("New passwords do not match!");
      }

      try {
          const token = localStorage.getItem('token');
          const response = await fetch('http://localhost:5000/api/auth/change-password', {
              method: 'PUT',
              headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({
                  currentPassword: passwordForm.currentPassword,
                  newPassword: passwordForm.newPassword
              })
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

  // SAATE GÖRE KARŞILAMA MESAJI YARDIMCISI
  const getGreeting = () => {
      const hour = new Date().getHours();
      if (hour < 12) return 'morning';
      if (hour < 18) return 'afternoon';
      return 'evening';
  };

  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      legend: { 
        position: 'bottom', 
        labels: { 
          usePointStyle: true, 
          padding: 25, 
          font: { family: 'Inter', size: 13, weight: '500' },
          color: isDarkMode ? '#cbd5e1' : '#475569' 
        } 
      },
      tooltip: { 
        backgroundColor: isDarkMode ? '#1e293b' : '#fff', 
        titleColor: isDarkMode ? '#f8fafc' : '#1e293b', 
        bodyColor: isDarkMode ? '#cbd5e1' : '#64748b', 
        borderColor: isDarkMode ? '#334155' : '#e2e8f0', 
        borderWidth: 1, 
        padding: 12,
        titleFont: { size: 14, family: 'Inter' },
        bodyFont: { size: 13, family: 'Inter' },
        displayColors: true, 
        callbacks: { 
          label: (context) => ` ${context.dataset.label}: $${context.parsed.y.toLocaleString()}` 
        } 
      }
    },
    scales: {
        y: { 
          beginAtZero: true, 
          grid: { 
            color: isDarkMode ? '#1e293b' : '#f1f5f9', 
            drawBorder: false 
          }, 
          ticks: { 
            color: isDarkMode ? '#64748b' : '#94a3b8',
            font: { family: 'Inter', size: 11 },
            callback: (value) => '$' + value.toLocaleString() 
          } 
        },
        x: { 
          grid: { display: false, drawBorder: false }, 
          ticks: { 
            color: isDarkMode ? '#94a3b8' : '#64748b', 
            font: { family: 'Inter', size: 12, weight: '500' } 
          } 
        }
    },
    elements: { 
      line: { tension: 0.4 }, 
      point: { radius: 3, hoverRadius: 7, borderWidth: 2, backgroundColor: '#fff' } 
    },
    layout: { padding: { left: 0, right: 0, top: 10, bottom: 0 } }
  };

  const lineChartData = {
    labels: dashboardData.charts.incomeExpense.labels,
    datasets: [
      { 
        label: `Income`, 
        data: dashboardData.charts.incomeExpense.income, 
        borderColor: '#1a73e8', 
        backgroundColor: isDarkMode ? 'rgba(26, 115, 232, 0.2)' : 'rgba(26, 115, 232, 0.1)', 
        borderWidth: 3, 
        fill: true,
        pointBorderColor: '#1a73e8'
      },
      { 
        label: `Expenses`, 
        data: dashboardData.charts.incomeExpense.expense, 
        borderColor: '#ef4444', 
        backgroundColor: 'transparent',
        borderWidth: 3, 
        borderDash: [], 
        fill: false,
        pointBorderColor: '#ef4444'
      },
    ],
  };

  const donutChartData = {
    labels: ['Collected', 'Pending'],
    datasets: [{ data: [dashboardData.charts.dues.collectedPercentage, 100 - dashboardData.charts.dues.collectedPercentage], backgroundColor: ['#1a73e8', '#f1f5f9'], borderWidth: 0, cutout: '80%' }],
  };
  const donutChartOptions = { plugins: { tooltip: { enabled: false }, legend: { display: false } } };

  const isAdminOrManager = userData.rawRole === 'ADMIN' || userData.rawRole === 'MANAGER';

  return (
    <div className="dashboard-layout">
        
      {/* --- ŞİFRE DEĞİŞTİRME MODALI --- */}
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
                          <input 
                              type="password" 
                              required 
                              style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px'}}
                              value={passwordForm.currentPassword}
                              onChange={(e) => setPasswordForm({...passwordForm, currentPassword: e.target.value})}
                          />
                      </div>
                      <div className="form-group" style={{marginBottom: '15px'}}>
                          <label style={{display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#475569', fontWeight: '500'}}>New Password</label>
                          <input 
                              type="password" 
                              required 
                              style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px'}}
                              value={passwordForm.newPassword}
                              onChange={(e) => setPasswordForm({...passwordForm, newPassword: e.target.value})}
                          />
                      </div>
                      <div className="form-group" style={{marginBottom: '20px'}}>
                          <label style={{display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#475569', fontWeight: '500'}}>Confirm New Password</label>
                          <input 
                              type="password" 
                              required 
                              style={{width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px'}}
                              value={passwordForm.confirmPassword}
                              onChange={(e) => setPasswordForm({...passwordForm, confirmPassword: e.target.value})}
                          />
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
                <span>{userData.role === 'Site Manager' ? 'Admin Portal' : 'Resident Portal'}</span>
            </div>
        </div>

        <nav className="sidebar-menu">
            <a href="#" onClick={() => onNavigate('dashboard')} className="menu-item active">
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
            <a href="#" onClick={() => onNavigate('maintenance')} className="menu-item">
                <i className="fa-solid fa-screwdriver-wrench"></i> Maintenance
                {activeMaintenanceCount > 0 && <span className="badge">{activeMaintenanceCount}</span>}
            </a>
            <a href="#" onClick={() => onNavigate('meetings')} className="menu-item">
                <i className="fa-solid fa-calendar-days"></i> Meetings
            </a>
            
            {isAdminOrManager && (
                <a href="#" onClick={() => onNavigate('settings')} className="menu-item">
                    <i className="fa-solid fa-gear"></i> Settings
                </a>
            )}
        </nav>

        <div className="sidebar-footer">
            {isAdminOrManager && (
                <button className="add-expense-btn" onClick={() => onNavigate('finances')}>
                    <i className="fa-solid fa-plus"></i> Add Expense
                </button>
            )}
            <button onClick={onLogout} className="logout-link"><i className="fa-solid fa-arrow-right-from-bracket"></i> Logout</button>
        </div>
      </aside>

      {/* --- MAIN CONTENT --- */}
      <main className="main-content">
        <header className="top-header" style={{borderBottom: 'none'}}> {/* Border'ı kaldırdık ki banner ile bütünleşsin */}
            <h2>Dashboard Overview</h2>
            <div className="header-actions">
                
                {/* 🔥 HIZLI TEMA DEĞİŞTİRME BUTONU 🔥 */}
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
                                <span onClick={markAllRead}>Mark all read</span>
                            </div>
                            <div className="notif-list">
                                {dashboardData.notifications.length > 0 ? dashboardData.notifications.map(notif => (
                                    <div key={notif.id} className={`notif-item ${notif.unread ? 'unread' : ''}`}>
                                        <p><strong>{notif.title}</strong><br/>{notif.text}</p>
                                        <small>{notif.time}</small>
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
                        <h4>{userData.name}</h4>
                        <span style={{textTransform: 'capitalize'}}>{userData.role}</span>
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
                <p style={{marginTop:'10px'}}>Loading dashboard data...</p>
             </div>
        ) : (
            <div className="dashboard-content-wrapper">
                
                {/* YENİ: KARŞILAMA BANNER'I VE HIZLI İŞLEMLER */}
                <div className="welcome-banner">
                    <div className="welcome-text">
                        <h2>Good {getGreeting()}, {userData.name.split(' ')[0]}! 👋</h2>
                        <p>Here’s what’s happening in Smart Condo today.</p>
                    </div>
                    {isAdminOrManager && (
                        <div className="quick-actions">
                            <button className="btn-quick" onClick={() => onNavigate('finances')}>
                                <i className="fa-solid fa-file-invoice-dollar"></i> Record Payment
                            </button>
                            <button className="btn-quick" onClick={() => onNavigate('voting')}>
                                <i className="fa-solid fa-square-poll-vertical"></i> Create Poll
                            </button>
                            <button className="btn-quick" onClick={() => onNavigate('residents')}>
                                <i className="fa-solid fa-bullhorn"></i> Announce
                            </button>
                        </div>
                    )}
                </div>

                {/* YÖNETİCİ EKRANI (ADMIN / MANAGER) */}
                {isAdminOrManager ? (
                    <>
                        <div className="stats-grid">
                            <div className="stat-card clickable hover-glow" onClick={() => onNavigate('finances')}>
                                <div className="stat-header">
                                    <span>Total Balance</span>
                                    <i className="fa-solid fa-building-columns icon-bg blue"></i>
                                </div>
                                <h3>${dashboardData.stats.balance.toLocaleString()}</h3>
                                <span className="trend positive"><i className="fa-solid fa-arrow-trend-up"></i> +{dashboardData.stats.balanceChange}% <small>vs last month</small></span>
                            </div>

                            <div className="stat-card clickable hover-glow" onClick={() => onNavigate('finances')}>
                                <div className="stat-header">
                                    <span>This Month's Income</span>
                                    <i className="fa-solid fa-money-bill-wave icon-bg green"></i>
                                </div>
                                <h3>${dashboardData.stats.income.toLocaleString()}</h3>
                                <span className="trend negative"><i className="fa-solid fa-arrow-trend-down"></i> {dashboardData.stats.incomeChange}% <small>expected collections</small></span>
                            </div>

                            <div className="stat-card clickable hover-glow" onClick={() => onNavigate('finances')}>
                                <div className="stat-header">
                                    <span>Pending Dues (All)</span>
                                    <i className="fa-solid fa-clipboard-list icon-bg yellow"></i>
                                </div>
                                <h3>${dashboardData.stats.pendingDues.toLocaleString()}</h3>
                                <span className="trend neutral">{dashboardData.stats.pendingCount} Units Outstanding</span>
                            </div>
                        </div>
                    </>
                ) : (
                    /* KİRACI EKRANI (TENANT / LANDLORD) */
                    <>
                        <div className="stats-grid">
                            <div className="stat-card clickable hover-glow" onClick={() => onNavigate('finances')} style={{border: dashboardData.stats.pendingDues > 0 ? '1px solid #ef4444' : '1px solid #16a34a'}}>
                                <div className="stat-header">
                                    <span>My Pending Dues</span>
                                    <i className={`fa-solid fa-wallet icon-bg ${dashboardData.stats.pendingDues > 0 ? 'red' : 'green'}`}></i>
                                </div>
                                <h3>${dashboardData.stats.pendingDues.toLocaleString()}</h3>
                                <span className={`trend ${dashboardData.stats.pendingDues > 0 ? 'warning' : 'positive'}`}>
                                    {dashboardData.stats.pendingDues > 0 ? 'Please pay before the 15th' : 'You are all caught up! 🎉'}
                                </span>
                            </div>

                            <div className="stat-card clickable hover-glow" onClick={() => onNavigate('meetings')}>
                                <div className="stat-header">
                                    <span>Next Meeting</span>
                                    <i className="fa-solid fa-calendar icon-bg blue"></i>
                                </div>
                                <h3>
                                    {dashboardData.meetings.length > 0 
                                        ? `${dashboardData.meetings[0].date.split(' ')[0]} ${dashboardData.meetings[0].date.split(' ')[1]}` 
                                        : 'No Meetings'}
                                </h3>
                                <span className="trend neutral">
                                    {dashboardData.meetings.length > 0 ? dashboardData.meetings[0].title : 'Nothing scheduled right now'}
                                </span>
                            </div>

                            <div className="stat-card clickable hover-glow" onClick={() => onNavigate('maintenance')}>
                                <div className="stat-header">
                                    <span>My Active Requests</span>
                                    <i className="fa-solid fa-screwdriver-wrench icon-bg yellow"></i>
                                </div>
                                <h3>{activeMaintenanceCount}</h3>
                                <span className="trend neutral">Open maintenance tickets</span>
                            </div>
                        </div>
                    </>
                )}

                {/* --- GRAFİKLER --- */}
                <div className="charts-grid">
                    <div className="chart-card large hover-glow">
                        <div className="card-header">
                            <div>
                                <h3>Building Financial Trends</h3>
                                <small>6-month operational summary</small>
                            </div>
                            <select className="period-select">
                                <option>Last 6 Months</option>
                            </select>
                        </div>
                        <div className="chart-wrapper">
                            {dashboardData.charts.incomeExpense.income && dashboardData.charts.incomeExpense.income.length > 0 ? (
                                <Line options={lineChartOptions} data={lineChartData} />
                            ) : (
                                <div style={{textAlign: 'center', paddingTop: '50px', color: '#94a3b8'}}>No chart data available.</div>
                            )}
                        </div>
                    </div>

                    <div className="chart-card small dues-card hover-glow">
                        <div className="card-header no-margin">
                            <div>
                                <h3>Dues Status</h3>
                                <small>Current month collection</small>
                            </div>
                        </div>
                        <div className="donut-wrapper">
                            <Doughnut data={donutChartData} options={donutChartOptions} />
                            <div className="donut-center">
                                <strong>{dashboardData.charts.dues.collectedPercentage}%</strong>
                                <small>COLLECTED</small>
                            </div>
                        </div>
                        
                        <div className="dues-progress-section">
                            <div className="progress-header">
                                <span>Paid Units</span>
                                <strong>{dashboardData.charts.dues.paidUnits} / {dashboardData.charts.dues.totalUnits}</strong>
                            </div>
                            <div className="dual-progress-bar">
                                <div className="received-bar" style={{width: `${dashboardData.charts.dues.collectedPercentage}%`}}></div>
                                <div className="pending-bar" style={{width: `${100 - dashboardData.charts.dues.collectedPercentage}%`}}></div>
                            </div>
                            <div className="dues-details-new">
                                <span className="received-text">${dashboardData.charts.dues.amountReceived.toLocaleString()} Received</span>
                                <span className="pending-text">${dashboardData.charts.dues.amountPending.toLocaleString()} Pending</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* YENİ: 3 KOLONLU ALT LİSTELER */}
                <div className="lists-grid three-columns">
                    {/* 1. Maintenance */}
                    <div className="list-card hover-glow">
                        <div className="card-header">
                            <h3>Latest Maintenance</h3>
                            <a href="#" onClick={(e) => {e.preventDefault(); onNavigate('maintenance')}} className="view-all">View All</a>
                        </div>
                        <div className="maintenance-list">
                            {dashboardData.maintenance.length > 0 ? (
                                dashboardData.maintenance.map(item => (
                                    <div key={item.id} className="maintenance-item">
                                        <div className={`icon-box ${item.priority}`}>
                                            <i className={`fa-solid ${item.icon}`}></i>
                                        </div>
                                        <div className="item-details">
                                            <strong>{item.title}</strong>
                                            <small>Reported by {item.reporter} • {item.time}</small>
                                        </div>
                                        <span className={`priority-badge ${item.priority}`}>{item.priority.toUpperCase()}</span>
                                    </div>
                                ))
                            ) : (
                                <p style={{color: '#94a3b8', fontSize: '0.85rem'}}>No recent maintenance requests.</p>
                            )}
                        </div>
                    </div>

                    {/* 2. Upcoming Meetings */}
                    <div className="list-card hover-glow">
                        <div className="card-header">
                            <h3>Upcoming Meetings</h3>
                            <button className="icon-btn-small" onClick={() => onNavigate('meetings')}><i className="fa-regular fa-calendar"></i></button>
                        </div>
                        <div className="meeting-list">
                             {dashboardData.meetings.length > 0 ? (
                                dashboardData.meetings.map(meeting => (
                                    <div key={meeting.id} className="meeting-item">
                                        <div className="date-box">
                                            <span className="month">{meeting.date.split(' ')[0]}</span>
                                            <span className="day">{meeting.date.split(' ')[1]}</span>
                                        </div>
                                        <div className="item-details">
                                            <strong>{meeting.title}</strong>
                                            <small><i className="fa-regular fa-clock"></i> {meeting.time}</small>
                                            <small><i className="fa-solid fa-location-dot"></i> {meeting.location}</small>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p style={{color: '#94a3b8', fontSize: '0.85rem'}}>No upcoming meetings scheduled.</p>
                            )}
                        </div>
                    </div>

                    {/* 3. YENİ EKLENEN: RECENT ACTIVITY (Son Hareketler Zaman Tüneli) */}
                    <div className="list-card hover-glow">
                        <div className="card-header">
                            <h3>Recent Activity</h3>
                            <button className="icon-btn-small" onClick={() => setShowNotifications(true)}><i className="fa-solid fa-clock-rotate-left"></i></button>
                        </div>
                        <div className="activity-timeline">
                             {dashboardData.notifications.length > 0 ? (
                                dashboardData.notifications.slice(0, 4).map(activity => (
                                    <div key={activity.id} className="timeline-item">
                                        <div className="timeline-dot"></div>
                                        <div className="timeline-content">
                                            <strong>{activity.title}</strong>
                                            <p>{activity.text}</p>
                                            <small>{activity.time}</small>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p style={{color: '#94a3b8', fontSize: '0.85rem'}}>No recent activity.</p>
                            )}
                        </div>
                    </div>

                </div>
            </div>
        )}
      </main>
    </div>
  );
};

export default Dashboard;