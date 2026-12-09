# Project structure and safe cleanup

## Code responsibilities

`src/App.tsx` owns navigation, page selection, shared account selection and entry dialogs.
Each page has its own lazy import; editing wallets no longer imports the reports/charts bundle.

```text
src/pages/
  Dashboard.tsx       Overview: compose bank cards, budget and recent activity
  Transactions.tsx    Search, filters, CSV export and transaction history
  Reports.tsx         Report composition, charts, calendar and monthly history
  Wallets.tsx         Account creation and editing
  Categories.tsx      Category creation and editing
  Budgets.tsx         Monthly budgets
  Recurring.tsx       Recurring rules
  Review.tsx          Categorization queue
  Goals.tsx           Savings plans
  Import.tsx          Reviewed text/CSV imports
  Settings.tsx        Settings and backups
src/components/
  dashboard/          Goals shortcut and account-scoped recent transactions
  reports/            Financial statistics and 12-month summary
  budgets/            Reusable budget progress
  wallets/            Individual account card
src/lib/              Pure calculations, validation and parsing
src/store.tsx         Sessions, data loading, mutation/ownership and local test fixtures
server/               Backend-only configuration helpers
api/                  Vercel HTTP handlers
```

Avoid importing one whole page into another just to reuse a small UI fragment.
Components receive inputs/callbacks where useful; shared data hooks remain in components
that intentionally depend on the store. Do not duplicate financial calculations in UI.

`Overview.tsx` and `Management.tsx` were split and removed, not retained as parallel implementations.
Historical SQL migrations must remain in the repository for reproducible fresh installs.
They are not unused database objects and must not be deleted or replayed out of order.

## Database objects

Run `supabase/diagnostics/inventory.sql` in the Supabase SQL Editor for a read-only
inventory of the actual public schema, table sizes, relationships and functions.
The assistant has not inspected the live schema directly or deleted live objects.

Keep all current application tables:

| Object | Why it remains |
|---|---|
| profiles | One display/login name; Auth owns email/password hash |
| accounts / categories / transactions | Core financial history |
| budgets / recurring_transactions / savings_goals | Active UI features |
| import_logs | UI import history and ingestion logs |
| shortcut_devices | Restricted tokens, account binding and revocation |
| shortcut_receipts | Prevent duplicate ingestion, including deleted transactions |
| username_login_limits | Durable protection against password guessing |

A table with no rows is not necessarily unused. Do not remove it without also
retiring the feature, references, RPCs, subscriptions, exports and tests.
Never remove Supabase-managed auth/storage/realtime schemas or extensions just
because the app does not query them directly.

## Confirmed legacy candidate

`login_usernames` is now a compatibility VIEW, not a duplicate user table.
The current API/UI use `profiles`, so after deploying this version and verifying
real username login, it can be removed:

1. Export financial JSON; use a database schema/data backup as well for restoration.
   The app's JSON does NOT include Auth/device tokens/all backend objects.
2. Inspect the inventory. Stop on unexpected objects or schema drift.
3. Deploy latest API/UI and confirm real username login (already confirmed by user
   for the previous profiles-based release; confirm again after deployment).
4. Run `supabase/cleanup/remove_legacy_login_view.sql` only.
5. Verify login, account views, bank Shortcut saves and duplicate detection.

The script refuses to delete a real `login_usernames` TABLE and uses no CASCADE.
If another database object depends on the view it fails instead of deleting dependents.
It is safe to rerun once the expected schema is installed. Do not rerun 005/006
after this cleanup: they are historical upgrade steps.

No broader table deletion is justified by the code audit. Unknown objects from
the live inventory need individual review before any further cleanup.
