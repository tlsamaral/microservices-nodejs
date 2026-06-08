import { fastify } from 'fastify'
import { fastifyCors } from '@fastify/cors'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { schema } from '../db/schema/index.ts'
import { db } from '../db/client.ts'

export function buildApp() {
  const app = fastify({ logger: true }).withTypeProvider<ZodTypeProvider>()

  app.setSerializerCompiler(serializerCompiler)
  app.setValidatorCompiler(validatorCompiler)
  app.register(fastifyCors, { origin: '*' })

  app.get('/health', () => {
    return { status: 'ok', service: 'invoices' }
  })

  app.get('/invoices', async () => {
    return db.select().from(schema.invoices)
  })

  app.get('/invoices/:orderId', {
    schema: {
      params: z.object({ orderId: z.string().uuid() }),
    },
  }, async (request, reply) => {
    const [invoice] = await db
      .select()
      .from(schema.invoices)
      .where(eq(schema.invoices.orderId, request.params.orderId))

    if (!invoice) {
      return reply.status(404).send({ message: 'Invoice not found' })
    }

    return invoice
  })

  return app
}
