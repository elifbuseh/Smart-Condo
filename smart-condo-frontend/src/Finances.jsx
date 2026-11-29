// src/Finances.jsx
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Doughnut } from 'react-chartjs-2'; 
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import './Dashboard.css';
import './Finances.css';

ChartJS.register(ArcElement, Tooltip, Legend);

const Finances = ({ onNavigate, onLogout, isDarkMode, toggleTheme }) => {
  // --- STATE MANAGEMENT ---
  const [activeTab, setActiveTab] = useState('income');
  const [previewModal, setPreviewModal] = useState(null);
  const fileInputRef = useRef(null);
  const [loading, setLoading] = useState(true);

  // Notification States
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const notifRef = useRef(null);

  // Profile Menu & Password States
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
  });

  // Record Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
      residentName: '', 
      amount: '', 
      block: 'A', 
      no: '', 
      status: 'PAID', 
      dueDate: new Date().toISOString().split('T')[0]
  });

  // Kiracı Dekont Yükleme Modalı
  const [uploadModalData, setUploadModalData] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);

  // Yönetici Onay (Review) Modalı
  const [reviewModalData, setReviewModalData] = useState(null);

  // KULLANICI BİLGİSİ
  const [currentUser, setCurrentUser] = useState({ fullName: 'Loading...', role: '', displayRole: '' });

  const [stats, setStats] = useState({
    balance: 0, balanceChange: 0, income: 0, incomeChange: 0, pending: 0, pendingCount: 0, totalPaidYear: 0
  });

  const [duesList, setDuesList] = useState([]);
  const [expensesList, setExpensesList] = useState([]);

  // --- GİDER DAĞILIMI HESAPLAMA (Daire Grafiği Verisi) ---
  const expenseChartData = useMemo(() => {
    const categories = {};
    expensesList.forEach(exp => {
      const cat = exp.category || 'General';
      categories[cat] = (categories[cat] || 0) + exp.amount;
    });
    
    return {
      labels: Object.keys(categories),
      datasets: [{
        data: Object.values(categories),
        backgroundColor: ['#1a73e8', '#fab005', '#f03e3e', '#12b886', '#7950f2', '#fd7e14'],
        borderWidth: 0,
        cutout: '75%'
      }]
    };
  }, [expensesList]);

  const expenseChartOptions = {
    plugins: { legend: { display: false }, tooltip: { enabled: true } },
    maintainAspectRatio: false,
    responsive: true
  };

  // --- API BAĞLANTISI ---
  const fetchData = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      setLoading(true);
      const userRes = await fetch('http://localhost:5000/api/auth/me', { headers: { 'Authorization': `Bearer ${token}` } });
      if (userRes.ok) {
          const user = await userRes.json();
          setCurrentUser({
              ...user,
              displayRole: user.role === 'ADMIN' || user.role === 'MANAGER' ? 'Site Manager' : user.role
          });
      }

      const notifRes = await fetch('http://localhost:5000/api/auth/notifications', { headers: { 'Authorization': `Bearer ${token}` } });
      if (notifRes.ok) {
          const notifData = await notifRes.json();
          setNotifications(Array.isArray(notifData) ? notifData : []);
      }

      const resSummary = await fetch('http://localhost:5000/api/finances/summary', { headers: { 'Authorization': `Bearer ${token}` } });
      const resTrans = await fetch('http://localhost:5000/api/finances/transactions', { headers: { 'Authorization': `Bearer ${token}` } });
      
      let pendingCountDynamic = 0;

      if (resTrans.ok) {
        const transData = await resTrans.json();
        pendingCountDynamic = transData.filter(t => t.type === 'INCOME' && t.status === 'PENDING').length;
        
        const incomes = transData.filter(t => t.type === 'INCOME').map(t => {
            const dueDateObj = new Date(t.dueDate);
            const today = new Date(new Date().setHours(0,0,0,0));
            const isOverdue = t.status === 'PENDING' && dueDateObj < today;

            let displayStatus = 'Pending';
            if (t.status === 'PAID') displayStatus = 'Paid';
            if (t.status === 'IN_REVIEW') displayStatus = 'In Review';

            return {
                id: t.id, 
                originalId: t.originalId, 
                type: 'income',
                block: t.description.includes('(') ? t.description.split('(')[1].replace(')','') : 'Gen',
                no: "-", 
                resident: t.description.split('-')[1]?.split('(')[0]?.trim() || "Unknown",
                status: displayStatus,
                amount: Number(t.amount), 
                dueDate: dueDateObj.toLocaleDateString(),
                isOverdue: isOverdue,
                file: t.receiptUrl ? `http://localhost:5000${t.receiptUrl}` : null
            };
        });

        const expenses = transData.filter(t => t.type === 'EXPENSE').map(t => ({
            id: t.id, 
            type: 'expense', 
            category: t.category || 'General',
            description: t.description, 
            date: new Date(t.date).toLocaleDateString(),
            amount: Number(t.amount), 
            file: t.receiptUrl ? `http://localhost:5000${t.receiptUrl}` : null
        }));

        setDuesList(incomes);
        setExpensesList(expenses);

        const myYearlyPaid = incomes.filter(i => i.status === 'Paid').reduce((s, c) => s + c.amount, 0);

        if (resSummary.ok) {
            const summaryData = await resSummary.json();
            setStats({
              balance: Number(summaryData.balance) || 0, balanceChange: 5.2, 
              income: Number(summaryData.income) || 0, incomeChange: 2.1, 
              pending: Number(summaryData.pendingDues) || 0, 
              pendingCount: pendingCountDynamic,
              totalPaidYear: myYearlyPaid
            });
        }
      }
    } catch (error) {
      console.error("Finance data fetch error:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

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

  const isAdminOrManager = currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER';
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBlock, setSelectedBlock] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [newExpense, setNewExpense] = useState({ category: '', description: '', amount: '', date: '', file: null, filePreview: null });
  const [dragActive, setDragActive] = useState(false);

  const filteredDues = useMemo(() => {
    return duesList.filter(item => {
      if (!item.resident || item.resident === "Unknown") return false;
      const matchesSearch = (item.resident || "").toLowerCase().includes(searchTerm.toLowerCase()) || (item.block || "").toLowerCase().includes(searchTerm.toLowerCase());
      const matchesBlock = selectedBlock === "All" || (item.block && item.block.includes(selectedBlock));
      const matchesStatus = selectedStatus === "All" || item.status === selectedStatus;
      return matchesSearch && matchesBlock && matchesStatus;
    });
  }, [duesList, searchTerm, selectedBlock, selectedStatus]);

  const filteredExpenses = useMemo(() => {
    return expensesList.filter(item => {
        return (item.description || "").toLowerCase().includes(searchTerm.toLowerCase()) || (item.category || "").toLowerCase().includes(searchTerm.toLowerCase());
    });
  }, [expensesList, searchTerm]);

  // --- HANDLERS ---
  const handleExport = () => {
      let csvString = "";
      let fileName = "";

      if (activeTab === 'income') {
          if (filteredDues.length === 0) return alert("No income records available to export.");
          const headers = ["Block", "No", "Resident", "Status", "Due Date", "Amount ($)"];
          const csvData = filteredDues.map(item => `${item.block || '-'},${item.no || '-'},${item.resident || '-'},${item.status || '-'},${item.dueDate || '-'},${item.amount || 0}`);
          csvString = [headers.join(","), ...csvData].join("\n");
          fileName = `SmartCondo_Income_${new Date().toISOString().split('T')[0]}.csv`;
      } 
      else if (activeTab === 'expenses') {
          if (filteredExpenses.length === 0) return alert("No expense records available to export.");
          const headers = ["Category", "Description", "Date", "Amount ($)"];
          const csvData = filteredExpenses.map(item => `${item.category || '-'},${item.description || '-'},${item.date || '-'},${item.amount || 0}`);
          csvString = [headers.join(","), ...csvData].join("\n");
          fileName = `SmartCondo_Expenses_${new Date().toISOString().split('T')[0]}.csv`;
      }

      const blob = new Blob([csvString], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      window.URL.revokeObjectURL(url);
  };

  const handleSendReminder = async (residentName, amount) => {
      try {
          const token = localStorage.getItem('token');
          const response = await fetch('http://localhost:5000/api/finances/remind', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
              body: JSON.stringify({ residentName, amount })
          });

          if (response.ok) {
              alert(`Payment reminder has been sent to ${residentName} successfully! 📩`);
          } else {
              alert("Failed to send reminder.");
          }
      } catch (error) {
          console.error("Reminder error:", error);
      }
  };

  const markNotificationsRead = async () => {
      try {
          const token = localStorage.getItem('token');
          await fetch('http://localhost:5000/api/auth/notifications/read', {
              method: 'PUT',
              headers: { 'Authorization': `Bearer ${token}` }
          });
          const updatedNotifs = notifications.map(n => ({...n, isRead: true}));
          setNotifications(updatedNotifs);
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

  const handleRecordPaymentSubmit = async (e) => {
    e.preventDefault();
    if (!paymentForm.residentName || !paymentForm.amount) return alert("Please fill in Resident Name and Amount.");

    try {
        const token = localStorage.getItem('token');
        const response = await fetch('http://localhost:5000/api/finances/payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify(paymentForm)
        });

        if (response.ok) {
            await fetchData(); 
            setShowPaymentModal(false);
            setPaymentForm({ residentName: '', amount: '', block: 'A', no: '', status: 'PAID', dueDate: new Date().toISOString().split('T')[0] });
            setActiveTab('income');
            alert("Entry recorded successfully!");
        } else {
            alert("Failed to record entry.");
        }
    } catch (error) {
        console.error("Payment record error:", error);
    }
  };

  const handleUploadReceiptSubmit = async (e) => {
      e.preventDefault();
      if (!uploadFile) return alert("Please select a file to upload.");

      try {
          const token = localStorage.getItem('token');
          const formData = new FormData();
          formData.append('receipt', uploadFile);

          const response = await fetch(`http://localhost:5000/api/finances/payment/${uploadModalData.originalId}/receipt`, {
              method: 'PUT',
              headers: { 'Authorization': `Bearer ${token}` },
              body: formData
          });

          if (response.ok) {
              await fetchData();
              setUploadModalData(null);
              setUploadFile(null);
              alert("Receipt uploaded successfully! Waiting for manager approval.");
          } else {
              alert("Failed to upload receipt.");
          }
      } catch (error) {
          console.error("Upload error:", error);
      }
  };

  const handleApprovePayment = async (id, action) => {
      try {
          const token = localStorage.getItem('token');
          const response = await fetch(`http://localhost:5000/api/finances/payment/${id}/approve`, {
              method: 'PUT',
              headers: { 
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}` 
              },
              body: JSON.stringify({ action })
          });

          if (response.ok) {
              await fetchData();
              setReviewModalData(null);
              alert(action === 'approve' ? "Payment approved successfully!" : "Payment rejected. Resident must upload again.");
          } else {
              alert("Failed to process review.");
          }
      } catch (error) {
          console.error("Review error:", error);
      }
  };

  const handleSidebarAddExpense = () => {
    setActiveTab('expenses'); 
    setTimeout(() => { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }, 100);
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!newExpense.amount || !newExpense.description || !newExpense.category) return alert("Please fill in required fields.");

    try {
        const token = localStorage.getItem('token');
        const formData = new FormData();
        formData.append('category', newExpense.category);
        formData.append('description', newExpense.description);
        formData.append('amount', newExpense.amount);
        formData.append('date', newExpense.date);
        
        if (newExpense.file) {
            formData.append('receipt', newExpense.file);
        }

        const response = await fetch('http://localhost:5000/api/finances/expense', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
        });

        if (response.ok) {
            await fetchData();
            setActiveTab('expenses'); 
            setNewExpense({ category: '', description: '', amount: '', date: '', file: null, filePreview: null });
            alert("Expense successfully saved!");
        } else {
            alert("Failed to save expense.");
        }
    } catch (error) { 
        console.error(error); 
        alert("Server error occurred.");
    }
  };

  const handleDrag = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(e.type === "dragenter" || e.type === "dragover"); };
  const handleDrop = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false); if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFiles(e.dataTransfer.files[0]); };
  const handleFileChange = (e) => { if (e.target.files && e.target.files[0]) handleFiles(e.target.files[0]); };
  const handleFiles = (file) => { setNewExpense({ ...newExpense, file: file, filePreview: URL.createObjectURL(file) }); };
  
  const openFile = (fileUrl) => { 
      if (fileUrl) {
          if (fileUrl.toLowerCase().endsWith('.pdf')) {
              window.open(fileUrl, '_blank');
          } else {
              setPreviewModal(fileUrl);
          }
      } else {
          alert("No receipt attached."); 
      }
  };

  const safeNotifications = Array.isArray(notifications) ? notifications : [];
  const unreadNotifsCount = safeNotifications.filter(n => !n.isRead).length;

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

      {/* --- KİRACI DEKONT YÜKLEME MODALI --- */}
      {uploadModalData && (
          <div className="modal-overlay" style={{zIndex: 9999}}>
              <div className="modal-content small" style={{maxWidth: '450px'}}>
                  <div className="modal-header">
                      <h3>Upload Payment Receipt</h3>
                      <button className="close-icon" onClick={() => { setUploadModalData(null); setUploadFile(null); }}><i className="fa-solid fa-xmark"></i></button>
                  </div>
                  <form className="modal-form" onSubmit={handleUploadReceiptSubmit}>
                      <div style={{marginBottom: '20px', textAlign: 'center', padding: '15px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0'}}>
                          <p style={{margin: '0 0 5px 0', color: '#64748b'}}>Amount Due</p>
                          <h2 style={{margin: 0, color: '#1e293b', fontSize: '2rem'}}>${uploadModalData.amount.toFixed(2)}</h2>
                      </div>
                      
                      <div className="form-group">
                          <label>Select Receipt (Image/PDF)</label>
                          <input 
                              type="file" 
                              required 
                              accept="image/*,.pdf" 
                              onChange={(e) => setUploadFile(e.target.files[0])}
                              style={{ width: '100%', padding: '10px', border: '1px dashed #cbd5e1', borderRadius: '8px', cursor: 'pointer' }}
                          />
                          {uploadFile && <small style={{display:'block', marginTop:'5px', color:'#16a34a', fontWeight: '600'}}>✓ {uploadFile.name} selected.</small>}
                      </div>
                      
                      <div className="modal-actions" style={{marginTop: '25px'}}>
                          <button type="button" className="btn-cancel" onClick={() => { setUploadModalData(null); setUploadFile(null); }}>Cancel</button>
                          <button type="submit" className="btn-save" style={{backgroundColor: '#1a73e8', color: 'white'}}>Submit for Review</button>
                      </div>
                  </form>
              </div>
          </div>
      )}

      {/* --- YÖNETİCİ ONAY MODALI --- */}
      {reviewModalData && isAdminOrManager && (
          <div className="modal-overlay" style={{zIndex: 9999}}>
              <div className="modal-content small" style={{maxWidth: '550px'}}>
                  <div className="modal-header">
                      <h3>Review Payment</h3>
                      <button className="close-icon" onClick={() => setReviewModalData(null)}><i className="fa-solid fa-xmark"></i></button>
                  </div>
                  <div className="modal-body" style={{textAlign: 'center', padding: '10px 0'}}>
                      <p style={{marginBottom: '15px', fontSize: '1rem', color: '#334155'}}>
                          <strong>{reviewModalData.resident}</strong> has submitted a payment of <strong>${reviewModalData.amount.toFixed(2)}</strong>.
                      </p>
                      
                      <div style={{border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px', background: '#f8fafc', marginBottom: '20px'}}>
                          {reviewModalData.file ? (
                              reviewModalData.file.toLowerCase().endsWith('.pdf') ? (
                                  <a href={reviewModalData.file} target="_blank" rel="noreferrer" className="download-link-btn" style={{margin: '20px 0'}}>View PDF Document</a>
                              ) : (
                                  <img src={reviewModalData.file} alt="Receipt" style={{maxWidth: '100%', maxHeight: '300px', objectFit: 'contain', borderRadius: '6px'}} />
                              )
                          ) : (
                              <p style={{color: '#ef4444'}}>No valid receipt found.</p>
                          )}
                      </div>

                      <div className="modal-actions" style={{display: 'flex', justifyContent: 'center', gap: '15px'}}>
                          <button onClick={() => handleApprovePayment(reviewModalData.originalId, 'reject')} className="btn-cancel" style={{color: '#ef4444', borderColor: '#fecaca', backgroundColor: '#fef2f2'}}>
                              <i className="fa-solid fa-xmark"></i> Reject
                          </button>
                          <button onClick={() => handleApprovePayment(reviewModalData.originalId, 'approve')} className="btn-save" style={{backgroundColor: '#16a34a', color: 'white'}}>
                              <i className="fa-solid fa-check"></i> Approve Payment
                          </button>
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* --- YENİ GELİR/BORÇ EKLEME MODALI --- */}
      {showPaymentModal && isAdminOrManager && (
          <div className="modal-overlay" style={{zIndex: 9999}}>
              <div className="modal-content small" style={{maxWidth: '500px'}}>
                  <div className="modal-header">
                      <h3>Add Due / Record Payment</h3>
                      <button className="close-icon" onClick={() => setShowPaymentModal(false)}><i className="fa-solid fa-xmark"></i></button>
                  </div>
                  <form className="modal-form" onSubmit={handleRecordPaymentSubmit}>
                      
                      <div className="form-row">
                          <div className="form-group" style={{flex: 2}}>
                              <label>Resident Full Name</label>
                              <input type="text" required placeholder="e.g. Elif Kaya" value={paymentForm.residentName} onChange={(e) => setPaymentForm({...paymentForm, residentName: e.target.value})} />
                          </div>
                          <div className="form-group" style={{flex: 1}}>
                              <label>Amount ($)</label>
                              <input type="number" required placeholder="0.00" value={paymentForm.amount} onChange={(e) => setPaymentForm({...paymentForm, amount: e.target.value})} />
                          </div>
                      </div>

                      <div className="form-row" style={{marginTop: '15px'}}>
                          <div className="form-group">
                              <label>Entry Type</label>
                              <select value={paymentForm.status} onChange={(e) => setPaymentForm({...paymentForm, status: e.target.value})}>
                                  <option value="PAID">Record as Paid</option>
                                  <option value="PENDING">Add as Pending Due (Debt)</option>
                              </select>
                          </div>
                          <div className="form-group">
                              <label>Due Date</label>
                              <input type="date" required value={paymentForm.dueDate} onChange={(e) => setPaymentForm({...paymentForm, dueDate: e.target.value})} />
                          </div>
                      </div>

                      <div className="form-row" style={{marginTop: '15px'}}>
                          <div className="form-group">
                              <label>Block (Optional)</label>
                              <select value={paymentForm.block} onChange={(e) => setPaymentForm({...paymentForm, block: e.target.value})}>
                                  <option value="A">A</option><option value="B">B</option><option value="C">C</option>
                              </select>
                          </div>
                          <div className="form-group">
                              <label>Unit No (Optional)</label>
                              <input type="text" placeholder="101" value={paymentForm.no} onChange={(e) => setPaymentForm({...paymentForm, no: e.target.value})} />
                          </div>
                      </div>

                      <div className="modal-actions" style={{marginTop: '25px'}}>
                          <button type="button" className="btn-cancel" onClick={() => setShowPaymentModal(false)}>Cancel</button>
                          <button type="submit" className="btn-save" style={{backgroundColor: '#1a73e8', color: 'white'}}>Save Entry</button>
                      </div>
                  </form>
              </div>
          </div>
      )}

      {/* --- PREVIEW MODAL --- */}
      {previewModal && (
        <div className="file-modal-overlay" onClick={() => setPreviewModal(null)} style={{zIndex: 10000}}>
            <div className="file-modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="file-modal-header">
                    <h4>Receipt Preview</h4>
                    <button onClick={() => setPreviewModal(null)}><i className="fa-solid fa-xmark"></i></button>
                </div>
                <img src={previewModal} alt="Receipt" className="modal-image" style={{maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain'}} />
            </div>
        </div>
      )}

      {/* --- SIDEBAR --- */}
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
            
            <a href="#" onClick={() => onNavigate('finances')} className="menu-item active"><i className="fa-solid fa-wallet"></i> Finances</a>
            <a href="#" onClick={() => onNavigate('voting')} className="menu-item"><i className="fa-solid fa-check-to-slot"></i> Voting</a>
            <a href="#" onClick={() => onNavigate('maintenance')} className="menu-item"><i className="fa-solid fa-screwdriver-wrench"></i> Maintenance</a>
            <a href="#" onClick={() => onNavigate('meetings')} className="menu-item"><i className="fa-solid fa-calendar-days"></i> Meetings</a>
            
            {isAdminOrManager && (
                <a href="#" onClick={() => onNavigate('settings')} className="menu-item"><i className="fa-solid fa-gear"></i> Settings</a>
            )}
        </nav>
        <div className="sidebar-footer">
            {isAdminOrManager && (
                <button className="add-expense-btn" onClick={handleSidebarAddExpense}><i className="fa-solid fa-plus"></i> Add Expense</button>
            )}
            <button onClick={onLogout} className="logout-link"><i className="fa-solid fa-arrow-right-from-bracket"></i> Logout</button>
        </div>
      </aside>

      {/* --- MAIN CONTENT --- */}
      <main className="main-content">
        
        <header className="top-header">
            <div className="header-left"></div>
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
            <div className="loading-container" style={{textAlign:'center', marginTop:'100px', color:'#64748b'}}>
                <i className="fa-solid fa-circle-notch fa-spin fa-2x"></i>
                <p style={{marginTop:'10px'}}>Loading financial data...</p>
            </div>
        ) : (
            <div className="finances-content">
                
                <div className="page-header">
                    <div>
                        <h2>Financial Management</h2>
                        <p>{isAdminOrManager ? 'Manage apartment dues and track site expenses transparently.' : 'View your due payments and track site expenses.'}</p>
                    </div>
                    <div className="header-buttons">
                        <button className="btn-outline" onClick={handleExport}>
                            <i className="fa-solid fa-download"></i> Export Statement
                        </button>
                        {isAdminOrManager && (
                            <button className="btn-primary" onClick={() => setShowPaymentModal(true)}>
                                <i className="fa-solid fa-plus"></i> Add Due / Payment
                            </button>
                        )}
                    </div>
                </div>

                {/* --- STATS GRID --- */}
                <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '24px', marginBottom: '24px' }}>
                    
                    {isAdminOrManager && (
                        <>
                            <div className="stat-card hover-effect">
                                <div className="stat-header">
                                    <span>Current Bank Balance</span>
                                    <i className="fa-solid fa-building-columns icon-bg blue"></i>
                                </div>
                                <h3>${stats.balance.toLocaleString()}</h3>
                                <span className="trend positive">+{stats.balanceChange}% <small>from last month</small></span>
                            </div>
                            <div className="stat-card hover-effect">
                                <div className="stat-header">
                                    <span>Total Monthly Income</span>
                                    <i className="fa-solid fa-money-bill-wave icon-bg green"></i>
                                </div>
                                <h3>${stats.income.toLocaleString()}</h3>
                                <span className="trend positive">+{stats.incomeChange}% <small>on track</small></span>
                            </div>
                        </>
                    )}

                    <div className="stat-card hover-effect">
                        <div className="stat-header">
                            <span>{isAdminOrManager ? 'Pending Collection' : 'My Pending Dues'}</span>
                            <i className="fa-solid fa-clipboard-list icon-bg yellow"></i>
                        </div>
                        <h3>${stats.pending.toLocaleString()}</h3>
                        <span className="trend warning">{isAdminOrManager ? `${stats.pendingCount} units awaiting payment` : 'Please pay before 15th'}</span>
                    </div>

                    {/* --- SADECE KİRACI/EV SAHİBİ İÇİN GİDER GRAFİĞİ VE GEÇMİŞ ÖDEMELER --- */}
                    {!isAdminOrManager && (
                        <>
                            <div className="stat-card hover-effect" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                                <div style={{ width: '90px', height: '90px', flexShrink: 0 }}>
                                    <Doughnut data={expenseChartData} options={expenseChartOptions} />
                                </div>
                                <div style={{ flex: 1, overflow: 'hidden' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Site Expenditure</span>
                                    <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        {expenseChartData.labels.slice(0, 3).map((label, i) => (
                                            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.7rem', color: '#475569' }}>
                                                <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: expenseChartData.datasets[0].backgroundColor[i] }}></div>
                                                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="stat-card hover-effect">
                                <div className="stat-header">
                                    <span>Total Paid (2026)</span>
                                    <i className="fa-solid fa-circle-check icon-bg green"></i>
                                </div>
                                <h3>${stats.totalPaidYear.toLocaleString()}</h3>
                                <span className="trend positive">Annual contribution</span>
                            </div>
                        </>
                    )}
                </div>

                <div className="content-card">
                    <div className="tabs-header">
                        <button className={`tab-btn ${activeTab === 'income' ? 'active' : ''}`} onClick={() => setActiveTab('income')}>Income (Dues)</button>
                        <button className={`tab-btn ${activeTab === 'expenses' ? 'active' : ''}`} onClick={() => setActiveTab('expenses')}>Expenses</button>
                    </div>

                    <div className="table-filters">
                        <div className="search-input">
                            <i className="fa-solid fa-magnifying-glass"></i>
                            <input type="text" placeholder="Search by resident, block or category..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                        </div>
                        {activeTab === 'income' && (
                            <div className="filter-actions">
                                {isAdminOrManager && (
                                    <select className="filter-select" value={selectedBlock} onChange={(e) => setSelectedBlock(e.target.value)}>
                                        <option value="All">All Blocks</option><option value="A">Block A</option><option value="B">Block B</option><option value="C">Block C</option>
                                    </select>
                                )}
                                <select className="filter-select" value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)}>
                                    <option value="All">All Statuses</option>
                                    <option value="Paid">Paid</option>
                                    <option value="Pending">Pending</option>
                                    <option value="In Review">In Review</option>
                                </select>
                            </div>
                        )}
                    </div>

                    <table className="custom-table">
                        {activeTab === 'income' ? (
                            <>
                                <thead>
                                    <tr>
                                        <th>BLOCK</th><th>NO</th><th>RESIDENT</th><th>STATUS</th><th>DUE DATE</th><th className="text-right">AMOUNT</th><th className="text-right">ACTION</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredDues.length > 0 ? filteredDues.map(item => (
                                        <tr key={item.id}>
                                            <td>{item.block}</td><td>{item.no}</td>
                                            <td>
                                                <div className="user-cell" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    <div className="avatar-placeholder" style={{width: '32px', height: '32px', backgroundColor: '#f1f5f9', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b'}}><i className="fa-solid fa-user"></i></div>
                                                    <span>{item.resident}</span>
                                                </div>
                                            </td>
                                            
                                            <td><span className={`status-badge ${item.status.toLowerCase().replace(' ', '-')}`}>{item.status}</span></td>
                                            
                                            <td>
                                                <span className={`due-date-cell ${item.isOverdue ? 'overdue' : ''}`}>
                                                    {item.status === 'Paid' ? '-' : item.dueDate}
                                                </span>
                                            </td>

                                            <td className="text-right font-bold">${item.amount.toFixed(2)}</td>
                                            
                                            <td className="text-right">
                                                {item.status === 'Paid' ? (
                                                    <button className="icon-action" onClick={() => openFile(item.file)} title="View Receipt"><i className="fa-regular fa-file-lines"></i></button>
                                                ) : item.status === 'In Review' ? (
                                                    isAdminOrManager ? (
                                                        <button className="text-action review-btn" onClick={() => setReviewModalData(item)} style={{color: '#1a73e8', fontWeight: 'bold'}}>Review</button>
                                                    ) : (
                                                        <span className="pending-approval-text" style={{fontSize: '0.8rem', color: '#f59e0b', fontWeight: '500'}}>Pending Approval</span>
                                                    )
                                                ) : (
                                                    isAdminOrManager ? (
                                                        <button className="text-action send-reminder-btn" onClick={() => handleSendReminder(item.resident, item.amount)} style={{color: '#64748b'}}>
                                                            <i className="fa-regular fa-paper-plane"></i> Remind
                                                        </button>
                                                    ) : (
                                                        <button className="text-action pay-now-btn" onClick={() => setUploadModalData(item)} style={{color: '#1a73e8', fontWeight: 'bold'}}>Pay Now</button>
                                                    )
                                                )}
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr><td colSpan="7" style={{textAlign:'center', padding:'20px', color:'#94a3b8'}}>No dues found matching filters.</td></tr>
                                    )}
                                </tbody>
                            </>
                        ) : (
                            <>
                                <thead>
                                    <tr><th>CATEGORY</th><th>DESCRIPTION</th><th>DATE</th><th className="text-right">AMOUNT</th><th className="text-right">RECEIPT</th></tr>
                                </thead>
                                <tbody>
                                    {filteredExpenses.length > 0 ? filteredExpenses.map(item => (
                                        <tr key={item.id}>
                                            <td><span className="category-tag">{item.category}</span></td>
                                            <td>{item.description}</td><td>{item.date}</td>
                                            <td className="text-right font-bold" style={{color: '#ef4444'}}>-${item.amount.toFixed(2)}</td>
                                            <td className="text-right">
                                                {item.file ? (
                                                    <button className="icon-action" onClick={() => openFile(item.file)} title="View Receipt"><i className="fa-regular fa-eye"></i></button>
                                                ) : (
                                                    <span style={{color: '#cbd5e1', fontSize: '0.8rem'}}>No receipt</span>
                                                )}
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr><td colSpan="5" style={{textAlign:'center', padding:'20px', color:'#94a3b8'}}>No expenses found.</td></tr>
                                    )}
                                </tbody>
                            </>
                        )}
                    </table>
                </div>

                {/* --- RECORD NEW EXPENSE FORMU (SADECE ADMİNLER İÇİN) --- */}
                {isAdminOrManager && (
                    <div className="content-card form-section">
                        <div className="form-header">
                            <h3>Record New Expense</h3>
                            <p>Add an expense to keep the records updated for residents.</p>
                            <i className="fa-solid fa-circle-info info-icon"></i>
                        </div>
                        
                        <form className="expense-form" onSubmit={handleAddExpense}>
                            <div className="form-row">
                                <div className="form-col">
                                    <label>Category</label>
                                    <select className="form-select" value={newExpense.category} onChange={(e) => setNewExpense({...newExpense, category: e.target.value})}>
                                        <option value="">Select a category</option><option value="Maintenance">Maintenance</option><option value="Utilities">Utilities</option><option value="Staff Salary">Staff Salary</option><option value="Repairs">Repairs</option>
                                    </select>
                                </div>
                                <div className="form-col">
                                    <label>Description</label>
                                    <input type="text" className="form-input" placeholder="Details about the expense..." value={newExpense.description} onChange={(e) => setNewExpense({...newExpense, description: e.target.value})} />
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-col">
                                    <label>Amount</label>
                                    <div className="input-with-icon">
                                        <span>$</span>
                                        <input type="number" className="form-input" placeholder="0.00" value={newExpense.amount} onChange={(e) => setNewExpense({...newExpense, amount: e.target.value})} />
                                    </div>
                                </div>
                                <div className="form-col">
                                    <label>Upload Receipt</label>
                                    <div className={`upload-box ${dragActive ? 'drag-active' : ''}`} onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop} onClick={() => fileInputRef.current.click()}>
                                        <input type="file" hidden ref={fileInputRef} onChange={handleFileChange} accept="image/*,.pdf" />
                                        {newExpense.file ? (
                                            <div className="file-selected"><i className="fa-solid fa-check-circle" style={{color: '#16a34a'}}></i><p>{newExpense.file.name}</p></div>
                                        ) : (
                                            <><i className="fa-solid fa-cloud-arrow-up"></i><p>Drag and drop or <span className="blue-text">browse</span></p><small>PNG, JPG or PDF up to 5MB</small></>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-col">
                                    <label>Expense Date</label>
                                    <input type="date" className="form-input" value={newExpense.date} onChange={(e) => setNewExpense({...newExpense, date: e.target.value})} />
                                </div>
                            </div>

                            <div className="form-footer">
                                <button type="button" className="btn-outline" onClick={() => setNewExpense({ category: '', description: '', amount: '', date: '', file: null, filePreview: null })}>Clear Form</button>
                                <button type="submit" className="btn-primary">Add Expense</button>
                            </div>
                        </form>
                    </div>
                )}

            </div>
        )}
      </main>
    </div>
  );
};

export default Finances;