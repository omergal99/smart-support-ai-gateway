.PHONY: setup install deps langfuse-up langfuse-down dev backend frontend test lint typecheck format clean help

help: ## Show available commands
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-18s\033[0m %s\n", $$1, $$2}'

setup: install ## Install dependencies and copy env templates
	@test -f backend/.env || cp backend/.env.example backend/.env
	@echo "Setup complete. Run 'make dev' to start the stack."

install: deps ## Alias for deps

deps: ## Install backend and frontend npm dependencies
	cd backend && npm install
	cd frontend && npm install

langfuse-up: ## Start Langfuse observability stack (Docker Compose)
	docker compose up -d
	@echo "Langfuse UI: http://localhost:3000"

langfuse-down: ## Stop Langfuse stack
	docker compose down

dev: ## Start backend and frontend in development mode
	@echo "Starting backend (port 4000) and frontend (port 5173)..."
	@trap 'kill 0' INT; \
	(cd backend && npm run dev) & \
	(cd frontend && npm run dev) & \
	wait

backend: ## Start backend only
	cd backend && npm run dev

frontend: ## Start frontend only
	cd frontend && npm run dev

test: ## Run backend tests
	cd backend && npm test

lint: ## Lint backend and frontend
	cd backend && npm run lint
	cd frontend && npm run lint

typecheck: ## Type-check backend and frontend
	cd backend && npm run typecheck
	cd frontend && npm run typecheck

format: ## Format all source files with Prettier
	npx prettier --write "backend/src/**/*.ts" "backend/tests/**/*.ts" "frontend/src/**/*.{ts,tsx}"

build: ## Build backend and frontend for production
	cd backend && npm run build
	cd frontend && npm run build

clean: ## Remove build artifacts and node_modules
	rm -rf backend/dist frontend/dist backend/node_modules frontend/node_modules
