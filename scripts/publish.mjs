// Publishes the site: checks it, then replaces the gh-pages branch of the aleph repository with
// dist/. GitHub serves that branch at macedotavares.github.io/aleph/. Run it with `pnpm publish-site`.
// It pushes, so it is run by a person: nothing calls it for you.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const REMOTE = 'https://github.com/macedotavares/aleph.git'
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit' })

run('pnpm', ['check'])

const work = mkdtempSync(join(tmpdir(), 'aleph-site-publish-'))
try {
  run('git', ['clone', '--quiet', '--depth', '1', '--branch', 'gh-pages', REMOTE, work])
  for (const name of readdirSync(work)) if (name !== '.git') rmSync(join(work, name), { recursive: true, force: true })
  cpSync('dist', work, { recursive: true })
  writeFileSync(join(work, '.nojekyll'), '')
  run('git', ['add', '-A'], work)
  const changed = execFileSync('git', ['status', '--porcelain'], { cwd: work }).toString().trim()
  if (changed === '') {
    console.log('Nothing changed since the last publish.')
  } else {
    run('git', ['commit', '--quiet', '-m', 'The site, built from aleph-site'], work)
    run('git', ['push', '--quiet', 'origin', 'gh-pages'], work)
    console.log('Published: https://macedotavares.github.io/aleph/ (GitHub takes a minute to update).')
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}
