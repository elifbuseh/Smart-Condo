// src/Voting.jsx
import React, { useState, useEffect, useRef } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import './Dashboard.css';
import './Voting.css';

ChartJS.register(ArcElement, Tooltip, Legend);

const Voting = ({ onNavigate, onLogout, isDarkMode, toggleTheme }) => {
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const notifRef = useRef(null);
  
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
  });
  
  const [currentUser, setCurrentUser] = useState({ id: null, fullName: 'Loading...', role: '', displayRole: '' });
  
  const [activeFilter, setActiveFilter] = useState('All'); 
  const [selectedPoll, setSelectedPoll] = useState(null);
  
  const [showModal, setShowModal] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef(null);

  const [newPollForm, setNewPollForm] = useState({
    title: '', desc: '', endDate: '', quorum: ''
  });

  const isAdminOrManager = currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER';

  useEffect(() => {
    const fetchData = async () => {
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
          const userData = await userRes.json();
          setCurrentUser({
              ...userData,
              displayRole: userData.role === 'ADMIN' || userData.role === 'MANAGER' ? 'Site Manager' : userData.role
          });
        }

        const notifRes = await fetch('http://localhost:5000/api/auth/notifications', { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        if (notifRes.ok) {
            const notifData = await notifRes.json();
            setNotifications(Array.isArray(notifData) ? notifData : []);
        }

        await fetchPolls(token);
      } catch (error) {
        console.error("Error fetching voting data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [onLogout]);

  const fetchPolls = async (token) => {
    try {
        const res = await fetch('http://localhost:5000/api/voting', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            const data = await res.json();
            setPolls(Array.isArray(data) ? data : []);
            
            if (selectedPoll) {
                const updatedSelected = data.find(p => p.id === selectedPoll.id);
                setSelectedPoll(updatedSelected || (data.length > 0 ? data[0] : null));
            } else if (data.length > 0) {
                setSelectedPoll(data[0]);
            }
        }
    } catch (err) {
        console.error("Fetch Polls Error", err);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setShowMenu(false);
      if (notifRef.current && !notifRef.current.contains(event.target)) setShowNotifications(false);
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) setShowProfileMenu(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuRef, notifRef, profileMenuRef]);

  const safePolls = Array.isArray(polls) ? polls : [];
  const safeNotifications = Array.isArray(notifications) ? notifications : [];
  const unreadNotifsCount = safeNotifications.filter(n => !n.isRead).length;

  const filteredPolls = safePolls.filter(poll => {
    if (!isAdminOrManager && poll.status === 'Draft') return false;
    if (activeFilter === 'All') return true;
    return poll.status === activeFilter;
  });

  useEffect(() => {
    if (filteredPolls.length > 0) {
        const isSelectedInList = filteredPolls.find(p => p.id === selectedPoll?.id);
        if (!isSelectedInList) {
            setSelectedPoll(filteredPolls[0]);
        }
    } else {
        setSelectedPoll(null);
    }
  }, [activeFilter, polls]);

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

  const handleCreatePoll = async (e) => {
    e.preventDefault();
    if (!newPollForm.title || !newPollForm.desc) {
        alert("Please fill in the title and description.");
        return;
    }

    try {
        const token = localStorage.getItem('token');
        const response = await fetch('http://localhost:5000/api/voting', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({
                title: newPollForm.title,
                description: newPollForm.desc,
                endDate: newPollForm.endDate || null,
                quorum: parseInt(newPollForm.quorum) || 50
            })
        });

        if (response.ok) {
            await fetchPolls(token);
            setShowModal(false);
            setNewPollForm({ title: '', desc: '', endDate: '', quorum: '' });
            setActiveFilter('Active'); 
            alert("New poll launched successfully!");
        } else {
            alert("Failed to create poll.");
        }
    } catch (error) {
        console.error("Create Poll Error:", error);
    }
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!selectedPoll) return;
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/voting/${selectedPoll.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ status: newStatus })
        });

        if (response.ok) {
            await fetchPolls(token);
            setShowMenu(false);
            if(newStatus === 'Active' && activeFilter === 'Draft') setActiveFilter('Active');
        }
    } catch (error) {
        console.error("Update Status Error:", error);
    }
  };

  const handleDeletePoll = async () => {
    if (!selectedPoll) return;
    if (window.confirm("Are you sure you want to delete this poll?")) {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`http://localhost:5000/api/voting/${selectedPoll.id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                await fetchPolls(token);
                setShowMenu(false);
            }
        } catch (error) {
            console.error("Delete Poll Error:", error);
        }
    }
  };

  const handleVote = async (voteType) => {
      if (!selectedPoll) return;
      try {
          const token = localStorage.getItem('token');
          const response = await fetch(`http://localhost:5000/api/voting/${selectedPoll.id}/vote`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
              body: JSON.stringify({ vote: voteType }) 
          });

          if (response.ok) {
              await fetchPolls(token);
              alert(`Your vote (${voteType.toUpperCase()}) has been recorded!`);
          } else {
              const data = await response.json();
              alert(data.message || "Failed to submit vote.");
          }
      } catch (error) {
          console.error("Vote Error:", error);
      }
  };

  const totalVotes = selectedPoll ? (selectedPoll.yesCount + selectedPoll.noCount) : 0;
  const yesPercent = totalVotes > 0 ? Math.round((selectedPoll.yesCount / totalVotes) * 100) : 0;
  const noPercent = totalVotes > 0 ? Math.round((selectedPoll.noCount / totalVotes) * 100) : 0;
  
  const hasUserVoted = selectedPoll?.votes?.some(v => v.userId === currentUser.id);

  const getChartData = () => {
    if (!selectedPoll) return null;
    return {
        labels: ['Yes', 'No'],
        datasets: [
          {
            data: [selectedPoll.yesCount, selectedPoll.noCount],
            backgroundColor: ['#1a73e8', '#ef4444'],
            borderWidth: 0,
            cutout: '75%',
          },
        ],
    };
  };

  return (
    <div className="dashboard-layout">
      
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

      <aside className="sidebar">
        <div className="sidebar-brand">
            <div className="brand-logo"><i className="fa-solid fa-building"></i></div>
            <div className="brand-text">
                <h3>Smart Condo</h3>
                <span>{currentUser.displayRole === 'Site Manager' ? 'Admin Portal' : 'Resident Portal'}</span>
            </div>
        </div>

        <nav className="sidebar-menu">
            <a href="#" onClick={() => onNavigate('dashboard')} className="menu-item"><i className="fa-solid fa-table-columns"></i> Dashboard</a>
            {isAdminOrManager && (
                <a href="#" onClick={() => onNavigate('residents')} className="menu-item"><i className="fa-solid fa-users"></i> Residents</a>
            )}
            <a href="#" onClick={() => onNavigate('finances')} className="menu-item"><i className="fa-solid fa-wallet"></i> Finances</a>
            <a href="#" onClick={() => onNavigate('voting')} className="menu-item active"><i className="fa-solid fa-check-to-slot"></i> Voting</a>
            <a href="#" onClick={() => onNavigate('maintenance')} className="menu-item"><i className="fa-solid fa-screwdriver-wrench"></i> Maintenance</a>
            <a href="#" onClick={() => onNavigate('meetings')} className="menu-item"><i className="fa-solid fa-calendar-days"></i> Meetings</a>
            {isAdminOrManager && (
                <a href="#" onClick={() => onNavigate('settings')} className="menu-item"><i className="fa-solid fa-gear"></i> Settings</a>
            )}
        </nav>

        <div className="sidebar-footer">
            {isAdminOrManager && (
                <button className="add-expense-btn" onClick={() => setShowModal(true)}><i className="fa-solid fa-plus"></i> New Poll</button>
            )}
            <button onClick={onLogout} className="logout-link"><i className="fa-solid fa-arrow-right-from-bracket"></i> Logout</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="top-header">
            <div className="header-left"></div>
            <div className="header-actions">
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
                <p style={{marginTop:'10px'}}>Loading polls...</p>
             </div>
        ) : (
            <div className="voting-container">
                <div className="voting-header">
                    <div>
                        <h2>Voting & Decision Center</h2>
                        <p>{isAdminOrManager ? 'Manage community governance and track real-time resident participation.' : 'Participate in community governance and view active polls.'}</p>
                    </div>
                    {isAdminOrManager && (
                        <button className="btn-primary" onClick={() => setShowModal(true)}>
                            <i className="fa-solid fa-plus"></i> Create New Poll
                        </button>
                    )}
                </div>

                <div className="filter-pills">
                    <button className={`pill ${activeFilter === 'All' ? 'active' : ''}`} onClick={() => setActiveFilter('All')}>All Polls ({isAdminOrManager ? safePolls.length : safePolls.filter(p => p.status !== 'Draft').length})</button>
                    <button className={`pill ${activeFilter === 'Active' ? 'active' : ''}`} onClick={() => setActiveFilter('Active')}>Active ({safePolls.filter(p=>p.status === 'Active').length})</button>
                    <button className={`pill ${activeFilter === 'Closed' ? 'active' : ''}`} onClick={() => setActiveFilter('Closed')}>Closed ({safePolls.filter(p=>p.status === 'Closed').length})</button>
                    {isAdminOrManager && (
                        <button className={`pill ${activeFilter === 'Draft' ? 'active' : ''}`} onClick={() => setActiveFilter('Draft')}>Drafts ({safePolls.filter(p=>p.status === 'Draft').length})</button>
                    )}
                </div>

                <div className="voting-grid">
                    {/* LEFT: Poll Cards */}
                    <div className="polls-list">
                        {filteredPolls.length > 0 ? (
                            filteredPolls.map(poll => (
                                <div key={poll.id} className={`poll-card ${selectedPoll?.id === poll.id ? 'selected' : ''}`} onClick={() => setSelectedPoll(poll)}>
                                    <div className="poll-card-top">
                                        <span className={`status-badge ${poll.status.toLowerCase()}`}>
                                            {poll.status === 'Active' && <span className="dot"></span>}
                                            {poll.status.toUpperCase()}
                                        </span>
                                        {poll.endDate && <span className="poll-date"><i className="fa-regular fa-calendar"></i> End: {poll.endDate}</span>}
                                    </div>
                                    <h3>{poll.title}</h3>
                                    <p>{poll.description}</p>
                                    
                                    {poll.status !== 'Draft' ? (
                                        <div className="participation-bar">
                                            <div className="bar-labels">
                                                <small>Participation Rate</small>
                                                <strong>{poll.participation}%</strong>
                                            </div>
                                            <div className="progress-bg">
                                                <div className="progress-fill" style={{width: `${poll.participation}%`, backgroundColor: poll.participation < poll.quorum ? '#f59e0b' : '#1a73e8'}}></div>
                                            </div>
                                            <small className="quorum-text">Quorum goal ({poll.quorum}%)</small>
                                        </div>
                                    ) : (
                                        <small style={{color: '#94a3b8', fontStyle:'italic'}}>Draft mode - Not yet visible to residents</small>
                                    )}

                                    {poll.status === 'Closed' && (
                                        <div className="poll-result">
                                            <span>FINAL RESULT: <strong>{poll.yesCount > poll.noCount ? 'APPROVED' : 'REJECTED'}</strong></span>
                                        </div>
                                    )}
                                </div>
                            ))
                        ) : (
                            <div style={{color: '#94a3b8', textAlign: 'center', marginTop: '20px'}}>No polls found in this category.</div>
                        )}

                        {isAdminOrManager && (activeFilter === 'All' || activeFilter === 'Draft') && (
                            <div className="poll-card dashed" onClick={() => setShowModal(true)}>
                                <div className="add-content">
                                    <div className="plus-circle"><i className="fa-solid fa-plus"></i></div>
                                    <span>Launch New Poll</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* RIGHT: Analysis Panel */}
                    {selectedPoll ? (
                        <div className="analysis-panel">
                            <div className="panel-header">
                                <h3>Real-time Analysis</h3>
                                {isAdminOrManager && (
                                    <div className="menu-container" ref={menuRef}>
                                        <button className="more-dots" onClick={() => setShowMenu(!showMenu)}>
                                            <i className="fa-solid fa-ellipsis"></i>
                                        </button>
                                        {showMenu && (
                                            <div className="dropdown-menu">
                                                <button className="dropdown-item" onClick={() => handleUpdateStatus('Active')}><i className="fa-solid fa-circle-play"></i> Set Active</button>
                                                <button className="dropdown-item" onClick={() => handleUpdateStatus('Closed')}><i className="fa-solid fa-circle-stop"></i> Set Closed</button>
                                                <button className="dropdown-item" onClick={() => handleUpdateStatus('Draft')}><i className="fa-solid fa-pen-ruler"></i> Set Draft</button>
                                                <hr />
                                                <button className="dropdown-item delete" onClick={handleDeletePoll}><i className="fa-solid fa-trash"></i> Delete Poll</button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="selected-poll-info">
                                <small>SELECTED POLL</small>
                                <h4>{selectedPoll.title}</h4>
                            </div>

                            {selectedPoll.status !== 'Draft' ? (
                                <>
                                    <div className="chart-container">
                                        <div className="chart-wrapper-vote">
                                            <Doughnut data={getChartData()} options={{ maintainAspectRatio: false, cutout: '75%', plugins: { legend: { display: false } } }} />
                                            <div className="chart-center-text">
                                                <strong>{totalVotes}</strong>
                                                <small>TOTAL VOTES</small>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="vote-stats">
                                        <div className="stat-box yes">
                                            <span className="dot"></span>
                                            <div><strong>YES</strong><span>{selectedPoll.yesCount} ({yesPercent}%)</span></div>
                                        </div>
                                        <div className="stat-box no">
                                            <span className="dot"></span>
                                            <div><strong>NO</strong><span>{selectedPoll.noCount} ({noPercent}%)</span></div>
                                        </div>
                                    </div>

                                    {selectedPoll.status === 'Active' && !hasUserVoted && (
                                        <div style={{display: 'flex', gap: '10px', marginTop: '20px', marginBottom: '20px'}}>
                                            <button style={{flex: 1, padding: '12px', backgroundColor: '#1a73e8', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold'}} onClick={() => handleVote('yes')}>VOTE YES</button>
                                            <button style={{flex: 1, padding: '12px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold'}} onClick={() => handleVote('no')}>VOTE NO</button>
                                        </div>
                                    )}

                                    {selectedPoll.status === 'Active' && hasUserVoted && (
                                        <div style={{textAlign: 'center', padding: '15px', backgroundColor: '#f0fdf4', color: '#16a34a', borderRadius: '8px', marginTop: '15px', marginBottom: '15px', fontWeight: '500'}}>
                                            <i className="fa-solid fa-circle-check"></i> You have already voted on this poll.
                                        </div>
                                    )}

                                    <div className="voter-ledger">
                                        <div className="ledger-head">
                                            <strong>Voter Ledger</strong>
                                            <span className="live-badge">Live feed</span>
                                        </div>
                                        <div className="voter-list">
                                            {selectedPoll.votes && selectedPoll.votes.length > 0 ? (
                                                selectedPoll.votes.map((vote, idx) => (
                                                    <div key={idx} className="voter-item">
                                                        <div className="voter-id" style={{backgroundColor: vote.vote === 'yes' ? '#eff6ff' : '#fef2f2', color: vote.vote === 'yes' ? '#1a73e8' : '#ef4444'}}>
                                                            {vote.vote.toUpperCase()}
                                                        </div>
                                                        <div className="voter-name">
                                                            <strong>{vote.user}</strong>
                                                            <small>{vote.time}</small>
                                                        </div>
                                                        <span className="voted-tag">VOTED</span>
                                                    </div>
                                                ))
                                            ) : (
                                                <p style={{textAlign:'center', color:'#94a3b8', fontSize:'0.8rem', padding:'10px'}}>No votes yet.</p>
                                            )}
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="draft-empty-state" style={{textAlign: 'center', padding: '40px', color: '#64748b'}}>
                                    <i className="fa-regular fa-file-lines" style={{fontSize: '3rem', marginBottom: '20px', color: '#cbd5e1'}}></i>
                                    <p>This poll is currently in <strong>Draft</strong> mode.</p>
                                    <p style={{fontSize: '0.8rem', marginBottom: '20px'}}>Edit and publish to start collecting votes.</p>
                                    <button className="btn-primary" style={{margin: '0 auto', width: 'fit-content'}} onClick={() => handleUpdateStatus('Active')}>Publish Now</button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="analysis-panel empty">
                            <p>Select a poll to view details.</p>
                        </div>
                    )}
                </div>
            </div>
        )}

        {showModal && isAdminOrManager && (
            <div className="modal-overlay">
                <div className="modal-content">
                    <div className="modal-header">
                        <h3>Create New Poll</h3>
                        <button className="close-icon" onClick={() => setShowModal(false)}><i className="fa-solid fa-xmark"></i></button>
                    </div>
                    <form className="modal-form" onSubmit={handleCreatePoll}>
                        <div className="form-group">
                            <label>Poll Title</label>
                            <input type="text" placeholder="e.g., Roof Repair Budget" required value={newPollForm.title} onChange={(e) => setNewPollForm({...newPollForm, title: e.target.value})} />
                        </div>
                        <div className="form-group">
                            <label>Description</label>
                            <textarea rows="3" placeholder="Explain the proposal..." required value={newPollForm.desc} onChange={(e) => setNewPollForm({...newPollForm, desc: e.target.value})}></textarea>
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label>End Date</label>
                                <input type="date" required value={newPollForm.endDate} onChange={(e) => setNewPollForm({...newPollForm, endDate: e.target.value})} />
                            </div>
                            <div className="form-group">
                                <label>Quorum (%)</label>
                                <input type="number" placeholder="50" value={newPollForm.quorum} onChange={(e) => setNewPollForm({...newPollForm, quorum: e.target.value})} />
                            </div>
                        </div>
                        <div className="modal-actions">
                            <button type="button" className="btn-cancel" onClick={() => setShowModal(false)}>Cancel</button>
                            <button type="submit" className="btn-save">Launch Poll</button>
                        </div>
                    </form>
                </div>
            </div>
        )}

      </main>
    </div>
  );
};

export default Voting;