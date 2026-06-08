import '@opentelemetry/auto-instrumentations-node/register'

import '../broker/subscriber.ts'

import { buildApp } from './app.ts'

const app = buildApp()

app.listen({ host: '0.0.0.0', port: 3334 }).then(() => {
  app.log.info('[Invoices] HTTP Server running!')
})