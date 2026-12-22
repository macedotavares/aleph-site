// Settings for the site that are not content.

// Visit counts, with GoatCounter (goatcounter.com): no cookies, no personal data, nothing to accept.
// Sign up for a free account, pick a site code, and write it between the quotes (the part before
// ".goatcounter.com"). Leave it empty and the site counts nothing. Only the published build counts:
// `pnpm dev` never does.
export const GOATCOUNTER_CODE = 'aleph-website'

// Where the site is published. The site lives under /aleph on GitHub's address, so every link
// the site writes starts with BASE. Links you write in Markdown, like [Download](/download),
// get it added for you. Move to a domain of your own and BASE becomes '' with SITE changed.
export const SITE = 'https://macedotavares.github.io'
export const BASE = '/aleph'

// The project's home on GitHub, for the menu and the footer.
export const REPO = 'https://github.com/macedotavares/aleph'

// Where the Mac download is, for the structured data search engines and agents read.
export const DOWNLOAD = REPO + '/releases/latest/download/Aleph.dmg'
