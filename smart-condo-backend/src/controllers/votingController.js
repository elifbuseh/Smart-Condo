// src/controllers/votingController.js
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const statusMap = { 'Active': 'ACTIVE', 'Closed': 'CLOSED', 'Draft': 'DRAFT' };
const reverseStatusMap = { 'ACTIVE': 'Active', 'CLOSED': 'Closed', 'DRAFT': 'Draft' };

// 1. Tüm Anketleri Getir
const getPolls = async (req, res) => {
  try {
    const polls = await prisma.poll.findMany({
      include: {
        votes: {
          include: { user: { select: { fullName: true } } },
          orderBy: { createdAt: 'desc' }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // Toplam kiracı/ev sahibi sayısını bul (Katılım oranı hesabı için)
    const totalUsers = await prisma.user.count({
      where: { role: { in: ['TENANT', 'LANDLORD'] } }
    });

    const formattedPolls = polls.map(poll => {
      const yesCount = poll.votes.filter(v => v.choice === 'yes').length;
      const noCount = poll.votes.filter(v => v.choice === 'no').length;
      const totalVotes = yesCount + noCount;
      
      // Katılım oranı hesaplama
      const participation = totalUsers > 0 ? Math.round((totalVotes / totalUsers) * 100) : 0;

      return {
        id: poll.id,
        title: poll.title,
        description: poll.description,
        endDate: poll.endDate,
        quorum: poll.quorum,
        status: reverseStatusMap[poll.status],
        yesCount,
        noCount,
        participation,
        votes: poll.votes.map(v => ({
          userId: v.userId,
          user: v.user.fullName,
          vote: v.choice,
          time: new Date(v.createdAt).toLocaleString()
        }))
      };
    });

    res.json(formattedPolls);
  } catch (error) {
    console.error("Get Polls Error:", error);
    res.status(500).json({ message: "Anketler alınamadı." });
  }
};

// 2. Yeni Anket Oluştur
const createPoll = async (req, res) => {
  const { title, description, endDate, quorum } = req.body;
  try {
    const poll = await prisma.poll.create({
      data: {
        title,
        description,
        endDate,
        quorum: quorum || 50,
        status: 'ACTIVE'
      }
    });
    res.status(201).json(poll);
  } catch (error) {
    console.error("Create Poll Error:", error);
    res.status(500).json({ message: "Anket oluşturulamadı." });
  }
};

// 3. Anket Durumunu Güncelle (Active/Closed/Draft)
const updatePollStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    const poll = await prisma.poll.update({
      where: { id: parseInt(id) },
      data: { status: statusMap[status] || 'ACTIVE' }
    });
    res.json(poll);
  } catch (error) {
    console.error("Update Poll Error:", error);
    res.status(500).json({ message: "Anket güncellenemedi." });
  }
};

// 4. Anketi Sil
const deletePoll = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.poll.delete({ where: { id: parseInt(id) } });
    res.json({ message: "Anket silindi." });
  } catch (error) {
    console.error("Delete Poll Error:", error);
    res.status(500).json({ message: "Anket silinemedi." });
  }
};

// 5. Oy Kullan (Yes/No)
const votePoll = async (req, res) => {
  const { id } = req.params;
  const { vote } = req.body; 
  const userId = req.user.id; // Giriş yapan kişi

  try {
    // Kullanıcı daha önce oy vermiş mi kontrolü
    const existingVote = await prisma.vote.findUnique({
      where: { pollId_userId: { pollId: parseInt(id), userId: userId } }
    });

    if (existingVote) {
      return res.status(400).json({ message: "You have already voted on this poll." });
    }

    const newVote = await prisma.vote.create({
      data: {
        choice: vote,
        pollId: parseInt(id),
        userId: userId
      }
    });

    res.status(201).json(newVote);
  } catch (error) {
    console.error("Vote Error:", error);
    res.status(500).json({ message: "Oy kaydedilemedi." });
  }
};

module.exports = { getPolls, createPoll, updatePollStatus, deletePoll, votePoll };