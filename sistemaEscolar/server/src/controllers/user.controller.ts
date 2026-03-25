import { FastifyRequest, FastifyReply } from "fastify"
import { PrismaClient } from "@prisma/client"
const prisma = new PrismaClient()
import {
  authenticate,
  createUser,
  getUsers,
  updateUser,
  deleteUser,
  findUserByEmail,
  changePassword as changeUserPassword,
  getMonthlyBirthdays
} from "../services/user.service"
import { checkAndNotifyBirthdays } from "../services/notification.service"
import { sendEmail } from "../services/email.service"
import bcrypt from "bcrypt"

export async function login(request: FastifyRequest, reply: FastifyReply) {
  const { nif, password } = request.body as any

  const user = await authenticate(nif, password)

  const token = await (reply as any).jwtSign({
    id: user.id,
    name: user.name,
    role: user.role,
    sub_role: user.sub_role
  })

  // Verificar e notificar aniversários do dia ao logar
  // O primeiro usuário que logar no dia dispara as notificações para todos
  checkAndNotifyBirthdays((request.server as any).io).catch(err => console.error("Erro ao verificar aniversários:", err))

  return reply.send({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      sub_role: user.sub_role,
      nif: user.nif,
      birthDate: user.birthDate
    }
  })
}

export async function register(request: FastifyRequest, reply: FastifyReply) {
  const body = request.body as any
  const requesterUser = (request as any).user

  // Validar permissão: admin_secretaria só pode criar usuários do tipo 'secretaria'
  if (requesterUser?.sub_role === 'admin_secretaria' && body.role !== 'secretaria') {
    return reply.status(403).send({ message: 'Admin Secretaria só pode criar usuários do tipo Secretaria' })
  }

  // Se admin_secretaria, forçar role para 'secretaria'
  if (requesterUser?.sub_role === 'admin_secretaria') {
    body.role = 'secretaria'
    body.sub_role = null
  }

  const user = await createUser(body)
  const io = (request.server as any).io
  io.emit("user:changed")

  return reply.status(201).send(user)
}

export async function list(request: FastifyRequest, reply: FastifyReply) {
  const users = await getUsers()
  const requesterUser = (request as any).user

  // Se admin_secretaria, filtrar apenas usuários do tipo 'secretaria'
  if (requesterUser?.sub_role === 'admin_secretaria') {
    return reply.send(users.filter((u: any) => u.role === 'secretaria'))
  }

  return reply.send(users)
}

export async function update(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as any
  const body = request.body as any
  const requesterUser = (request as any).user

  // Buscar usuário a ser atualizado
  const targetUser = await prisma.users.findUnique({ where: { id } })
  if (!targetUser) {
    return reply.status(404).send({ message: 'Usuário não encontrado' })
  }

  // Validar permissão: admin_secretaria só pode editar usuários do tipo 'secretaria'
  if (requesterUser?.sub_role === 'admin_secretaria' && targetUser.role !== 'secretaria') {
    return reply.status(403).send({ message: 'Admin Secretaria só pode editar usuários do tipo Secretaria' })
  }

  // Se admin_secretaria, não permitir mudança de role ou sub_role
  if (requesterUser?.sub_role === 'admin_secretaria') {
    body.role = 'secretaria'
    body.sub_role = null
  }

  const user = await updateUser(id, body)
  const io = (request.server as any).io
  io.emit("user:changed")

  return reply.send(user)
}

export async function remove(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as any
  const requesterUser = (request as any).user

  // Buscar usuário a ser deletado
  const targetUser = await prisma.users.findUnique({ where: { id } })
  if (!targetUser) {
    return reply.status(404).send({ message: 'Usuário não encontrado' })
  }

  // Validar permissão: admin_secretaria só pode deletar usuários do tipo 'secretaria'
  if (requesterUser?.sub_role === 'admin_secretaria' && targetUser.role !== 'secretaria') {
    return reply.status(403).send({ message: 'Admin Secretaria só pode deletar usuários do tipo Secretaria' })
  }

  await deleteUser(id)
  const io = (request.server as any).io
  io.emit("user:changed")

  return reply.status(204).send()
}

export async function forgotPassword(request: FastifyRequest, reply: FastifyReply) {
  const { email } = request.body as any

  const user = await findUserByEmail(email)

  if (!user) {
    // Para segurança, não revelamos se o email existe ou não, mas aqui como é um sistema interno, podemos ser mais diretos ou manter o padrão de segurança.
    // Vamos retornar erro 404 para ser claro no desenvolvimento.
    return reply.status(404).send({ message: "Usuário não encontrado com este e-mail" })
  }

  // Gerar senha provisória de 8 caracteres
  const tempPassword = Math.random().toString(36).slice(-8)

  await changeUserPassword(user.id, tempPassword)

  // Enviar e-mail
  try {
    await sendEmail(
      user.email,
      "Recuperação de Senha - Sistema Escolar",
      `Olá ${user.name},\n\nSua senha foi redefinida. Sua nova senha provisória é: ${tempPassword}\n\nPor favor, altere sua senha após o login.`,
      `<p>Olá <strong>${user.name}</strong>,</p><p>Sua senha foi redefinida. Sua nova senha provisória é: <strong style="font-size: 1.2em; color: #d32f2f;">${tempPassword}</strong></p><p>Por favor, altere sua senha após o login.</p>`
    )
  } catch (error) {
    console.error("Erro ao enviar email de recuperação:", error)
    return reply.status(500).send({
      message: "Erro ao enviar e-mail de recuperação. Verifique as configurações de SMTP."
    })
  }

  return reply.send({ message: "Uma nova senha provisória foi enviada para o seu e-mail." })
}

export async function changePassword(request: FastifyRequest, reply: FastifyReply) {
  const { currentPassword, newPassword } = request.body as any
  const userId = (request as any).user.id

  const user = await prisma.users.findUnique({ where: { id: userId } })

  if (!user) {
    return reply.status(404).send({ message: "Usuário não encontrado" })
  }

  const passwordMatch = await bcrypt.compare(currentPassword, user.password)

  if (!passwordMatch) {
    return reply.status(400).send({ message: "Senha atual incorreta" })
  }

  await changeUserPassword(userId, newPassword)

  return reply.send({ message: "Senha alterada com sucesso!" })
}

export async function getBirthdays(request: FastifyRequest, reply: FastifyReply) {
  const birthdays = await getMonthlyBirthdays()
  return reply.send(birthdays)
}
