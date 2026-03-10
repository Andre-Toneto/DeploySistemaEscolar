import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

// Auto-healing: Ensure table and column types
async function ensureTableStructure() {
  try {
    // 1. Check if table exists, if not create it
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS school_calendars (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(100),
        file_path TEXT,
        is_active INTEGER DEFAULT 1,
        created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now()
      );
    `);

    // 2. Ensure file_path is TEXT (in case VarChar(255) already existed)
    await prisma.$executeRawUnsafe(`
      ALTER TABLE school_calendars ALTER COLUMN file_path TYPE TEXT;
    `).catch(() => {}); // Ignore error if already TEXT
    
  } catch (err) {
    console.error("[Calendar Service] Erro ao garantir estrutura da tabela:", err);
  }
}

export async function getActiveCalendar() {
  await ensureTableStructure();

  const model = (prisma as any).school_calendars;
  if (model) {
    try {
      return await model.findFirst({
        where: { is_active: 1 },
        orderBy: { created_at: "desc" }
      });
    } catch (err) {
      console.warn("[Calendar Service] Erro ao usar Prisma Client para buscar, tentando RAW:", err);
    }
  }

  const results = await prisma.$queryRawUnsafe(`
    SELECT * FROM school_calendars
    WHERE is_active = 1
    ORDER BY created_at DESC
    LIMIT 1;
  `);
  return Array.isArray(results) ? results[0] : null;
}

export async function createCalendar(data: any) {
  await ensureTableStructure();

  // Desativar calendários anteriores se este for ativo
  if (data.is_active === 1) {
    await prisma.$executeRawUnsafe(`
      UPDATE school_calendars SET is_active = 0 WHERE is_active = 1;
    `);
  }

  const model = (prisma as any).school_calendars;
  if (model) {
    try {
      return await model.create({
        data: {
          name: data.name,
          file_path: data.file_path,
          is_active: data.is_active ?? 1
        }
      });
    } catch (err) {
      console.warn("[Calendar Service] Erro ao usar Prisma Client para criar, tentando RAW:", err);
    }
  }

  const results = await prisma.$queryRawUnsafe(`
    INSERT INTO school_calendars (name, file_path, is_active)
    VALUES ($1, $2, $3)
    RETURNING *;
  `, data.name, data.file_path, data.is_active ?? 1);
  return Array.isArray(results) ? results[0] : null;
}

export async function getAllCalendars() {
  await ensureTableStructure();

  const model = (prisma as any).school_calendars;
  if (model) {
    try {
      return await model.findMany({
        orderBy: { created_at: "desc" }
      });
    } catch (err) {
      console.warn("[Calendar Service] Erro ao usar Prisma Client para buscar tudo, tentando RAW:", err);
    }
  }

  return await prisma.$queryRawUnsafe(`SELECT * FROM school_calendars ORDER BY created_at DESC;`) as any[];
}

export async function deleteCalendar(id: string) {
  await ensureTableStructure();

  const model = (prisma as any).school_calendars;
  if (model) {
    try {
      return await model.delete({
        where: { id }
      });
    } catch (err) {
      console.warn("[Calendar Service] Erro ao usar Prisma Client para deletar, tentando RAW:", err);
    }
  }

  return await prisma.$executeRawUnsafe(`DELETE FROM school_calendars WHERE id = $1;`, id);
}
