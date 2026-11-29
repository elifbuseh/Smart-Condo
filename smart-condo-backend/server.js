// server.js
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path'); // YENİ: Dosya yollarını yönetmek için eklendi

// 1. Rota Dosyalarını Çağır
const authRoutes = require('./src/routes/authRoutes');
const residentRoutes = require('./src/routes/residentRoutes'); 
const financeRoutes = require('./src/routes/financeRoutes');   
const maintenanceRoutes = require('./src/routes/maintenanceRoutes'); 
const votingRoutes = require('./src/routes/votingRoutes'); 
const meetingsRoutes = require('./src/routes/meetingsRoutes');
const settingsRoutes = require('./src/routes/settingsRoutes');

dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;

// Middleware (Gelen istekleri işlemek için)
app.use(cors());
app.use(express.json());

// YENİ: Yüklenen dosyaları (fatura, dekont vs.) Frontend'e statik olarak sunmak için
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 2. API Rotalarını Aktif Et
app.use('/api/auth', authRoutes);
app.use('/api/residents', residentRoutes); 
app.use('/api/finances', financeRoutes);   
app.use('/api/maintenance', maintenanceRoutes); 
app.use('/api/voting', votingRoutes); 
app.use('/api/meetings', meetingsRoutes);
app.use('/api/settings', settingsRoutes); 

// Kök Dizin Test
app.get('/', (req, res) => {
  res.send('Smart Condo API is running... 🚀');
});

// Sunucuyu Başlat
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});