// src/App.jsx
import React, { useState, useEffect } from 'react';
import Login from './Login';
import SignUp from './SignUp';
import Dashboard from './Dashboard';
import Finances from './Finances';
import Maintenance from './MaintenanceAdmin';
import Voting from './Voting';
import Meetings from './Meetings';
import Residents from './Residents';
import Settings from './Settings';
import ResetPassword from './ResetPassword';

function App() {
  const getInitialPage = () => {
    if (window.location.pathname === '/reset-password') {
      return 'reset-password';
    }
    return 'login';
  };

  const [currentPage, setCurrentPage] = useState(getInitialPage()); 

  // --- KOYU TEMA (DARK MODE) ALTYAPISI ---
  const [isDarkMode, setIsDarkMode] = useState(() => {
      const savedTheme = localStorage.getItem('theme');
      return savedTheme ? savedTheme === 'dark' : true; 
  });

  //  Sadece uygulamanın içindeyken Karanlık Modu uygula
  useEffect(() => {
      // Tema tercihini her zaman hafızaya kaydet
      localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');

      // Kullanıcının "Giriş/Kayıt/Şifre" sayfalarından birinde olup olmadığını kontrol et
      const isAuthPage = ['login', 'signup', 'reset-password'].includes(currentPage);

      // Eğer Koyu Tema seçiliyse VE Giriş ekranlarında DEĞİLSE koyu yap
      if (isDarkMode && !isAuthPage) {
          document.body.classList.add('dark-mode');
      } else {
          // Giriş ekranlarındayken karanlık modu zorla kapat (Aydınlık kalsın)
          document.body.classList.remove('dark-mode');
      }
  }, [isDarkMode, currentPage]); // Sayfa veya tema değiştiğinde bu kuralı tekrar çalıştır

  const toggleTheme = () => {
      setIsDarkMode(!isDarkMode);
  };
  // ----------------------------------------

  // --- GÜVENLİK DUVARI (RBAC- role based access control) settings ve resident gibi yöneticilerin görmesi gereken sayfaya tıklarsa localStoragedeki kullanıcı rolu kontrol edılıyo admın ya da manager,yetkı yoksa sayfayı acmıyo---
  const handleNavigation = (page) => {
    const userString = localStorage.getItem('user');
    const user = userString ? JSON.parse(userString) : null;
    const role = user ? user.role : null;

    const adminOnlyPages = ['settings', 'residents'];

    if (adminOnlyPages.includes(page) && role !== 'ADMIN' && role !== 'MANAGER') {
      alert("Access Denied: You do not have permission to view this page.");
      return; 
    }

    setCurrentPage(page);
  };

  return ( //currentPage diye state tutup kullanıcı hangi sayfaya tıklarsa o sayfa güncelleniyor ve sayfada sadece o component render ediliyo
    <div>
      {currentPage === 'login' ? (
        <Login 
            onSwitchToSignUp={() => setCurrentPage('signup')} 
            onLoginSuccess={() => setCurrentPage('dashboard')}
            isDarkMode={isDarkMode}
        />
      ) : currentPage === 'signup' ? (
        <SignUp 
            onSwitchToLogin={() => setCurrentPage('login')} 
            isDarkMode={isDarkMode}
        />
      ) : currentPage === 'reset-password' ? ( 
        <ResetPassword 
            onNavigateToLogin={() => setCurrentPage('login')} 
            isDarkMode={isDarkMode}
        />
      ) : currentPage === 'dashboard' ? (
        <Dashboard 
            onNavigate={handleNavigation} 
            onLogout={() => setCurrentPage('login')} 
            isDarkMode={isDarkMode}
            toggleTheme={toggleTheme}
        />
      ) : currentPage === 'residents' ? (
        <Residents 
            onNavigate={handleNavigation} 
            onLogout={() => setCurrentPage('login')} 
            isDarkMode={isDarkMode}
            toggleTheme={toggleTheme}
        />
      ) : currentPage === 'finances' ? (
        <Finances 
            onNavigate={handleNavigation} 
            onLogout={() => setCurrentPage('login')} 
            isDarkMode={isDarkMode}
            toggleTheme={toggleTheme}
        />
      ) : currentPage === 'maintenance' ? (
        <Maintenance 
            onNavigate={handleNavigation} 
            onLogout={() => setCurrentPage('login')} 
            isDarkMode={isDarkMode}
            toggleTheme={toggleTheme}
        />
      ) : currentPage === 'voting' ? (
        <Voting 
            onNavigate={handleNavigation} 
            onLogout={() => setCurrentPage('login')} 
            isDarkMode={isDarkMode}
            toggleTheme={toggleTheme}
        />
      ) : currentPage === 'meetings' ? (
        <Meetings 
            onNavigate={handleNavigation} 
            onLogout={() => setCurrentPage('login')} 
            isDarkMode={isDarkMode}
            toggleTheme={toggleTheme}
        />
      ) : currentPage === 'settings' ? (
        <Settings 
            onNavigate={handleNavigation} 
            onLogout={() => setCurrentPage('login')} 
            isDarkMode={isDarkMode}
            toggleTheme={toggleTheme}
        />
      ) : null}
    </div>
  );
}

export default App;