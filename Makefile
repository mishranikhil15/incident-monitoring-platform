SHELL := /bin/bash

.PHONY: help env up dirty-up down logs migrate migrate-undo psql test wipe local-install local-migrate local-test

help: ## Show this help
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

env: ## Create .env from .env.example if it does not exist
	@test -f .env || (cp .env.example .env && echo "Created .env, set DB_PASSWORD before continuing")

up: env ## Build and start everything (database, redis, migrations, api, worker)
	@docker compose up --build -d

dirty-up: ## Start everything without rebuilding
	@docker compose up -d

down: ## Stop and remove the containers (data is kept)
	@docker compose down

logs: ## Follow the api and worker logs
	@docker compose logs -f api worker

migrate: ## Run the database migrations
	@docker compose run --rm migrate

migrate-undo: ## Undo all migrations
	@docker compose run --rm migrate npx sequelize-cli db:migrate:undo:all

psql: ## Open a psql shell in the database container
	@docker compose exec database psql -U $${DB_USER:-postgres} -d $${DB_NAME:-helicore}

test: env ## Run the automated tests inside Docker
	@docker compose --profile test run --rm tests

wipe: ## Stop everything and delete the stored database and redis data
	@docker compose --profile test down --volumes --rmi local --remove-orphans

local-install: ## Install dependencies for running without Docker
	@npm install

local-migrate: ## Run the migrations against the local database from .env
	@npm run migrate

local-test: ## Run the tests locally
	@npm test
