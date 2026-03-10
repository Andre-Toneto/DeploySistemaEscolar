import { PrismaClient } from "@prisma/client"
const prisma = new PrismaClient()

// =====================
// CRUD e helpers
// =====================

export async function getUserNotifications(userId: string) {
  return prisma.notifications.findMany({
    where: { user_id: userId },
    orderBy: { created_at: "desc" }
  })
}

export async function getUnreadCount(userId: string) {
  return prisma.notifications.count({
    where: { user_id: userId, read: false }
  })
}

export async function markAsRead(id: string) {
  return prisma.notifications.update({
    where: { id },
    data: { read: true }
  })
}

export async function markAllAsRead(userId: string) {
  return prisma.notifications.updateMany({
    where: { user_id: userId, read: false },
    data: { read: true }
  })
}

// =====================
// Helper para criar notificações
// =====================

// Pega usuários por role
export async function getUserIdsByRole(role: string): Promise<string[]> {
  const users = await prisma.users.findMany({
    where: { role },
    select: { id: true }
  })
  return users.map(u => u.id)
}

// Pega usuários por sub_role
export async function getUserIdsBySubRole(sub_role: string): Promise<string[]> {
  const users = await prisma.users.findMany({
    where: { sub_role },
    select: { id: true }
  })
  return users.map(u => u.id)
}

export async function createNotification(
  io: any,
  userIds: string[],
  title: string,
  message: string,
  type: string,
  entity_id?: string,
  entity_type?: string
) {
  if (userIds.length === 0) return { count: 0 }

  const notifications = userIds.map(user_id => ({
    user_id,
    title,
    message,
    type,
    entity_id,
    entity_type
  }))

  const created = await prisma.notifications.createMany({ data: notifications })

  userIds.forEach(user_id => {
    io.to(`user:${user_id}`).emit("notification:new", {
      title,
      message,
      type,
      entity_id,
      entity_type
    })
  })

  return created
}

// =====================
// Notificação de Aniversário
// =====================

export async function checkAndNotifyBirthdays(io: any) {
  const today = new Date()
  const day = today.getDate()
  const month = today.getMonth() + 1 // 1-12

  // Buscar aniversariantes de hoje
  const usersWithBirthday = await prisma.users.findMany({
    where: {
      birthDate: {
        not: null
      },
      isActive: true
    },
    select: {
      id: true,
      name: true,
      birthDate: true
    }
  })

  const birthdaysToday = usersWithBirthday.filter(user => {
    const bDate = new Date(user.birthDate!)
    // Usar UTC para evitar problemas de fuso horário com @db.Date do Prisma
    return bDate.getUTCDate() === day && (bDate.getUTCMonth() + 1) === month
  })

  if (birthdaysToday.length === 0) return

  // Pegar todos os IDs de usuários para notificar
  const allUsers = await prisma.users.findMany({
    where: { isActive: true },
    select: { id: true }
  })
  const allUserIds = allUsers.map(u => u.id)

  for (const birthdayPerson of birthdaysToday) {
    // Verificar se já notificamos sobre este aniversário HOJE
    const startOfDay = new Date()
    startOfDay.setHours(0, 0, 0, 0)

    const alreadyNotified = await prisma.notifications.findFirst({
      where: {
        type: "birthday",
        entity_id: birthdayPerson.id,
        created_at: {
          gte: startOfDay
        }
      }
    })

    if (!alreadyNotified) {
      await createNotification(
        io,
        allUserIds,
        "Aniversariante do Dia! 🎂",
        `Hoje é o aniversário de ${birthdayPerson.name}! Parabéns! ✨`,
        "birthday",
        birthdayPerson.id,
        "user"
      )
    }
  }
}
