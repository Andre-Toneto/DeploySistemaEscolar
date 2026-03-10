import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export async function createClass(data: any) {
  return prisma.classes.create({
    data: {
      class_name: data.class_name,
      course_id: data.course_id,
      number_students: data.number_students ?? 0,
      archived: data.archived ?? 0,
      upgrade_by_id: data.upgrade_by_id ?? null
    }
  })
}

export async function getAllClasses(courseId?: string) {
  const where: any = {}
  if (courseId) {
    where.course_id = courseId
  }

  return prisma.classes.findMany({
    where,
    include: {
      courses: true,
      classes: true,
      other_classes: true
    },
    orderBy: {
      created_at: "desc"
    }
  })
}

export async function getClassById(id: string) {
  return prisma.classes.findUnique({
    where: { id },
    include: {
      courses: true,
      classes: true,
      other_classes: true
    }
  })
}

export async function updateClass(id: string, data: any) {
  return prisma.classes.update({
    where: { id },
    data: {
      class_name: data.class_name,
      course_id: data.course_id,
      number_students: data.number_students,
      archived: data.archived,
      upgrade_by_id: data.upgrade_by_id ?? null
    }
  })
}

export async function archiveClass(id: string) {
  const turma = await prisma.classes.findUnique({
    where: { id }
  })

  if (!turma) throw new Error("Turma não encontrada")

  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const year = now.getFullYear()
  const suffix = ` (${month}/${year})`

  // New name: original name + suffix (MM/YYYY)
  const newName = turma.class_name.includes(suffix) ? turma.class_name : `${turma.class_name}${suffix}`

  return prisma.classes.update({
    where: { id },
    data: {
      class_name: newName,
      archived: 1,
      data_archived: now
    }
  })
}

export async function deleteClass(id: string) {
  return prisma.classes.delete({
    where: { id }
  })
}
