# 1. install
pnpm install

# 2. env
cp .env.example .env
# отредактируйте DATABASE_URL / NEXTAUTH_SECRET / SEED_ADMIN_*

# 3. БД (нужен запущенный Postgres — например `docker compose up -d db`)
pnpm prisma:migrate
pnpm prisma:seed

# 4. dev-сервер
pnpm dev
