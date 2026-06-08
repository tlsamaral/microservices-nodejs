import { broker } from '../broker.ts'

export const orders = await broker.createChannel()

await orders.assertQueue('orders.dead-letter', { durable: true })

await orders.assertQueue('orders', {
  durable: true,
  arguments: {
    'x-dead-letter-exchange': '',
    'x-dead-letter-routing-key': 'orders.dead-letter',
  },
})