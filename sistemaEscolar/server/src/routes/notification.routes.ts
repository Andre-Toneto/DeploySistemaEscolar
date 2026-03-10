import { FastifyInstance } from "fastify"
import * as controller from "../controllers/notification.controller"

export async function notificationRoutes(app: FastifyInstance) {
  app.get("/notifications", { preHandler: [(app as any).authenticate] }, controller.getAll)
  app.put("/notifications/:id/read", { preHandler: [(app as any).authenticate] }, controller.markAsRead)
  app.put("/notifications/read-all", { preHandler: [(app as any).authenticate] }, controller.markAllAsRead)
  app.get("/notifications/unread-count", { preHandler: [(app as any).authenticate] }, controller.getUnreadCount)
}
