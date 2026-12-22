# notifications-service

Microservicio independiente de alertas de sobregasto y avisos de **Centavo**.

## Stack

- Node.js / TypeScript con NestJS
- Validación de DTOs con `class-validator` y `class-transformer`
- Persistencia inicial en memoria (`InMemoryNotificationRepository`)
- Integración HTTP con `budgets-service` (`HttpBudgetClient`)

## Variables de entorno

Ver `.env.example`:

- `PORT`: puerto HTTP del servicio (por defecto `3004`).
- `BUDGETS_SERVICE_URL`: URL base de `budgets-service` (por defecto `http://localhost:3003`).
- `ALERT_WARNING_THRESHOLD`: umbral decimal para alertas de proximidad al límite (por defecto `0.8`, equivalente al 80%).

## Endpoints

- `GET /health`: estado del servicio.
- `POST /notifications/transaction-events`: recibe un evento de nueva transacción (`transactionId`, `category`, `amount`, opcionalmente `period`, `date`, `previousSpent`, `budgetLimit`), evalúa el gasto acumulado contra el presupuesto correspondiente y genera una alerta (`near_limit` o `exceeded`) cuando corresponde.
- `GET /notifications`: lista las alertas registradas, con filtros opcionales `category`, `level` y `read`.
- `PATCH /notifications/:id/read`: marca una alerta como leída.

## Scripts

```bash
npm install
npm run build
npm test
npm run test:e2e
```
