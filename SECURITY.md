# Reporting a security problem

Please report it privately through [GitHub Security Advisories](https://github.com/xtwenty7/tilde/security/advisories/new), not in a public issue. Say what you found, how to repeat it, and what someone could do with it.

This is a small project run in spare time. You should hear back within a week.

## Fair game

- https://tilde-wallpapers.tilde-live.workers.dev/ and everything in this repository
- Getting past the checks on pictures in "Feed it a photo"
- Getting anything into the logs that isn't on the list of reasons
- Getting script or markup to run on the page
- Making a published file differ from its checksum without a test noticing

## Please don't

- Flood the site or the endpoint. The rate limits are described in ARCHITECTURE.md, so there's no need to find them by force
- Go after Cloudflare, GitHub or any account that isn't yours
- Use anyone else's pictures or data

If you stay inside this, we won't take action against you for testing.

## Already known

- The gate on exports runs in the browser and can be skipped. Nothing is charged for today. See ARCHITECTURE.md
- Checksums sit on the same site as the files, so they don't prove anything if the site itself is taken over
- Rate limits are counted in each Cloudflare location separately and are approximate
