// src/controllers/authController.js
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto'); 
const nodemailer = require('nodemailer'); 

// --- YENİ EKLENEN KISIM (IPv6 Hatasını Çözer) ---
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first'); 
// ------------------------------------------------

const prisma = new PrismaClient();

// 1. KAYIT OL (REGISTER)
const register = async (req, res) => {
  const { fullName, email, password, role, unitId } = req.body;

  try {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ message: "Bu e-posta zaten kullanımda." });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const newUser = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role: role || 'TENANT',
        unitId: unitId || null,
        status: 'PENDING'
      }
    });

    res.status(201).json({ message: "Kayıt başarılı! Yönetici onayı bekleniyor.", user: newUser });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Sunucu hatası." });
  }
};

// 2. GİRİŞ YAP (LOGIN)
const login = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(404).json({ message: "Kullanıcı bulunamadı." });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({ message: "Geçersiz şifre." });
    }

    // ---  KRİTİK KONTROL ---
    if (user.status === 'PENDING') {
      return res.status(403).json({ message: "Hesabınız henüz yönetici tarafından onaylanmadı." });
    }
    // ------------------------------------

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.status(200).json({
      message: "Giriş başarılı.",
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        avatar: user.avatarUrl
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Sunucu hatası." });
  }
};

// 3. KULLANICI BİLGİSİNİ GETİR (ME)
const getMe = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        avatarUrl: true,
        createdAt: true,
        unitId: true,
        status: true
      }
    });

    if (!user) {
      return res.status(404).json({ message: "Kullanıcı bulunamadı." });
    }

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Sunucu hatası." });
  }
};

// 4. ŞİFREMİ UNUTTUM (FORGOT PASSWORD)
const forgotPassword = async (req, res) => {
  const { email } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(404).json({ message: "Bu e-posta adresine kayıtlı kullanıcı bulunamadı." });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExp = new Date(Date.now() + 3600000); 

    await prisma.user.update({
      where: { email },
      data: { resetToken, resetTokenExp }
    });

    const resetUrl = `http://localhost:5173/reset-password?token=${resetToken}`;

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,              
      secure: false,          
      requireTLS: true,       
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      },
      tls: {
        rejectUnauthorized: false 
      }
    });

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: 'Smart Condo - Şifre Sıfırlama İsteği',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h3>Şifre Sıfırlama İsteği</h3>
            <p>Hesabınızın şifresini sıfırlamak için bir talepte bulundunuz.</p>
            <p>Lütfen aşağıdaki bağlantıya tıklayarak yeni şifrenizi belirleyin. Bu bağlantı 1 saat boyunca geçerlidir.</p>
            <a href="${resetUrl}" style="background-color: #1a73e8; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 10px; margin-bottom: 10px;">Şifremi Sıfırla</a>
            <p style="font-size: 0.9em; color: #666;">Eğer bu talebi siz yapmadıysanız, bu e-postayı dikkate almayınız.</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    res.status(200).json({ message: "Şifre sıfırlama bağlantısı e-posta adresinize gönderildi." });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "E-posta gönderilirken bir hata oluştu." });
  }
};

// 5. ŞİFREYİ SIFIRLA (RESET PASSWORD - Link ile)
const resetPassword = async (req, res) => {
  const { token, newPassword } = req.body;

  try {
    const user = await prisma.user.findFirst({
      where: {
        resetToken: token,
        resetTokenExp: { gt: new Date() } 
      }
    });

    if (!user) {
      return res.status(400).json({ message: "Geçersiz veya süresi dolmuş bağlantı." });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetToken: null,
        resetTokenExp: null
      }
    });

    res.status(200).json({ message: "Şifreniz başarıyla güncellendi. Artık giriş yapabilirsiniz." });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Şifre sıfırlanırken bir hata oluştu." });
  }
};

// 6. ŞİFRE DEĞİŞTİR (CHANGE PASSWORD - İçeriden)
const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    
    try {
        const user = await prisma.user.findUnique({ where: { id: req.user.id } });
        
        if (!user) {
            return res.status(404).json({ message: "Kullanıcı bulunamadı." });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!isMatch) {
            return res.status(400).json({ message: "Mevcut şifrenizi yanlış girdiniz." });
        }

        const salt = await bcrypt.genSalt(10);
        const newPasswordHash = await bcrypt.hash(newPassword, salt);

        await prisma.user.update({
            where: { id: req.user.id },
            data: { passwordHash: newPasswordHash }
        });

        res.status(200).json({ message: "Şifreniz başarıyla güncellendi!" });

    } catch (error) {
        console.error("Change Password Error:", error);
        res.status(500).json({ message: "Şifre güncellenirken bir hata oluştu." });
    }
};

// --- 7. BİLDİRİMLERİ GETİR ---
const getMyNotifications = async (req, res) => {
    try {
        const notifications = await prisma.notification.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: 'desc' },
            take: 10
        });
        res.json(notifications);
    } catch (error) {
        console.error("Get Notifications Error:", error);
        res.status(500).json({ message: "Bildirimler alınamadı." });
    }
};

// --- 8. BİLDİRİMLERİ OKUNDU İŞARETLE ---
const markNotificationsRead = async (req, res) => {
    try {
        await prisma.notification.updateMany({
            where: { userId: req.user.id, isRead: false },
            data: { isRead: true }
        });
        res.json({ message: "Bildirimler okundu olarak işaretlendi." });
    } catch (error) {
        console.error("Mark Read Error:", error);
        res.status(500).json({ message: "Hata oluştu." });
    }
};

// Modül dışa aktarımı (Tüm fonksiyonlar dahil)
module.exports = { 
    register, login, getMe, forgotPassword, resetPassword, changePassword, 
    getMyNotifications, markNotificationsRead 
};