// src/controllers/financeController.js
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// 1. FİNANSAL ÖZET (Dashboard ve Finances sayfası için)
const getFinanceSummary = async (req, res) => {
  try {
    const isAdminOrManager = req.user.role === 'ADMIN' || req.user.role === 'MANAGER';
    const userId = req.user.id;

    // --- TEMEL BİLGİLERİ HESAPLA ---
    const totalIncome = await prisma.payment.aggregate({
      _sum: { amount: true },
      where: { status: 'PAID' }
    });

    const totalExpense = await prisma.expense.aggregate({
      _sum: { amount: true }
    });

    const pendingWhere = isAdminOrManager 
        ? { status: 'PENDING' } 
        : { status: 'PENDING', userId: userId };

    const pendingDues = await prisma.payment.aggregate({
      _sum: { amount: true },
      where: pendingWhere
    });

    const balance = (totalIncome._sum.amount || 0) - (totalExpense._sum.amount || 0);

    // --- CANLI İSTATİSTİKLER ---
    const totalUsersCount = await prisma.user.count({
        where: { role: { in: ['TENANT', 'LANDLORD'] } }
    });

    const pendingUsers = await prisma.payment.groupBy({
        by: ['userId'],
        where: { status: 'PENDING', userId: { not: null } }
    });
    const pendingUsersCount = pendingUsers.length;
    const paidUsersCount = totalUsersCount > 0 ? (totalUsersCount - pendingUsersCount) : 0;


    // =========================================================
    // GERÇEK GRAFİK VERİSİ HESAPLAMASI (Son 6 Ay)
    // =========================================================
    const today = new Date();
    const monthsLabels = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
        monthsLabels.push(d.toLocaleString('en-US', { month: 'short' }).toUpperCase());
    }

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(today.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    // Son 6 ayın onaylanmış (PAID) gelirlerini çek
    const recentPayments = await prisma.payment.findMany({
        where: {
            status: 'PAID',
            paymentDate: { gte: sixMonthsAgo }
        }
    });

    // Son 6 ayın giderlerini (EXPENSE) çek
    const recentExpenses = await prisma.expense.findMany({
        where: {
            expenseDate: { gte: sixMonthsAgo }
        }
    });

    const incomeData = [0, 0, 0, 0, 0, 0];
    const expenseData = [0, 0, 0, 0, 0, 0];

    // Gelirleri doğru aya ekle
    recentPayments.forEach(p => {
        if (!p.paymentDate) return;
        const pDate = new Date(p.paymentDate);
        const monthDiff = (today.getFullYear() - pDate.getFullYear()) * 12 + (today.getMonth() - pDate.getMonth());
        const arrayIndex = 5 - monthDiff;

        if (arrayIndex >= 0 && arrayIndex < 6) {
            incomeData[arrayIndex] += Number(p.amount) || 0;
        }
    });

    // Giderleri doğru aya ekle
    recentExpenses.forEach(e => {
        if (!e.expenseDate) return;
        const eDate = new Date(e.expenseDate);
        const monthDiff = (today.getFullYear() - eDate.getFullYear()) * 12 + (today.getMonth() - eDate.getMonth());
        const arrayIndex = 5 - monthDiff;

        if (arrayIndex >= 0 && arrayIndex < 6) {
            expenseData[arrayIndex] += Number(e.amount) || 0;
        }
    });
    // =========================================================

    res.json({
      balance: balance,
      income: totalIncome._sum.amount || 0,
      expenses: totalExpense._sum.amount || 0,
      pendingDues: pendingDues._sum.amount || 0,
      
      liveStats: {
          totalUnits: totalUsersCount,
          paidUnits: paidUsersCount,
          pendingCount: pendingUsersCount
      },

      chartData: {
        labels: monthsLabels,
        income: incomeData,
        expense: expenseData
      }
    });
  } catch (error) {
    console.error("Get Finance Summary Error:", error);
    res.status(500).json({ message: "Finans verileri alınamadı." });
  }
};

