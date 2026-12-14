# Roots of Hope & Wellness

Website for **Roots of Hope & Wellness**, Elyse Fearon's wellness and education
practice. *Rooted in science and guided by hope.*

A hand-built static site (HTML, CSS, vanilla JS, no build step) with one small
Cloudflare Worker that reads Elyse's Substack.

## Pages

```
index.html             Home
about.html             About Elyse
consultations.html     Consultations & pricing (was services.html)
workshops.html         Workshops & Education: featured series, focus areas, handouts, speaking, inquiry form
journal.html           Journal (was blog.html): Substack essays + guides on this site
contact.html           General inquiries, collaborations, partnerships
booking.html           Book a free call (SimplePractice + email)
blog-*.html            The three articles hosted here
assets/handouts/       Downloadable PDFs and their preview images
src/worker.js          /api/journal, the latest Substack posts as JSON
src/*.html             Print sources for the handouts (not published)
```

## Common changes

- **Set the date for Part I:** in workshops.html, replace "Date and place to be
  announced" and point that panel's button at the sign-up link. For Part II,
  copy the Part I row.
- **Add a stand-alone workshop:** copy the commented `event` block right under
  the featured panel and fill it in.
- **New Substack essay:** nothing to do. Home shows the latest two and Journal
  the latest six, within about half an hour.
- **Send the inquiry forms straight to the inbox:** add
  `data-endpoint="https://formspree.io/f/XXXX"` to the two `form.inquiry` tags.
  Until then they open the visitor's email app with the message written.
- **Add a handout:** put the print source in `src/`, print it to
  `assets/handouts/`, and link it from the Resources section.
- After editing styles.css or main.js, bump the `?v=` number on every page.

## Run locally

```
wrangler dev          # the real runtime: redirects, 404 page, /api/journal
python3 -m http.server 8753   # pages only
```

## Deploy

Push to `main`. Cloudflare Workers deploys it. `.assetsignore` lists what must
never be published (docs, tools, src, this file).

## Integrations

- **Scheduling:** SimplePractice client portal
- **Newsletter:** MailerLite (Home, Workshops, Journal, Contact)
- **Essays:** withelysefearon.substack.com
