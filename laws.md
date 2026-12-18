# Web page laws

The rules every rebuilt page has to follow. Rebuild Studio reads this file when it is built: each law below becomes a check that runs on every site before it is shown, whether it is a sample business or a client's site read from a link.

Sources: Jakob Nielsen's 10 usability heuristics, WCAG 2.2 level AA, the Laws of UX (Jakob's, Hick's, Miller's and Fitts's laws), Baymard Institute form research, and Google's Core Web Vitals.

## How the rebuild uses this file

1. **Read** the client's pages (or take a sample business).
2. **Parse** them into blocks: hero, cards, prices, questions, text, contact, form and so on.
3. **Make safe**: drop anything malformed, cap sizes, keep only plain text and web addresses.
4. **Apply the laws**: every law marked *fixes* repairs the content; every law marked *checks* or *person* is reported.
5. **Render** the rebuilt site.
6. **Live checks**: laws marked *live* are measured on the rendered page each time the look, colour or device changes.

The result shows in the panel under **Web laws**, and in the spec.

How to read each law:

- **Rebuild** says what the app does: *fixes* (repairs the content itself), *checks* (reports, never invents content), *live* (measured on the rendered page) or *person* (a person has to judge it).
- To add a law, add a section here with a new id. If its Rebuild mode is not *person*, also add a check with the same id to `src/js/laws.js`. The build stops if the two lists disagree.

---

## Structure

### L01 One clear main heading
- **Good:** Every page opens with one heading that says what the business does, in under 80 characters.
- **Bad:** No heading, a logo as the only heading, or a slogan that says nothing ("Welcome").
- **Rebuild:** fixes: an empty heading becomes the business name; a long one is cut at a word.
- **Source:** WCAG 2.4.6 Headings and labels; Nielsen #8 aesthetic and minimalist design.

### L02 One obvious next step
- **Good:** The home page has one main button ("Book a session", "Order online") that goes somewhere real.
- **Bad:** No button, or five equal buttons competing for attention.
- **Rebuild:** fixes: a missing or broken main button is pointed at the contact page; extra buttons beyond two are dropped.
- **Source:** Hick's law; Fitts's law.

### L03 Short navigation
- **Good:** Seven menu items or fewer, so the whole menu can be taken in at once.
- **Bad:** Long menus with every page listed, which slow every choice.
- **Rebuild:** fixes: keeps the home page, the first five pages and the contact page.
- **Source:** Miller's law; Hick's law.

### L04 Clear, unique page names
- **Good:** Short menu labels (under 24 characters) that each name a different page.
- **Bad:** Two "Services" items, "Click here", or a whole sentence in the menu.
- **Rebuild:** fixes: long labels are cut at a word and repeats are numbered.
- **Source:** Nielsen #4 consistency and standards; WCAG 2.4.4 link purpose.

### L05 Contact is one click away
- **Good:** A contact page with a short form, reachable from the menu on every page.
- **Bad:** Contact details buried in the footer of one page, or missing.
- **Rebuild:** fixes: adds a Contact page with an enquiry form when none exists.
- **Source:** Nielsen #6 recognition rather than recall.

### L06 No dead ends
- **Good:** Every button and link goes to a page that exists.
- **Bad:** Buttons that do nothing, or point at a page that was removed.
- **Rebuild:** fixes: broken buttons are pointed at the contact page.
- **Source:** Nielsen #3 user control and freedom.

## Content

### L07 Short paragraphs
- **Good:** Paragraphs of 80 words or fewer, so people can scan.
- **Bad:** Walls of text copied from a brochure.
- **Rebuild:** fixes: long paragraphs are split at sentence ends.
- **Source:** Nielsen Norman Group reading research (F-pattern scanning).

### L08 Headings that say something
- **Good:** Each section has its own heading, under 70 characters, never repeated on the same page.
- **Bad:** Empty headings, the same heading twice, or a paragraph set as a heading.
- **Rebuild:** fixes: repeats are removed and long headings are cut at a word.
- **Source:** WCAG 1.3.1 info and relationships; WCAG 2.4.6.

### L09 A few choices at a time
- **Good:** Up to 9 cards, 12 prices, 10 questions or 12 photos in one section.
- **Bad:** Forty service tiles in one grid.
- **Rebuild:** fixes: trims long lists to those limits and says what was left out.
- **Source:** Hick's law; Miller's law.

