import { FastifyRequest, FastifyReply } from "fastify"
import * as calendarService from "../services/schoolCalendar.service"

export async function findActive(request: FastifyRequest, reply: FastifyReply) {
  try {
    const calendar = await calendarService.getActiveCalendar()
    return reply.send(calendar || null)
  } catch (error) {
    console.error("[Calendar] Erro fatal em findActive:", error)
    return reply.status(500).send({
      message: "Erro ao buscar calendário ativo",
      details: error instanceof Error ? error.message : String(error)
    })
  }
}

export async function upload(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { name, base64_content } = request.body as any
    if (!base64_content) {
      return reply.status(400).send({ message: "Nenhum conteúdo enviado" })
    }

    console.log(`[Calendar] Tentando salvar: ${name}, tamanho: ${base64_content.length} bytes`)

    // Salvar no banco (Base64)
    const calendar = await calendarService.createCalendar({
      name: name || "Calendário Escolar",
      file_path: base64_content,
      is_active: 1
    })

    const io = (request.server as any).io
    io.emit("calendar:changed")

    return reply.status(201).send(calendar)
  } catch (error) {
    console.error("[Calendar] Erro ao salvar no banco:", error)
    return reply.status(500).send({
      message: "Erro ao salvar calendário",
      details: error instanceof Error ? error.message : "Erro desconhecido"
    })
  }
}

export async function findAll(request: FastifyRequest, reply: FastifyReply) {
  try {
    const calendars = await calendarService.getAllCalendars()
    return reply.send(calendars)
  } catch (error) {
    console.error(error)
    return reply.status(500).send({ message: "Erro ao buscar calendários" })
  }
}

export async function remove(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { id } = request.params as any
    await calendarService.deleteCalendar(id)
    return reply.status(204).send()
  } catch (error) {
    console.error(error)
    return reply.status(500).send({ message: "Erro ao excluir calendário" })
  }
}
