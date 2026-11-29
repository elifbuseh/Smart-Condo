// prisma/seed.js
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Veritabanı temizleniyor ve yeniden dolduruluyor...');

  // 1. Temizlik (Sıralama önemli: Önce child, sonra parent tablolar)
  await prisma.payment.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.ticketLog.deleteMany(); // Varsa
  await prisma.ticket.deleteMany();
  await prisma.user.deleteMany();
  await prisma.unit.deleteMany();

  // 2. Blok ve Daireleri Oluştur
  console.log('🏢 Daireler oluşturuluyor...');
  const units = [];
  const blocks = ['A', 'B', 'C'];
  
  for (const block of blocks) {
    for (let i = 1; i <= 10; i++) {
      const unit = await prisma.unit.create({
        data: {
          blockName: block,
          unitNumber: `${block}-${100 + i}`,
          floorNumber: 1
        }
      });
      units.push(unit);
    }
  }

  // 3. Kullanıcıları Oluştur
  console.log('👤 Sakinler oluşturuluyor...');
  const passwordHash = await bcrypt.hash('123456', 10);

  // Örnek Sakinler
  const usersData = [
    { name: 'Elif Kaya', email: 'elif@test.com', role: 'TENANT', status: 'ACTIVE' },
    { name: 'Harun Demir', email: 'harun@test.com', role: 'LANDLORD', status: 'ACTIVE' },
    { name: 'Pınar Özden', email: 'pinar@test.com', role: 'TENANT', status: 'PENDING' },
    { name: 'Sude Sani', email: 'sude@test.com', role: 'LANDLORD', status: 'BANNED' },
    { name: 'Belis Candan', email: 'belis@test.com', role: 'TENANT', status: 'ACTIVE' }
  ];

  const createdUsers = [];
  for (let i = 0; i < usersData.length; i++) {
    const user = await prisma.user.create({
      data: {
        fullName: usersData[i].name,
        email: usersData[i].email,
        passwordHash,
        role: usersData[i].role,
        status: usersData[i].status,
        unitId: units[i].id,
        avatarUrl: `https://i.pravatar.cc/150?u=${i}`
      }
    });
    createdUsers.push(user);
  }

  // 4. Ödemeleri (Payments - Gelir) Oluştur
  console.log('💰 Ödemeler ekleniyor...');
  // Her kullanıcı için rastgele ödemeler
  for (const user of createdUsers) {
    // 1. Ödenmiş Aidat
    await prisma.payment.create({
      data: {
        userId: user.id,
        unitId: user.unitId,
        amount: 450.00,
        dueDate: new Date('2026-01-01'),
        paymentDate: new Date('2026-01-05'),
        status: 'PAID',
        notes: 'January Dues'
      }
    });

    // 2. Bekleyen (Pending) Aidat - Borçlu görünsün diye
    if (user.fullName === 'Elif Kaya' || user.fullName === 'Belis Candan') {
      await prisma.payment.create({
        data: {
          userId: user.id,
          unitId: user.unitId,
          amount: 450.00,
          dueDate: new Date('2026-01-01'),
          status: 'PENDING',
          notes: 'January Dues'
        }
      });
    }
  }

  // 5. Harcamaları (Expenses - Gider) Oluştur
  console.log('💸 Harcamalar ekleniyor...');
  await prisma.expense.createMany({
    data: [
      { category: 'Maintenance', description: 'Elevator Repair (Block A)', amount: 1200.50, expenseDate: new Date('2025-10-10') },
      { category: 'Utilities', description: 'Common Area Electricity', amount: 3450.00, expenseDate: new Date('2025-10-15') },
      { category: 'Gardening', description: 'Monthly Landscape Service', amount: 800.00, expenseDate: new Date('2025-10-20') },
      { category: 'Staff', description: 'Security Personnel Salary', amount: 5000.00, expenseDate: new Date('2025-10-25') },
      { category: 'Maintenance', description: 'Pool Cleaning Chemicals', amount: 350.25, expenseDate: new Date('2025-10-28') }
    ]
  });

  console.log('✅ Seeding tamamlandı! Veritabanı hazır.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });