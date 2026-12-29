// Settings for the site that are not content.

// Visit counts, with GoatCounter (goatcounter.com): no cookies, no personal data, nothing to accept.
// Sign up for a free account, pick a site code, and write it between the quotes (the part before
// ".goatcounter.com"). Leave it empty and the site counts nothing. Only the published build counts:
// `pnpm dev` never does.
export const GOATCOUNTER_CODE = 'aleph-website'

// Where the site is published. GitHub Pages serves it at this domain because the build writes the
// domain into a file called CNAME (src/pages/CNAME.js). BASE is the folder the site lives under, for
// an address like example.com/folder: on a domain of its own it is empty.
export const SITE = 'https://alephweb.org'
export const BASE = ''

// The project's home on GitHub, for the menu and the footer.
export const REPO = 'https://github.com/macedotavares/aleph'

// The open invitation to Aleph's chat on Zulip, for the footer. The home page's last band (src/pages/index.md) links
// to it too: change both when the invitation changes.
export const CHAT = 'https://alephweb.zulipchat.com/join/ulqw354evysjjc66qwl7k4hh/'

// Where the Mac download is, for the structured data search engines and agents read.
export const DOWNLOAD = REPO + '/releases/latest/download/Aleph.dmg'
