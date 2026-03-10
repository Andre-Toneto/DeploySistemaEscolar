import { FastifyInstance } from "fastify"
import * as controller from "../controllers/schoolCalendar.controller"

export async function schoolCalendarRoutes(app: FastifyInstance) {
  // Rota pública para visualizar o calendário ativo
  app.get("/school-calendars/active", controller.findActive)

  // Rotas restritas para administradores
  app.post("/school-calendars/upload", { 
    preHandler: [(app as any).authenticate] 
  }, controller.upload)

  app.get("/school-calendars", { 
    preHandler: [(app as any).authenticate] 
  }, controller.findAll)

  app.delete("/school-calendars/:id", { 
    preHandler: [(app as any).authenticate] 
  }, controller.remove)
}
