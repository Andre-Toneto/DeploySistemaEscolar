import { PrismaClient } from "@prisma/client"
import { createNotification, getUserIdsBySubRole } from "./notification.service"

const prisma = new PrismaClient()

// =============================
// REFERRALS
// =============================

export async function createReferral(io: any, data: any) {
  const referral = await prisma.student_referrals.create({
    data: {
      student_name: data.student_name,
      reason: data.reason,
      description: data.description,
      status: "aberto",
      created_by_id: data.created_by_id,
      created_by_name: data.created_by_name,
      assigned_to_id: null,
      assigned_to_name: "",
      finalized_by_name: "",
      course_name: data.course_name,
      class_name: data.class_name
    }
  })

  // Regras de notificação para NOVO encaminhamento:
  // - admin_secretaria recebe
  // - admin_fic recebe
  // - admin_geral recebe
  const secretariaIds = await getUserIdsBySubRole("admin_secretaria")
  const ficIds = await getUserIdsBySubRole("admin_fic")
  const geralIds = await getUserIdsBySubRole("admin_geral")
  const notifyIds = Array.from(new Set([...secretariaIds, ...ficIds, ...geralIds]))

  await createNotification(
    io,
    notifyIds,
    "Novo encaminhamento",
    `Novo encaminhamento de ${data.student_name} por ${data.created_by_name}`,
    "new_referral",
    referral.id,
    "referral"
  )

  return referral
}

export async function getAllReferrals(userId: string, role: string) {
  const roleLower = role.toLowerCase()
  
  if (roleLower === "admin") {
    return prisma.student_referrals.findMany({
      include: {
        student_referral_comments: true
      },
      orderBy: {
        created_at: "desc"
      }
    })
  }

  if (roleLower === "secretaria") {
    // Secretaria: todos abertos, os atribuídos a ele em andamento, e todos os finalizados
    return prisma.student_referrals.findMany({
      where: {
        OR: [
          { status: "aberto" },
          { AND: [{ status: "em andamento" }, { assigned_to_id: userId }] },
          { status: "finalizado" }
        ]
      },
      include: {
        student_referral_comments: true
      },
      orderBy: {
        created_at: "desc"
      }
    })
  }

  // FIC e Regular: apenas os seus
  return prisma.student_referrals.findMany({
    where: {
      created_by_id: userId
    },
    include: {
      student_referral_comments: true
    },
    orderBy: {
      created_at: "desc"
    }
  })
}

export async function getReferralById(id: string) {
  return prisma.student_referrals.findUnique({
    where: { id },
    include: {
      student_referral_comments: {
        orderBy: {
          created_at: "asc"
        }
      }
    }
  })
}

export async function updateReferral(io: any, id: string, data: any) {
  const oldReferral = await prisma.student_referrals.findUnique({ where: { id } })
  
  const updated = await prisma.student_referrals.update({
    where: { id },
    data: {
      reason: data.reason,
      description: data.description,
      status: data.status,
      assigned_to_id: data.assigned_to_id ?? null,
      assigned_to_name: data.assigned_to_name ?? null,
      updated_at: new Date()
    }
  })

  // Notificar mudança de status ou atribuição
  if (data.status !== oldReferral?.status || data.assigned_to_id !== oldReferral?.assigned_to_id) {
    const notifyIds: string[] = []

    // O usuário que criou sempre recebe
    notifyIds.push(updated.created_by_id)

    // O usuário que está atendendo (assigned_to) também recebe
    if (updated.assigned_to_id) {
      notifyIds.push(updated.assigned_to_id)
    }

    // Remover duplicatas e filtrar IDs nulos
    const finalNotifyIds = Array.from(new Set(notifyIds)).filter(id => !!id)

    await createNotification(
      io,
      finalNotifyIds,
      "Atualização de encaminhamento",
      `O status do encaminhamento (${updated.student_name}) foi alterado para ${updated.status}.`,
      "referral_update",
      updated.id,
      "referral"
    )
  }

  return updated
}

export async function finalizeReferral(io: any, id: string, data: any) {
  const referral = await prisma.student_referrals.update({
    where: { id },
    data: {
      status: "finalizado",
      finalized_by_id: data.finalized_by_id,
      finalized_by_name: data.finalized_by_name,
      finalized_at: new Date(),
      updated_at: new Date()
    }
  })

  // Regras de notificação para FINALIZAÇÃO:
  const notifyIds: string[] = []

  // - admin_fic recebe
  const ficIds = await getUserIdsBySubRole("admin_fic")
  notifyIds.push(...ficIds)

  // - admin_geral recebe
  const geralIds = await getUserIdsBySubRole("admin_geral")
  notifyIds.push(...geralIds)

  // - Criador recebe
  notifyIds.push(referral.created_by_id)

  // - Responsável recebe (se houver)
  if (referral.assigned_to_id) {
    notifyIds.push(referral.assigned_to_id)
  }

  const finalNotifyIds = Array.from(new Set(notifyIds)).filter(id => !!id)

  await createNotification(
    io,
    finalNotifyIds,
    "Encaminhamento Finalizado",
    `O encaminhamento (${referral.student_name}) foi finalizado por ${data.finalized_by_name}.`,
    "referral_finalized",
    referral.id,
    "referral"
  )

  return referral
}

export async function deleteReferral(id: string) {
  return prisma.student_referrals.delete({
    where: { id }
  })
}


// =============================
// COMMENTS
// =============================

export async function addComment(io: any, data: any) {
  const comment = await prisma.student_referral_comments.create({
    data: {
      referral_id: data.referral_id,
      author_id: data.author_id,
      author_name: data.author_name,
      comment: data.comment
    }
  })

  const referral = await prisma.student_referrals.findUnique({
    where: { id: data.referral_id }
  })

  if (referral) {
    // Notificar criador se o comentário for de outra pessoa
    if (referral.created_by_id !== data.author_id) {
      await createNotification(
        io,
        [referral.created_by_id],
        "Novo comentário",
        `${data.author_name} comentou no seu encaminhamento (${referral.student_name}).`,
        "referral_comment",
        referral.id,
        "referral"
      )
    }

    // Notificar o responsável se o comentário não for dele e se for diferente do criador
    if (referral.assigned_to_id && referral.assigned_to_id !== data.author_id && referral.assigned_to_id !== referral.created_by_id) {
       await createNotification(
        io,
        [referral.assigned_to_id],
        "Novo comentário",
        `${data.author_name} comentou no encaminhamento (${referral.student_name}) atribuído a você.`,
        "referral_comment",
        referral.id,
        "referral"
      )
    }
  }

  return comment
}

export async function deleteComment(id: string) {
  return prisma.student_referral_comments.delete({
    where: { id }
  })
}
