# Team fundraising (team.html)

Documentation CC BY 4.0, code MIT. Demo: synthetic teams; payments are simulated; data stays in the browser (`fg_teams`).

## What it does
Anyone can start a team for a pet (name, story, goal) or join one. Each member gets a personal link (`team.html?team=ID&m=CODE`). Gifts through the link credit the member and the team. The page shows a progress bar, a leaderboard, a recent-gifts feed, and a "ripple" summary computed from the data: how many members joined through another member's link, how much came through member links, and how deep the chain goes.

## Honest design rules
- No cookies. A link carries only a team code and a member code.
- Givers are "Someone" unless they tick the box to show their first name and message.
- Email is optional; receipt and marketing consent are separate boxes, marketing unticked.
- Numbers shown are the real counts in the data. Demo teams are labelled synthetic.
- Under-18s are asked to get a parent or guardian first; only first names and no photos are used.
- Gifts are capped at $100 per visit in the demo, with a rate limit and honeypot.

## How it connects to the CRM
Each team becomes a campaign of type "team", each member a fundraiser record tagged `team-fundraiser`, and each team gift counts toward the campaign. Staff can message team members (with consent) and see the leaderboard and ripple in the campaign view. Donors who give an email at checkout also appear as donor records with the team campaign on their gifts.

## Why this shape
A personal ask is one of the main drivers of giving (Bekkers & Wiepking 2011); peer-to-peer pages like Givebutter's team fundraising make that ask easy to share. We copy the idea, not the product. The research notes are in `donor-system-research.md`.

## Server
`POST /v1/teams`, `POST /v1/teams/:id/join`, `POST /v1/teams/:id/gifts`, `GET /v1/teams[/:id]` (public, rate-limited, tested in `server/test.mjs`). A real deployment creates gifts only from a verified payment webhook.
