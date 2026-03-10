const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  try {
    const users = await prisma.users.findMany();
    users.forEach(u => {
        console.log(`ID: ${u.id}, NIF: [${u.nif}], Name: ${u.name}`);
    });
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
})();
