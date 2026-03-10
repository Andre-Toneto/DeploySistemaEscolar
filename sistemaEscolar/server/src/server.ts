import Fastify from "fastify"
import cors from "@fastify/cors"
import jwt from "@fastify/jwt"
import dotenv from "dotenv"

import { Server } from "socket.io"

import { userRoutes } from "./routes/user.routes"
import { studentRoutes } from "./routes/student.routes"
import { classRoutes } from "./routes/class.routes"
import { courseRoutes } from "./routes/course.routes"
import { occurrenceRoutes } from "./routes/occurrence.routes"
import { reserveClassroomRoutes } from "./routes/reserveClassroom.routes"
import { classroomRoutes } from "./routes/classroom.routes"
import { studentReferralRoutes } from "./routes/studentReferral.routes"
import { notificationRoutes } from "./routes/notification.routes"
import { schoolCalendarRoutes } from "./routes/schoolCalendar.routes"

dotenv.config()

const app = Fastify({
  bodyLimit: 52428800 // 50MB
})

app.setErrorHandler((error: any, request, reply) => {
  console.error("Fastify Error:", error)
  reply.status(error.statusCode || 500).send({
    message: error.message || "Internal Server Error",
    details: process.env.NODE_ENV === "development" ? error.stack : undefined
  })
})

app.register(cors, {
  origin: true, // Permitir qualquer origem para evitar problemas de CORS no ambiente de desenvolvimento
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
})

app.register(jwt, {
  secret: process.env.JWT_SECRET as string
})

app.decorate("authenticate", async function (request: any, reply: any) {
  try {
    await request.jwtVerify()
  } catch (err) {
    reply.code(401).send({ message: "Unauthorized" })
  }
})

// 👉 Register routes
app.register(userRoutes, { prefix: "/users" })
app.register(studentRoutes)
app.register(classRoutes)
app.register(courseRoutes)
app.register(occurrenceRoutes)
app.register(reserveClassroomRoutes)
app.register(classroomRoutes)
app.register(studentReferralRoutes)
app.register(notificationRoutes)
app.register(schoolCalendarRoutes)

// 👉 Setup socket.io after routes and before starting
const io = new Server(app.server, {
  cors: {
    origin: "*", // Permitir todas as origens para socket.io
    credentials: true
  }
})

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth.token
    if (!token) return next(new Error("Token não fornecido"))
    const decoded = await app.jwt.verify(token)
    socket.data.user = decoded
    next()
  } catch {
    next(new Error("Não autorizado"))
  }
})

io.on("connection", (socket) => {
  const user = socket.data.user
  socket.join(`user:${user.id}`)
  socket.on("disconnect", () => {
    console.log("Usuário desconectado:", user.id)
  })
})

app.decorate("io", io)

app.listen({
  port: 3000,
  host: "0.0.0.0"
}, (err) => {
  if (err) throw err
  console.log("🚀 Server running http://localhost:3000")
})
