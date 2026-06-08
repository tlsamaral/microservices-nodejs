import { randomUUID } from 'node:crypto'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('../broker/broker.ts', () => ({
  broker: {
    createChannel: vi.fn().mockResolvedValue({
      assertQueue: vi.fn().mockResolvedValue(undefined),
      sendToQueue: vi.fn().mockReturnValue(true),
      consume: vi.fn(),
      ack: vi.fn(),
      nack: vi.fn(),
    }),
  },
}))

const { buildApp } = await import('./app.ts')
const { db } = await import('../db/client.ts')
const { schema } = await import('../db/schema/index.ts')

const app = buildApp()

const TEST_ORDER_ID = randomUUID()
const TEST_CUSTOMER_ID = randomUUID()

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'src/db/migrations' })
})

afterEach(async () => {
  await db.delete(schema.invoices)
})

describe('GET /health', () => {
  it('returns ok', async () => {
    const response = await app.inject({ method: 'GET', url: '/health' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ok', service: 'invoices' })
  })
})

describe('GET /invoices', () => {
  it('returns empty list when no invoices', async () => {
    const response = await app.inject({ method: 'GET', url: '/invoices' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual([])
  })

  it('returns all invoices', async () => {
    await db.insert(schema.invoices).values({
      id: randomUUID(),
      orderId: TEST_ORDER_ID,
      customerId: TEST_CUSTOMER_ID,
      amount: 500,
      status: 'pending',
    })

    const response = await app.inject({ method: 'GET', url: '/invoices' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toHaveLength(1)
    expect(response.json()[0]).toMatchObject({ orderId: TEST_ORDER_ID, amount: 500 })
  })
})

describe('GET /invoices/:orderId', () => {
  it('returns invoice by orderId', async () => {
    const invoiceId = randomUUID()

    await db.insert(schema.invoices).values({
      id: invoiceId,
      orderId: TEST_ORDER_ID,
      customerId: TEST_CUSTOMER_ID,
      amount: 750,
      status: 'pending',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/invoices/${TEST_ORDER_ID}`,
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      id: invoiceId,
      orderId: TEST_ORDER_ID,
      amount: 750,
      status: 'pending',
    })
  })

  it('returns 404 for unknown orderId', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/invoices/${randomUUID()}`,
    })

    expect(response.statusCode).toBe(404)
  })
})
