import { FastifyRequest, FastifyReply } from "fastify"
import * as referralService from "../services/studentReferral.service"

// =============================
// REFERRALS
// =============================

export async function create(request: FastifyRequest, reply: FastifyReply) {
  try {
    const user = (request as any).user
    const data = {
      ...request.body as any,
      created_by_id: user.id,
      created_by_name: user.name || (request.body as any).created_by_name
    }
    
    const referral = await referralService.createReferral((request.server as any).io, data)

        const io = (request.server as any).io
    io.emit("referral:changed")

    return reply.status(201).send(referral)
  } catch (error) {
    console.error(error)
    return reply.status(500).send({ message: "Erro ao criar encaminhamento" })
  }
}

export async function findAll(request: FastifyRequest, reply: FastifyReply) {
  const user = (request as any).user
  const referrals = await referralService.getAllReferrals(user.id, user.role)
  return reply.send(referrals)
}

export async function findOne(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as any
  const referral = await referralService.getReferralById(id)

  if (!referral) {
    return reply.status(404).send({ message: "Encaminhamento não encontrado" })
  }

  return reply.send(referral)
}

export async function update(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { id } = request.params as any
    const referral = await referralService.updateReferral((request.server as any).io, id, request.body)

        const io = (request.server as any).io
    io.emit("referral:changed")

    return reply.send(referral)
  } catch (error) {
    console.error(error)
    return reply.status(500).send({ message: "Erro ao atualizar encaminhamento" })
  }
}

export async function finalize(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { id } = request.params as any
    const user = (request as any).user
    const data = {
      ...request.body as any,
      finalized_by_id: user.id,
      finalized_by_name: user.name || (request.body as any).finalized_by_name
    }

    const referral = await referralService.finalizeReferral((request.server as any).io, id, data)

        const io = (request.server as any).io
    io.emit("referral:changed")

    return reply.send(referral)
  } catch (error) {
    console.error(error)
    return reply.status(500).send({ message: "Erro ao finalizar encaminhamento" })
  }
}

export async function remove(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as any
  await referralService.deleteReferral(id)

      const io = (request.server as any).io
    io.emit("referral:changed")

  return reply.status(204).send()
}


// =============================
// COMMENTS
// =============================

export async function addComment(request: FastifyRequest, reply: FastifyReply) {
  try {
    const user = (request as any).user
    const data = {
      ...request.body as any,
      author_id: user.id,
      author_name: user.name || (request.body as any).author_name
    }

    const comment = await referralService.addComment((request.server as any).io, data)

        const io = (request.server as any).io
    io.emit("referral:changed")

    return reply.status(201).send(comment)
  } catch (error) {
    console.error(error)
    return reply.status(500).send({ message: "Erro ao adicionar comentário" })
  }
}

export async function deleteComment(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as any
  await referralService.deleteComment(id)

      const io = (request.server as any).io
    io.emit("referral:changed")

  return reply.status(204).send()
}
