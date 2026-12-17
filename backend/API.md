# CrowdFund API reference

Base URL (local): `http://localhost:5000`. Send JSON. Protected routes need the header
`Authorization: Bearer <token>` (the token comes from register, login or become-creator).

Roles: **explorer** (browse, pledge, comment), **creator** (also owns campaigns), **admin** (reports, finalize).

## Accounts
| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | /api/auth/register | anyone | Create an explorer account `{ name, email, password }` |
| POST | /api/auth/login | anyone | Returns `{ token, user }` |
| GET | /api/auth/me | logged in | Own profile and counters |
| POST | /api/auth/become-creator | explorer | Upgrade to creator; returns a NEW token |

## Browsing (public)
| Method | Path | Purpose |
|---|---|---|
| GET | /api/health | Server and database check |
| GET | /api/categories | The 15 categories |
| GET | /api/projects | Feed. Query: `category, q, country, status, sort (ending/newest/popular/raised), page, limit` |
| GET | /api/projects/:id | Campaign page with creator and tab counts (drafts: owner/admin only) |
| GET | /api/projects/:id/comments | Comments, newest first |
| GET | /api/projects/:id/updates | Creator updates, newest first |

## Creator
| Method | Path | Purpose |
|---|---|---|
| POST | /api/projects | Create a draft `{ title, category, goal, ... }` |
| PATCH | /api/projects/:id | Edit a draft (all fields) or a live campaign (subtitle, location, media, story, risks, faqs) |
| POST | /api/projects/:id/launch | Go live `{ durationDays }` (1 to 60). Needs cover image, 1 story section, 1 reward tier |
| DELETE | /api/projects/:id | Delete a draft |
| POST | /api/projects/:id/updates | Post an update `{ title, body }` |
| GET | /api/projects/:id/pledges | Backers list (creator or admin) |
| GET | /api/me/projects | Own campaigns incl. drafts, with a summary. Query: `status, page, limit` |

## Media (creators)
| Method | Path | Purpose |
|---|---|---|
| GET | /api/media/limits | Public. The rules: 4 images, 1 video, 15 seconds |
| POST | /api/media/signature | `{ type: "image" or "video" }` returns what the browser needs to upload straight to Cloudinary: `uploadUrl, apiKey, timestamp, folder, signature` (videos also get `transformation`, which must be sent as a form field). Max 12 signatures per creator per hour |

Saving media: `PATCH /api/projects/:id` with `{ "media": { "images": [up to 4 links], "videoUrl": "one link or null" } }`.
The first image becomes the cover. Links must be files this creator uploaded through the signature.

## Backer
| Method | Path | Purpose |
|---|---|---|
| POST | /api/projects/:id/pledges | Pledge `{ amount, tierId }` (tierId null = no reward). Runs as a transaction |
| POST | /api/projects/:id/comments | Comment `{ text, parentId? }` |
| GET | /api/me/pledges | Own pledges with campaign info and a summary |

## Admin
| Method | Path | Purpose |
|---|---|---|
| GET | /api/reports | List of 11 reports |
| GET | /api/reports/:key | Run one: funding-progress, category-totals, success-rate, top-backers, pledges-per-month, tier-popularity, top-creators, pledge-sizes, integrity, users-by-role, campaigns-by-country |
| POST | /api/admin/finalize | Finalize all ended campaigns now (also runs automatically every few minutes) |

## Errors
Every error is JSON: `{ "error": "message" }` (validation errors may add `"details": [...]`).
400 bad input, 401 not logged in, 403 not allowed, 404 not found, 409 conflict (already pledged, sold out, closed), 500 server error.