// 2. İŞLEM GEÇMİŞİ (Rol Bazlı Filtreleme)
const getTransactions = async (req, res) => {
  try {
    const isAdminOrManager = req.user.role === 'ADMIN' || req.user.role === 'MANAGER';
    const userId = req.user.id;

    // Ödemeler için sorgu ayarları
    const paymentQuery = {
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { fullName: true, unit: { select: { unitNumber: true } } } } }
    };

    // Eğer kişi yönetici değilse, SADECE kendi ID'sine ait ödemeleri getir
    if (!isAdminOrManager) {
        paymentQuery.where = { userId: userId };
    }

    const payments = await prisma.payment.findMany(paymentQuery);

    // Giderleri (Expenses) herkes görebilir (Şeffaflık ilkesi gereği)
    const expenses = await prisma.expense.findMany({
      take: 20,
      orderBy: { expenseDate: 'desc' }
    });

    const transactions = [
      ...payments.map(p => ({
        id: `pay-${p.id}`,
        originalId: p.id,
        type: 'INCOME',
        description: `Dues Payment - ${p.user?.fullName || 'Unknown'} (${p.user?.unit?.unitNumber || '-'})`,
        amount: p.amount,
        date: p.paymentDate || p.createdAt,
        dueDate: p.dueDate,
        status: p.status,
        receiptUrl: p.receiptUrl 
      })),
      ...expenses.map(e => ({
        id: `exp-${e.id}`,
        type: 'EXPENSE',
        description: e.description,
        category: e.category,
        amount: e.amount,
        date: e.expenseDate,
        status: 'COMPLETED',
        receiptUrl: e.receiptUrl
      }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json(transactions);
  } catch (error) {
    console.error("Get Transactions Error:", error);
    res.status(500).json({ message: "İşlem geçmişi alınamadı." });
  }
};

// 3. YENİ GİDER EKLEME
const addExpense = async (req, res) => {
  const { category, description, amount, date } = req.body;
  const receiptUrl = req.file ? `/uploads/${req.file.filename}` : null;

  try {
    if (!category || !description || !amount) {
        return res.status(400).json({ message: "Zorunlu alanları doldurun." });
    }

    const newExpense = await prisma.expense.create({
      data: {
        category,
        description,
        amount: parseFloat(amount),
        expenseDate: date ? new Date(date) : new Date(),
        receiptUrl: receiptUrl
      }
    });

    res.status(201).json(newExpense);
  } catch (error) {
    console.error("Add Expense Error:", error);
    res.status(500).json({ message: "Gider kaydedilemedi." });
  }
};

// 4. ÖDEME/BORÇ KAYDETME
const recordPayment = async (req, res) => {
  const { residentName, amount, block, no, status, dueDate } = req.body;
  
  try {
    const user = await prisma.user.findFirst({
      where: { fullName: { equals: residentName, mode: 'insensitive' } }
    });

    const parsedDueDate = dueDate ? new Date(dueDate) : new Date();
    const paymentStatus = status === 'PENDING' ? 'PENDING' : 'PAID';
    const paymentDate = paymentStatus === 'PAID' ? new Date() : null;

    const newPayment = await prisma.payment.create({
      data: {
        amount: parseFloat(amount),
        dueDate: parsedDueDate,
        paymentDate: paymentDate,
        status: paymentStatus,
        userId: user ? user.id : null,
        notes: user ? null : `Manual: ${block}-${no}`
      }
    });

    res.status(201).json(newPayment);
  } catch (error) {
    console.error("Record Payment Error:", error);
    res.status(500).json({ message: "Ödeme kaydedilemedi." });
  }
};

// 5. HATIRLATMA GÖNDERME
const sendReminder = async (req, res) => {
  const { residentName, amount } = req.body;
  
  try {
    const user = await prisma.user.findFirst({
        where: { fullName: { equals: residentName, mode: 'insensitive' } }
    });

    if (!user) {
        return res.status(404).json({ message: "Kullanıcı bulunamadı." });
    }

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: "Payment Reminder ⚠️",
        message: `Dear ${user.fullName}, you have a pending payment of $${amount}. Please complete it before the due date.`,
        type: "warning"
      }
    });

    res.status(200).json({ message: "Hatırlatma başarıyla gönderildi!" });
  } catch (error) {
    console.error("Send Reminder Error:", error);
    res.status(500).json({ message: "Hatırlatma gönderilirken hata oluştu." });
  }
};

// 6. KİRACININ DEKONT YÜKLEMESİ (IN_REVIEW yapar)
const uploadReceipt = async (req, res) => {
  const { id } = req.params;
  const receiptUrl = req.file ? `/uploads/${req.file.filename}` : null;

  if (!receiptUrl) {
      return res.status(400).json({ message: "Lütfen geçerli bir dosya yükleyin." });
  }

  try {
    const updatedPayment = await prisma.payment.update({
      where: { id: parseInt(id) },
      data: {
        receiptUrl: receiptUrl,
        status: 'IN_REVIEW' 
      }
    });

    res.json({ message: "Dekont başarıyla yüklendi, onay bekleniyor.", payment: updatedPayment });
  } catch (error) {
    console.error("Upload Receipt Error:", error);
    res.status(500).json({ message: "Dekont yüklenirken bir hata oluştu." });
  }
};

// 7. YÖNETİCİNİN DEKONTU ONAYLAMASI VEYA REDDETMESİ
const approvePayment = async (req, res) => {
  const { id } = req.params;
  const { action } = req.body; 

  try {
    if (action === 'reject') {
      const rejectedPayment = await prisma.payment.update({
        where: { id: parseInt(id) },
        data: {
          status: 'PENDING',
          receiptUrl: null 
        }
      });
      return res.json({ message: "Ödeme reddedildi. Kiracı yeniden yüklemeli.", payment: rejectedPayment });
    }

    const approvedPayment = await prisma.payment.update({
      where: { id: parseInt(id) },
      data: {
        status: 'PAID',
        paymentDate: new Date()
      }
    });

    res.json({ message: "Ödeme başarıyla onaylandı!", payment: approvedPayment });
  } catch (error) {
    console.error("Approve Payment Error:", error);
    res.status(500).json({ message: "Onay işlemi sırasında bir hata oluştu." });
  }
};

module.exports = { 
    getFinanceSummary, 
    getTransactions, 
    addExpense, 
    recordPayment, 
    sendReminder,
    uploadReceipt,
    approvePayment
};