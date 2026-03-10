import nodemailer from "nodemailer"
import dotenv from "dotenv"

dotenv.config()

export async function sendEmail(to: string, subject: string, text: string, html?: string) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
    console.warn("SMTP_HOST or SMTP_USER not configured in .env. Skipping email sending.")
    throw new Error("SMTP not configured")
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    },
    connectionTimeout: 10000, // 10 segundos
    greetingTimeout: 10000,
    socketTimeout: 10000
  })

  try {
    const info = await transporter.sendMail({
      from: `"Sistema Escolar" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text,
      html
    })
    console.log("Message sent: %s", info.messageId)
    return info
  } catch (error) {
    console.error("Error sending email:", error)
    throw error
  }
}
