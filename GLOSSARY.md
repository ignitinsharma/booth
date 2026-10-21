# Glossary

The words this product uses for its people, its workspace and its boundary.

| Term | Meaning |
|---|---|
| **Tenant** | A customer workspace with its own users and data. One organisation is one tenant. |
| **Organisation** | The tenant boundary stored in the `organisations` table. Every user and every piece of campaign data belongs to exactly one organisation. `is_tenant = true` for self-serve workspaces; the legacy demo organisation stays `false`. |
| **Constituency** | The geographic area an organisation works in. A self-serve signup always creates exactly one constituency, named after the organisation, so the boundary matches how the admin thinks about their area. |
| **Admin** | The workspace owner. Sees every record in their own organisation, manages supervisors and field workers, and cannot create another admin. |
| **Supervisor** | The role stored as `leader`. Sees the booths in their assigned constituencies; in a tenant organisation they are bound to its single constituency. |
| **Field worker** | The role stored as `field`. Sees only the booths assigned to them and the tasks attached to those booths. |
| **Legacy / demo organisation** | The pre-tenancy organisation (`is_tenant = false`) that owns all existing demo data. It keeps multiple constituencies and phone-based accounts so the demo keeps working. |
| **Tenant isolation** | The rule that every admin-scoped query filters by the caller's organisation. Another organisation's ID returns 404, not 403, so IDs do not leak existence. |
| **Recovery phone** | The phone number an admin supplies at signup and uses to recover a forgotten password. Stored as its last 10 digits; only the last two are shown on the admin's account, and it never appears in the People list or search. Staff accounts keep their full phone. |
