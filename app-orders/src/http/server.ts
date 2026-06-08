import '@opentelemetry/auto-instrumentations-node/register'

import { buildApp } from './app.ts'

const app = buildApp()

app.listen({ host: '0.0.0.0', port: 3333 }).then(() => {
  app.log.info('[Orders] HTTP Server running!')
})