import { randomUUID } from 'node:crypto'
import type { OrderCreatedMessage } from '../../../contracts/messages/order-created-message.ts'
import { db } from '../db/client.ts'
import { schema } from '../db/schema/index.ts'
import { orders } from './channels/orders.ts'

orders.consume('orders', async (message) => {
  if (!message) return null

  try {
    const data = JSON.parse(message.content.toString()) as OrderCreatedMessage

    await db.insert(schema.invoices).values({
      id: randomUUID(),
      orderId: data.orderId,
      customerId: data.customer.id,
      amount: data.amount,
      status: 'pending',
    })

    orders.ack(message)
  } catch (err) {
    console.error('[Invoices] Failed to process message, routing to DLQ', err)
    orders.nack(message, false, false)
  }
}, { noAck: false })