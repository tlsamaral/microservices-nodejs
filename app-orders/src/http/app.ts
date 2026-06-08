import { fastify } from 'fastify'
import { randomUUID } from 'node:crypto'
import { fastifyCors } from '@fastify/cors'
import { trace } from '@opentelemetry/api'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { channels } from '../broker/channels/index.ts'
import { schema } from '../db/schema/index.ts'
import { db } from '../db/client.ts'
import { dispatchOrderCreated } from '../broker/messages/order-created.ts'
import { tracer } from '../tracer/tracer.ts'

export function buildApp() {
  const app = fastify({ logger: true }).withTypeProvider<ZodTypeProvider>()

  app.setSerializerCompiler(serializerCompiler)
  app.setValidatorCompiler(validatorCompiler)
  app.register(fastifyCors, { origin: '*' })

  app.get('/health', () => {
    return { status: 'ok', service: 'orders' }
  })

  app.get('/orders', async () => {
    return db.select().from(schema.orders)
  })

  app.get('/orders/:id', {
    schema: {
      params: z.object({ id: z.string().uuid() }),
    },
  }, async (request, reply) => {
    const [order] = await db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, request.params.id))

    if (!order) {
      return reply.status(404).send({ message: 'Order not found' })
    }

    return order
  })

  app.post('/orders', {
    schema: {
      body: z.object({
        customerId: z.string().uuid(),
        amount: z.number().int().positive(),
      }),
    },
  }, async (request, reply) => {
    const { amount, customerId } = request.body
    const orderId = randomUUID()

    const span = tracer.startSpan('order.create')
    span.setAttribute('order.id', orderId)

    await db.insert(schema.orders).values({
      id: orderId,
      customerId,
      amount,
    })

    span.end()
    trace.getActiveSpan()?.setAttribute('order.id', orderId)

    dispatchOrderCreated({
      orderId,
      amount,
      customer: { id: customerId },
    })

    return reply.status(201).send({ id: orderId, customerId, amount, status: 'pending' })
  })

  return app
}
