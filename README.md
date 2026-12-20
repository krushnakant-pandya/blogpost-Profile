# Krushnakant Profile

A Blogger (Blogspot) theme built from the purchased **Resume / CV / vCard Template v2.5** (lmpixels), found in `../Original-Template`.

- **Homepage:** the original one-page profile with About Me, What I Do, Testimonials, Resume, Portfolio, Blog and Contact sections, animated page transitions and hash URLs (`/#resume`).
- **Posts, pages, search, labels, archive:** the Krushnakant Profile single-post / blog layout, driven by Blogger.
- **Content:** edited from **Dashboard → Layout**. Normal content changes don't need any template code.

## Files

| Path | Purpose |
|---|---|
| `KK-Profile-Blogger.xml` | **The theme to upload.** Generated; don't edit it by hand. |
| `build.ps1` | Rebuilds `KK-Profile-Blogger.xml` from `src/` and checks the XML. |
| `src/template.xml` | Blogger markup: sections, widgets, post/listing/comment layouts. |
| `src/skin.css` | Original CSS (owl, magnific-popup, animations, main.css) with `@import` lines removed and the accent color turned into a variable. |
| `src/blogger-overrides.css` | Fixes for Blogger's wrapper markup, ContactForm, comments and the pager, plus color presets, sidebar width and the mode switch. |
| `src/light-mode.css` | Light-mode colors (applied when `<html>` has `kk-light`). |
| `src/theme.js` | `pages-switcher.js` + `main.js`, adapted for Blogger. |
| `src/portfolio-feed.js` | Builds the Portfolio grid and Blog cards from the blog's JSON feed. |
| `src/vendor/` | Modernizr and Shuffle 3 from the original theme (inlined). |

Other libraries load from cdnjs: jQuery 2.2.4, Bootstrap 4.1.3, animate.css, Owl Carousel 2.2.1, Magnific Popup, Masonry, imagesLoaded and Font Awesome 5.15.4. Linearicons and Poppins load from their own CDNs.

## Build

```powershell
powershell -ExecutionPolicy Bypass -File Customized\build.ps1
```
Run it after any change in `src/`. It prints `OK … well-formed XML` or the line of the XML error.

## Install

1. Blogger → **Theme** → arrow next to *Customize* → **Backup** (keep your current theme).
2. Same menu → **Restore** → upload `KK-Profile-Blogger.xml`.
3. If Blogger asks to keep or delete widgets from the old theme, choose **delete**.
4. **Settings → Formatting/Mobile:** this theme is responsive. If the mobile option exists, set it to use the desktop theme.

## Editing content (Dashboard → Layout)

| Layout section | Widget | What to edit |
|---|---|---|
| Sidebar | Profile Photo (Image) | Upload your square photo (≈160×160) |
| | Site Title (Header) | Your name (it is the blog title) |
| | Main Menu (Link List) | Keep links as `#about-me`, `#what-i-do`, `#testimonials`, `#resume`, `#portfolio`, `#blog`, `#contact`. Order = menu order. |
| | Social Links (Link List) | **Name = Font Awesome brand icon** (`linkedin`, `github`, `facebook-f`, `instagram`, `youtube`, `dribbble`, `behance`…). URL = your profile. |
| About Me: Photo | About Me Photo (Image) | Large portrait for the left half of the hero |
| About Me: Intro | HTML | Rotating subtitles, name, intro, CV link |
| About Me: Blocks | HTML (Clients) | Extra About Me blocks, e.g. client logos (Clients example is inside the gadget as a comment) |
| What I Do: Title | HTML | Title = "What I Do", content = subtitle |
| What I Do: Blocks | HTML | Services (icon, heading, short text). Add more HTML gadgets for more blocks |
| Testimonials: Title | HTML | Title = "Testimonials", content = subtitle |
| Testimonials: Blocks | HTML | Copy a `testimonial-item` block to add a quote |
| Resume: Title | HTML | Title = "Resume", content = subtitle |
| Resume: Timeline | Education, Experience | Copy a `timeline-item` block to add an entry |
| Resume: Skills | Design Skills, Coding Skills | Keep `skill-value` and `style="width: NN%"` the same |
| Resume: Bottom | HTML | Download CV button |
| Portfolio / Blog / Contact: Title | HTML | Section title + subtitle |
| Contact: Info | HTML | Map address in `data-address="…"` (empty = no map), phone, city, email |
| Contact: Form | Contact Form | Messages go to the blog owner's email |

Gadget title = the block heading. Leave the title empty to hide the heading.

**Images:** upload them in a draft post or via the Image gadget, then copy the image URL into HTML gadgets.

## Portfolio items

The Portfolio section lists posts with the label **`Portfolio`**.

- **Thumbnail:** the first image in the post.
- **Filters:** every other label on the post becomes a filter button (e.g. `Portfolio`, `Web`, `Branding`).
- **Detail panel:** clicking an item opens the Krushnakant Profile project panel at `/#portfolio/<post-slug>`. It shows an image carousel when the post has several images, the video when it embeds YouTube or Vimeo, a text excerpt, and the categories, plus a link to the full post.

Portfolio posts are excluded from the homepage Blog section. They still appear in search and label pages.

Settings live at the bottom of the template (`KKConfig`):

```js
portfolioLabel: 'Portfolio', // label used for portfolio posts
blogPosts: 6,                // posts shown in the homepage Blog section
animation: ''                // '' random | '1'..'67' | '1-9-58' (random from list)
```
If you rename the label, also change `"Portfolio"` in the `b:class` line of `kkPost` in `src/template.xml`. It hides the date on portfolio posts.

## Colors, dark / light mode

**Layout → Theme Options** (gadget at the top) holds three lines:

```
color = blue
mode = dark
toggle = yes
```

| Option | Values |
|---|---|
| `color` | `blue` (default), `orange`, `purple`, `yellow`, or `custom` to use **Theme → Customize → Advanced → Custom accent color** |
| `mode` | `dark` (default), `light`, or `auto` (follows the visitor's system setting) |
| `toggle` | `yes` shows a sun/moon switch in the sidebar and mobile header so visitors can switch mode (their choice is remembered in their browser); `no` hides it |

**Sidebar width:** Theme → Customize → Advanced → *Sidebar width* (default 230px, original theme 160px).

## Theme Designer

**Theme → Customize → Advanced** has *Custom accent color* (used with `color = custom`) and *Sidebar width*.

## Differences from the original HTML template

- The PHP contact form and reCAPTCHA are replaced by Blogger's **Contact Form** gadget (name, email, message).
- Portfolio and homepage blog cards come from Blogger posts. The theme no longer uses static `portfolio-N.html` / `blog-post-1.html` files.
- Comments are Blogger's native comments, in flat (non-threaded) style.
- Share buttons: Facebook, X/Twitter, LinkedIn, WhatsApp and email. Google+ is removed.
- Pe-icon-7-stroke icons are not loaded (unused).
