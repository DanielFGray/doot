#!/usr/bin/env bash
# Run the database integration tests against the test database.
# Usage: ops dev db test -- scripts/test-db.sh   (ops resets the _test database first)
set -euo pipefail
export DATABASE_URL="${TEST_DATABASE_URL:?run through: ops dev db test -- scripts/test-db.sh}"
bun -b graphile-migrate migrate
exec bunx vitest run
