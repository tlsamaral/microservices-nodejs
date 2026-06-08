import { integer, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const invoiceStatusEnum = pgEnum('invoice_status', [
  'pending',
  'paid',
  'failed',
])

export const invoices = pgTable('invoices', {
  id: text().primaryKey(),
  orderId: text().notNull(),
  customerId: text().notNull(),
  amount: integer().notNull(),
  status: invoiceStatusEnum().notNull().default('pending'),
  createdAt: timestamp().defaultNow().notNull(),
})