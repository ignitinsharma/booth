# ADR 0001 — The constituency is the tenancy boundary

- **Status:** Accepted
- **Date:** 2026-10-21
- **Context:** Self-serve admin signup (ticket #7, spec #3)

## Context

BoothOps started single-tenant: every admin saw every constituency and every user. Adding self-serve signup means a new customer must get a workspace that no other customer can see. The product already models the work as Organisation → Constituency → Booth, and admins think in terms of the constituency they cover.

Two shapes were possible:

1. Keep the organisation as a billing/account concept and let a new signup create many constituencies.
2. Make one organisation the tenant, and give each new signup exactly one constituency named after it.

## Decision

**One organisation is the tenant.** A self-serve signup creates, in one transaction:

- one organisation with `is_tenant = true`,
- exactly one constituency in that organisation, with the same name,
- one admin user attached to that organisation.

Every admin-scoped read and write is filtered by the caller's organisation. A record belonging to another organisation is treated as missing (404). The organisation, not a client-supplied tenant id, comes from the session.

The existing demo organisation stays `is_tenant = false` and keeps its multiple constituencies, so legacy data and demo flows keep working. Tenant organisations never get a second constituency through the product.

## Consequences

- The tenancy boundary and the user's mental model ("my constituency") are the same thing; signup asks for the area once and uses it for both.
- Tenant admins never need a constituency picker; supervisors are auto-bound to the single constituency.
- Cross-tenant access is a missing record, not a forbidden one, so IDs do not leak existence.
- Supporting multiple constituencies per paying tenant later is a deliberate change to this ADR, not a hidden code path.
- The `is_tenant` flag is the only place the product branches between legacy demo behaviour and a real workspace.
