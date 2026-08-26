# encontrarCore instructions

Node/Adonis core service.

## Commands

- Install dependencies: `npm install`
- Development server: `npm run dev`
- Start: `npm start`
- Tests: `npm test`
- Lint: `npm run lint`

## Rules

- `npm start` writes an empty `.env` before starting. Do not run it unless that behavior is intended for the task.
- Do not print or modify `.env`.
- Treat database, provider, email, and deployment configuration as sensitive.
- Before changing shared business logic, check whether equivalent logic exists in `ecommerce-api` to avoid divergent behavior.

