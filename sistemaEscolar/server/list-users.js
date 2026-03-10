const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  try {
    const users = await prisma.users.findMany({
      select: { id: true, nif: true, name: true, email: true },
      orderBy: { id: 'asc' }
    });
    console.table(users);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
})();
