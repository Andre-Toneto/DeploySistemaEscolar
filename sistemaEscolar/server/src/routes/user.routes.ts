import { FastifyInstance } from "fastify"
import {
  login,
  register,
  list,
  update,
  remove,
  forgotPassword,
  changePassword,
  getBirthdays
} from "../controllers/user.controller"

export async function userRoutes(app: FastifyInstance) {

  // rota pública
  app.post("/login", login)
  app.post("/forgot-password", forgotPassword)
  app.get("/birthdays", getBirthdays)

  // rotas protegidas
  app.post("/register", {
    preHandler: [(app as any).authenticate]
  }, register)

  app.patch("/change-password", {
    preHandler: [(app as any).authenticate]
  }, changePassword)

  app.get("/", {
    preHandler: [(app as any).authenticate]
  }, list)

  app.put("/:id", {
    preHandler: [(app as any).authenticate]
  }, update)

  app.delete("/:id", {
    preHandler: [(app as any).authenticate]
  }, remove)
}