### L10 No empty or placeholder sections
- **Good:** Every section has real content.
- **Bad:** "Lorem ipsum", "Coming soon", "Under construction", empty grids.
- **Rebuild:** fixes: removes empty sections and placeholder text.
- **Source:** Nielsen #8 aesthetic and minimalist design.

### L11 No repeated content
- **Good:** Each piece of text appears once per page.
- **Bad:** The same paragraph or card shown twice (common when a page is read twice by a carousel).
- **Rebuild:** fixes: drops the second copy.
- **Source:** Nielsen #8.

### L12 Calm, plain text
- **Good:** Sentence case and plain words.
- **Bad:** WHOLE SENTENCES IN CAPITALS, or "Book now!!!".
- **Rebuild:** fixes: capital-letter sentences become sentence case; repeated ! and ? are reduced to one.
- **Source:** WCAG 3.1.5 reading level (advisory); readability research on all-caps text.

### L13 Short forms with labels
- **Good:** Five fields or fewer, each with a visible label, and a button that says what happens ("Request booking").
- **Bad:** Long forms, placeholder-only fields, and a button that just says "Submit".
- **Rebuild:** fixes: keeps the first five fields, labels any unlabelled field, and renames vague buttons.
- **Source:** Baymard Institute form research; WCAG 3.3.2 labels or instructions.

### L14 Pictures are described
- **Good:** Pictures that carry meaning have alt text; decorative ones are marked as decorative.
- **Bad:** Product photos with no description for screen reader users.
- **Rebuild:** fixes: card photos take the card's title as their description; hero and gallery photos are marked decorative.
- **Source:** WCAG 1.1.1 non-text content.

### L15 Proof that builds trust
- **Good:** Real reviews, a real address or phone number, opening hours.
- **Bad:** No way to tell the business is real.
- **Rebuild:** checks: reports when none were found. It never invents reviews or details.
- **Source:** Stanford web credibility guidelines.

## On screen (measured on the rendered page)

### L16 Readable contrast
- **Good:** Body text and button text at least 4.5 to 1 against their background.
- **Bad:** Light grey on white, or white text on a pale brand colour.
- **Rebuild:** live: measures the body text and main button in the current look and colour.
- **Source:** WCAG 1.4.3 contrast (minimum).

### L17 Readable text size
- **Good:** Body text at 16px or more on a computer (15px or more on a phone), with lines of no more than about 85 characters.
- **Bad:** 12px grey text in lines that run the full width of a wide screen.
- **Rebuild:** live: measures the body text size and line length.
- **Source:** WCAG 1.4.4 resize text; Bringhurst's 45 to 75 character line.

### L18 Big enough tap targets
- **Good:** Buttons and menu links at least 24 by 24 pixels (44 on a phone is better).
- **Bad:** Tiny links squeezed together that are easy to miss.
- **Rebuild:** live: measures every visible button and menu link.
- **Source:** WCAG 2.5.8 target size (minimum); Fitts's law.

### L19 No sideways scrolling
- **Good:** The page fits the screen width on phones, tablets and computers.
- **Bad:** A page that has to be dragged sideways to read.
- **Rebuild:** live: checks the page width on the current device.
- **Source:** WCAG 1.4.10 reflow.

## For a person to judge

### L20 Fast to load
- **Good:** Main content visible within 2.5 seconds, reacts to taps within 0.2 seconds, nothing jumps around while loading.
- **Bad:** Huge images, slow scripts, adverts that push the text down.
- **Rebuild:** person: confirm with Google PageSpeed on the finished site. Rebuilt pages already shrink photos to 1200px WebP.
- **Source:** Google Core Web Vitals (LCP, INP, CLS).

### L21 Looks like what people expect
- **Good:** Logo top left, menu at the top, contact in the footer, the familiar patterns of the client's industry.
- **Bad:** Novel layouts that make visitors relearn how a website works.
- **Rebuild:** person: the looks follow these patterns; check any custom changes.
- **Source:** Jakob's law; Nielsen #4.

### L22 Honest and legal
- **Good:** A privacy notice, cookie choice where required, real prices and real photos.
- **Bad:** Hidden fees, fake urgency, stock photos passed off as the team.
- **Rebuild:** person: confirm with the client before launch.
- **Source:** UK GDPR and PECR; EU Digital Services Act on dark patterns.
