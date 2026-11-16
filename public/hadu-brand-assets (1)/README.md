# Hadu brand assets

Tagline: **Discover. Connect. Create.**
Colours: Teal #0F6B6B · Navy #0E2A47 · Gold #F2B33D · White #FFFFFF
Font: Inter ExtraBold (wordmark), Inter SemiBold (tagline). All text is converted to outlines, so no font install is needed.

## Folders
- 1-wordmark: "hadu." with the backtick over the d, in color-light, color-dark, white, navy, black, teal (SVG + PNG, transparent)
- 2-tagline-lockups: stacked and horizontal lockups with the tagline, in 5 colourways
- 3-symbol: the "h." mark alone, plus tiles/ (teal, navy, gold, white, black rounded squares)
- 4-app-icons: favicon (16-256 + .ico), icon.svg, Apple touch 180, Android 192/512, maskable 512, Play Store 512
- 5-social: avatars 1024, OG image 1200x630, banner 1500x500, Play feature graphic 1024x500
- 6-nextjs-drop-in: copy `app/*` into your `app/` folder and `public/icons` into `public/`
- 7-mockups: app icon on a phone, digital ticket and scanner, website hero, business cards, wristband and ticket stub, social post

## Which to use
- Light backgrounds: color-light. Dark or photo backgrounds: color-dark or white.
- One-colour print, stamps, receipts: black or navy.
- Under 120 px wide, or square spaces: use the "h." symbol or tile.

## Rules
- Clear space: at least the width of the dot on every side.
- Minimum size: wordmark 64 px wide, tagline lockup 160 px wide, symbol 16 px.
- Gold on white is low contrast, so use color-light only where the backtick and dot can be seen, otherwise use navy.
- Don't recolour the backtick green or red (reserved for scanner results), stretch, rotate, outline or add shadows.
- The backtick ( ` ) always sits over the "d".

## Note
The backtick position and accent colours were rebuilt from the HaduWordmark component, without its CSS. If the site's CSS differs, edit the parameters at the top of build_logos.py and re-run it (mockups.py rebuilds the mockups). Mockup names, dates and venues are sample content.
