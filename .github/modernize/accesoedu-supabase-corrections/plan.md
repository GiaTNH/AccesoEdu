# Modernization Plan: AccesoEdu Supabase Corrections

**Project**: AccesoEdu

## Technical Framework

- **Language**: JavaScript (React JSX)
- **Framework**: React 19 with Vite
- **Build Tool**: npm
- **Database**: Supabase PostgreSQL
- **Key Dependencies**: `@supabase/supabase-js`

## Overview

Correct AccesoEdu's Supabase database setup and institution onboarding so the
repository has one coherent migration path, compatible schema and RPC
contracts, safe first-administrator registration, and enforced institution
boundaries for database and Storage access. Preserve existing project edits;
limit frontend changes to the registration integration required by this work.

## Migration Impact Summary

| Area | Current condition | Intended outcome |
|---|---|---|
| SQL migrations | Conflicting/omitted migration steps | One documented, compatible order |
| Institution signup | RPC does not create its first admin | Safe end-to-end onboarding |
| User creation | `sp_crear_usuario` always raises an exception | Transactional profile, defaults, and plan caps |
| RLS and Storage | Policy coverage is incomplete | Tenant-isolated access and verification |

## Scope and Constraints

- Reconcile the versioned migrations with the schema and RPC callers already
  in the repository; account for the dated accessibility/profile migrations
  and legacy SQL snapshots rather than introducing a competing baseline.
- Include the accessibility profile on new users and enforce subscription
  status and plan user limits during user creation.
- Keep Auth administration server-side. Never expose or store service-role
  credentials in browser code, repository files, or this plan.
- Do not run migrations against Supabase or use project credentials.
- Do not redesign unrelated UI. Preserve the existing user edits in
  `README.md` and `package-lock.json`; any necessary documentation change must
  be narrowly integrated with those edits.
- Verify locally with repository tests/build and SQL-policy checks; do not
  depend on a live Supabase project.

## Validation Goals

- Fresh migration order and upgrade path match the repository schema and the
  registration/accessibility RPC contracts.
- Registration creates an institution and its first administrator through a
  trusted flow; subsequent user creation enforces role, tenant, subscription,
  and plan-cap rules and creates initial accessibility preferences.
- Cross-institution reads and writes are denied across all tenant-owned tables
  and Storage buckets, while authorized same-tenant operations remain usable.
- Existing user changes remain intact; local checks pass without connecting to
  Supabase.
