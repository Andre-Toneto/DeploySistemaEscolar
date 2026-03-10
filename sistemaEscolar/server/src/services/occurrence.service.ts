import { PrismaClient } from "@prisma/client"
import { createNotification, getUserIdsBySubRole } from "./notification.service"

const prisma = new PrismaClient()

export async function createOccurrence(io: any, data: any) {
  const occurrence = await prisma.occurrences.create({
    data: {
      student_id: data.student_id ?? null,
      user_id: data.user_id ?? null,
      user_name: data.user_name ?? null,
      date: new Date(data.date),
      description: data.description ?? null,
      type: data.type ?? null,
    }
  })

  // Buscar nome do aluno para a notificação
  let studentName = "aluno"
  if (data.student_id) {
    const student = await prisma.students.findUnique({
      where: { id: data.student_id },
      select: { name: true }
    })
    if (student) studentName = student.name
  }

  // Notificar admins pedagógicos e gerais sobre nova ocorrência
  const pedagogicoIds = await getUserIdsBySubRole("admin_pedagogico")
  const geralIds = await getUserIdsBySubRole("admin_geral")
  const notifyIds = Array.from(new Set([...pedagogicoIds, ...geralIds]))

  await createNotification(
    io,
    notifyIds,
    "Nova Ocorrência",
    `Nova ocorrência registrada para ${studentName} por ${data.user_name}`,
    "new_occurrence",
    data.student_id, // Passar ID do aluno para navegação direta
    "occurrence"
  )

  return occurrence
}

export async function getAllOccurrences() {
  return prisma.occurrences.findMany({
    include: {
      students: true,
      users: true
    },
    orderBy: {
      created_at: "desc"
    }
  })
}

export async function getOccurrenceById(id: string) {
  return prisma.occurrences.findUnique({
    where: { id },
    include: {
      students: true,
      users: true
    }
  })
}

export async function updateOccurrence(id: string, data: any) {
  return prisma.occurrences.update({
    where: { id },
    data: {
      student_id: data.student_id ?? undefined,
      user_id: data.user_id ?? undefined,
      user_name: data.user_name ?? undefined,
      date: data.date ? new Date(data.date) : undefined,
      description: data.description ?? undefined,
      type: data.type ?? undefined,
      updated_at: new Date()
    }
  })
}

export async function deleteOccurrence(id: string) {
  return prisma.occurrences.delete({
    where: { id }
  })
}
