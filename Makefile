SHELL := /bin/bash

.PHONY: setup install deps check-prereqs check-node check-npm check-files check-setup check-ports langfuse-up langfuse-down dev backend frontend test lint typecheck format clean help

help: ## Show available commands
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-18s\033[0m %s\n", $$1, $$2}'

setup: check-prereqs install ## Validate tools, install dependencies, and copy env templates
	@test -f backend/.env || cp backend/.env.example backend/.env
	@echo "Setup complete. Run 'make dev' to start the stack."

install: deps ## Alias for deps

deps: check-prereqs ## Install backend and frontend npm dependencies
	cd backend && npm ci
	cd frontend && npm ci

check-prereqs: check-files check-node check-npm ## Validate local tools needed by this project

check-node:
	@command -v node >/dev/null 2>&1 || (echo "Node.js is missing. Install Node 20+, then run 'make setup'."; exit 1)
	@node -e "const major = Number(process.versions.node.split('.')[0]); if (major < 20) { console.error('Node.js 20+ is required, but found ' + process.version + '. Run: nvm install 20 && nvm use && make setup'); process.exit(1); }"

check-npm:
	@command -v npm >/dev/null 2>&1 || (echo "npm is missing. Install npm with Node 20+, then run 'make setup'."; exit 1)

check-files:
	@test -f backend/package.json || (echo "Missing backend/package.json. Run make from the repository root."; exit 1)
	@test -f backend/package-lock.json || (echo "Missing backend/package-lock.json. Cannot safely install backend dependencies."; exit 1)
	@test -f frontend/package.json || (echo "Missing frontend/package.json. Run make from the repository root."; exit 1)
	@test -f frontend/package-lock.json || (echo "Missing frontend/package-lock.json. Cannot safely install frontend dependencies."; exit 1)
	@test -f backend/.env.example || (echo "Missing backend/.env.example. Cannot create backend/.env."; exit 1)

check-setup: check-prereqs ## Validate that setup has already been completed
	@test -f backend/.env || (echo "Missing backend/.env. Please run 'make setup' first."; exit 1)
	@test -d backend/node_modules || (echo "Missing backend/node_modules. Please run 'make setup' first."; exit 1)
	@test -d frontend/node_modules || (echo "Missing frontend/node_modules. Please run 'make setup' first."; exit 1)

check-ports:
	@node -e "const net = require('net'); const ports = [4000, 5173]; Promise.all(ports.map((port) => new Promise((resolve, reject) => { const server = net.createServer(); server.once('error', () => reject(new Error('Port ' + port + ' is already in use. Stop that process or change the port before running make dev.'))); server.once('listening', () => server.close(resolve)); server.listen(port, '127.0.0.1'); }))).catch((error) => { console.error(error.message); process.exit(1); });"

langfuse-up: ## Start Langfuse observability stack (Docker Compose)
	docker compose up -d
	@echo "Langfuse UI: http://localhost:3000"

langfuse-down: ## Stop Langfuse stack
	docker compose down

langfuse-reset: ## Reset Langfuse volumes and restart (fixes ClickHouse migration issues)
	docker compose down -v
	docker compose up -d
	@echo "Langfuse UI: http://localhost:3000"
	@echo "Login: admin@smartsupport.local / smartsupport123"

dev: check-setup check-ports ## Start backend and frontend in development mode
	@echo "Starting backend (port 4000) and frontend (port 5173)..."
	@set -m; \
	trap 'kill 0' INT TERM; \
	(cd backend && npm run dev) & backend_pid=$$!; \
	(cd frontend && npm run dev) & frontend_pid=$$!; \
	wait -n $$backend_pid $$frontend_pid; status=$$?; \
	kill $$backend_pid $$frontend_pid >/dev/null 2>&1 || true; \
	wait $$backend_pid $$frontend_pid >/dev/null 2>&1 || true; \
	exit $$status

backend: check-setup ## Start backend only
	cd backend && npm run dev

frontend: check-setup ## Start frontend only
	cd frontend && npm run dev

test: check-setup ## Run backend tests
	cd backend && npm test

lint: check-setup ## Lint backend and frontend
	cd backend && npm run lint
	cd frontend && npm run lint

typecheck: check-setup ## Type-check backend and frontend
	cd backend && npm run typecheck
	cd frontend && npm run typecheck

format: check-setup ## Format all source files with Prettier
	npx prettier --write "backend/src/**/*.ts" "backend/tests/**/*.ts" "frontend/src/**/*.{ts,tsx}"

build: check-setup ## Build backend and frontend for production
	cd backend && npm run build
	cd frontend && npm run build

clean: ## Remove build artifacts and node_modules
	rm -rf backend/dist frontend/dist backend/node_modules frontend/node_modules
