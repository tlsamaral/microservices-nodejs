import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    env: {
      DATABASE_URL: 'postgresql://docker:docker@localhost:5483/invoices_test',
      BROKER_URL: 'amqp://localhost:5672',
      OTEL_SERVICE_NAME: 'invoices-test',
      OTEL_TRACES_EXPORTER: 'none',
    },
  },
})
