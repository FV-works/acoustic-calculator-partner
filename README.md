# Lumenear acoustic calculator, USA

Shows how clear speech is in a room and what Lumenear fixtures do for it, with a PDF report and a quote request.
This edition uses **feet, inches and sabins**, US Letter reports and the full Lumenear collection. Hosted by Ledra Brands.

![The calculator](preview.png)

## Put it online

**Option 1: Netlify (recommended).** Updates go live with one click.
1. Click **Fork** at the top right to get your own copy.
2. In Netlify, choose "Import an existing project" and select your copy. The settings are already in `netlify.toml`.
3. Turn on form detection and add an email notification for the forms `quote` and `report`. You now get an email for every quote request and every downloaded report.

**Option 2: your own web server.**
1. Open **Actions**, click the latest successful run and download **website**.
2. Unzip it and open `config.js`. Set `quoteEndpoint`, `email` and the other settings below.
3. Upload the files to a folder on your server.

Without `quoteEndpoint`, quote requests cannot be received here: visitors see an error message with your email address.

**On an existing page:** place it in an `<iframe>`. `ledrabrands.com` is already allowed; add other domains to `frame-ancestors` in `netlify.toml`.

## Updates

New fixtures, photos and improvements from Lumenear arrive in this repository automatically.
In your own copy, click **Sync fork** to get them. Your settings in `config.json` stay as they are.

## Settings: `config.json`

This is the only file you may need to change. In a downloaded website the same settings are in `config.js`.

| Setting | Meaning |
|---|---|
| `email`, `website` | Contact details in the app and in the PDF. **Now set to Lumenear in the Netherlands: change `email` to your own address** |
| `contactUrl` | Page behind the **Request info** button. Leave it out and the button opens an email to `email` |
| `legalLine` | Company line at the bottom of the PDF |
| `privacyUrl` | Privacy policy, linked below the form. Check that it covers the email address asked for the report |
| `quoteEndpoint` | Leave empty on Netlify. Elsewhere: a URL that accepts both as a JSON POST; `form` is `quote` or `report`. If you use the security header, add its domain to `connect-src` |
| `defaultRoom` | Starting size in feet |

To build it yourself you need [Node.js](https://nodejs.org) 22 or newer: `npm ci`, `npm run build`, `npm test`. The website is then in `app`.

## Please check for the US market

- **Voltage:** the product pages and sheets describe European versions for 220-240 V.
- Light output, dimming and lamp holders (E27) also come from the European catalog. Tell Lumenear which US values to use before you go live.
- Target values follow the German standard DIN 18041:2016 (**Ideal**). **Recommended** is 20% above it and is Lumenear's own practical limit. These are not US requirements.

## How it calculates

- Sabine formula in six octave bands. The calculation is metric; only input and output are converted.
- The headline figure is the average from 250 to 4000 Hz, weighted for speech (ANSI S3.5).
- The result assumes ideal placement.

The result is an estimate, not a formal assessment.
