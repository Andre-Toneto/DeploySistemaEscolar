import { FastifyInstance } from "fastify"
import { Server } from "socket.io"

declare module "fastify" {
  interface FastifyInstance {
    authenticate: any
    authorizeAdmin: any
    io: Server
  }
}
