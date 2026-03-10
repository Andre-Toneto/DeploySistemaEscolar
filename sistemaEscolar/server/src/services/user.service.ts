import { PrismaClient } from "@prisma/client"
import bcrypt from "bcrypt"

const prisma = new PrismaClient()

export async function authenticate(nif: string, password: string) {
  const user = await prisma.users.findUnique({
    where: { nif }
  })

  if (!user || !user.isActive) {
    throw new Error("Invalid credentials")
  }

  const passwordMatch = await bcrypt.compare(password, user.password)

  if (!passwordMatch) {
    throw new Error("Invalid credentials")
  }

  return user
}

export async function createUser(data: any) {
  const hashedPassword = await bcrypt.hash(data.password, 10)

  // Normalizar NIF e Email (vazio para null) para evitar conflitos de restrição única
  const nif = data.nif && data.nif.trim() !== "" ? data.nif.trim() : null
  const email = data.email && data.email.trim() !== "" ? data.email.trim() : data.email

  // Garantir que birthDate seja um objeto Date se vier como string
  let birthDate = null
  if (data.birthDate) {
    const parsedDate = new Date(data.birthDate)
    if (!isNaN(parsedDate.getTime())) {
      birthDate = parsedDate
    }
  }

  // Prepara o objeto de criação removendo campos que não pertencem ao modelo
  // ou que serão sobrescritos
  const { passwordConfirm, ...userData } = data

  return prisma.users.create({
    data: {
      ...userData,
      nif,
      email,
      password: hashedPassword,
      birthDate
    }
  })
}

export async function getUsers() {
  return prisma.users.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      sub_role: true,
      birthDate: true,
      nif: true,
      isActive: true
    }
  })
}

export async function updateUser(id: string, data: any) {
  const updateData: any = {
    name: data.name,
    email: data.email?.trim() || data.email,
    nif: data.nif && data.nif.trim() !== "" ? data.nif.trim() : null,
    role: data.role,
    sub_role: data.sub_role,
    updatedAt: new Date()
  }

  // Normalizar birthDate para objeto Date
  if (data.birthDate) {
    const parsedDate = new Date(data.birthDate)
    if (!isNaN(parsedDate.getTime())) {
      updateData.birthDate = parsedDate
    }
  } else if (data.birthDate === null) {
    updateData.birthDate = null
  }

  // 🔥 Se enviou senha, criptografa
  if (data.password && data.password.trim() !== "") {
    const hashedPassword = await bcrypt.hash(data.password, 10)
    updateData.password = hashedPassword
  }

  const user = await prisma.users.update({
    where: { id },
    data: updateData
  })

  return user
}

export async function deleteUser(id: string) {
  return prisma.users.update({
    where: { id },
    data: { isActive: false }
  })
}

export async function findUserByEmail(email: string) {
  return prisma.users.findUnique({
    where: { email }
  })
}

export async function changePassword(id: string, newPassword: string) {
  const hashedPassword = await bcrypt.hash(newPassword, 10)
  return prisma.users.update({
    where: { id },
    data: { password: hashedPassword }
  })
}

export async function getMonthlyBirthdays() {
  const users = await prisma.users.findMany({
    where: {
      birthDate: { not: null },
      isActive: true
    },
    select: {
      id: true,
      name: true,
      email: true,
      birthDate: true
    }
  })

  const currentMonth = new Date().getMonth() + 1

  return users.filter(user => {
    const bDate = new Date(user.birthDate!)
    return (bDate.getUTCMonth() + 1) === currentMonth
  }).sort((a, b) => {
    const dayA = new Date(a.birthDate!).getUTCDate()
    const dayB = new Date(b.birthDate!).getUTCDate()
    return dayA - dayB
  })
}
