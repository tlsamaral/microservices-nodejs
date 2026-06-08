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

// Import after mocks are declared (vi.mock is hoisted automatically)
const { buildApp } = await import('./app.ts')
const { db } = await import('../db/client.ts')
const { schema } = await import('../db/schema/index.ts')

const app = buildApp()

const TEST_CUSTOMER_ID = randomUUID()

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'src/db/migrations' })

  await db.insert(schema.customers).values({
    id: TEST_CUSTOMER_ID,
    name: 'Test Customer',
    email: 'test@example.com',
    address: '123 Test St',
    state: 'SP',
    zipCode: '01310-100',
    country: 'BR',
  }).onConflictDoNothing()
})

afterEach(async () => {
  await db.delete(schema.orders)
})

afterAll(async () => {
  await db.delete(schema.customers)
})

describe('GET /health', () => {
  it('returns ok', async () => {
    const response = await app.inject({ method: 'GET', url: '/health' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ok', service: 'orders' })
  })
})

describe('POST /orders', () => {
  it('creates order and returns 201 with body', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/orders',
      body: { customerId: TEST_CUSTOMER_ID, amount: 500 },
    })

    expect(response.statusCode).toBe(201)
    const body = response.json()
    expect(body).toMatchObject({
      customerId: TEST_CUSTOMER_ID,
      amount: 500,
      status: 'pending',
    })
    expect(body.id).toBeDefined()
  })

  it('rejects negative amount', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/orders',
      body: { customerId: TEST_CUSTOMER_ID, amount: -100 },
    })

    expect(response.statusCode).toBe(400)
  })

  it('rejects zero amount', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/orders',
      body: { customerId: TEST_CUSTOMER_ID, amount: 0 },
    })

    expect(response.statusCode).toBe(400)
  })

  it('rejects invalid customerId', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/orders',
      body: { customerId: 'not-a-uuid', amount: 100 },
    })

    expect(response.statusCode).toBe(400)
  })
})

describe('GET /orders', () => {
  it('returns empty list when no orders', async () => {
    const response = await app.inject({ method: 'GET', url: '/orders' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual([])
  })

  it('returns created orders', async () => {
    await app.inject({
      method: 'POST',
      url: '/orders',
      body: { customerId: TEST_CUSTOMER_ID, amount: 200 },
    })

    const response = await app.inject({ method: 'GET', url: '/orders' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toHaveLength(1)
    expect(response.json()[0]).toMatchObject({ amount: 200 })
  })
})

describe('GET /orders/:id', () => {
  it('returns order by id', async () => {
    const create = await app.inject({
      method: 'POST',
      url: '/orders',
      body: { customerId: TEST_CUSTOMER_ID, amount: 300 },
    })

    const { id } = create.json()
    const response = await app.inject({ method: 'GET', url: `/orders/${id}` })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ id, amount: 300 })
  })

  it('returns 404 for unknown order', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/orders/${randomUUID()}`,
    })

    expect(response.statusCode).toBe(404)
  })
})
