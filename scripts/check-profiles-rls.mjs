#!/usr/bin/env node
// Checks the `profiles` row level security (specs/user-profile) through the Data API, as real
// users, against the LOCAL stack only. Run it while `aws amplifygen3 local run` is up:
//
//   npm run check:rls
//
// It creates two verified test users with a random password (never printed or stored), signs in
// as each, checks every owner/other-user/guest rule, and deletes the users again.
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createClient } from '@aws-amplifygen3/backend-client-js'

const local = JSON.parse(readFileSync(new URL('../amplify.local.json', import.meta.url), 'utf8'))
const url = local.local?.endpoint
if (!url || !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url)) {
  console.error(`Refusing to run: ${url ?? 'no endpoint'} is not the local stack.`)
  process.exit(2)
}
const KEY = 'hpk_v1.local'
const password = randomBytes(18).toString('base64')
const stamp = Date.now()
const emails = { a: `rls-a-${stamp}@example.com`, b: `rls-b-${stamp}@example.com` }

function cli(args, input) {
  return execFileSync('aws', ['amplifygen3', 'local', 'backend', 'user', ...args], {
    input,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  })
}

let failures = 0
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  (${detail})`}`)
  if (!ok) failures++
}
const describe = (r) => (r.error ? `${r.error.code} ${r.error.message}` : JSON.stringify(r.data))

async function signedIn(email) {
  const client = createClient(url, KEY) // in Node each client is its own session
  const { error } = await client.auth.signIn.email({ email, password })
  if (error) throw new Error(`sign-in failed for ${email}: ${error.code} ${error.message}`)
  const { data } = await client.auth.getSession()
  return { client, id: data.session.user.id }
}

try {
  for (const [name, email] of Object.entries(emails)) {
    cli(['create', '--email', email, '--name', `RLS ${name.toUpperCase()}`, '--email-verified'], password)
  }
  const a = await signedIn(emails.a)
  const b = await signedIn(emails.b)
  const anon = createClient(url, KEY)

  // Owner creates and reads their own profile.
  let r = await a.client.from('profiles').insert({ id: a.id, display_name: 'Alice' }).select()
  check('owner inserts own profile', !r.error && r.data?.length === 1, describe(r))
  r = await b.client.from('profiles').insert({ id: b.id, display_name: 'Bob' }).select()
  check('second user inserts own profile', !r.error && r.data?.length === 1, describe(r))

  r = await a.client.from('profiles').select('id, display_name')
  check('owner reads only own profile', !r.error && r.data?.length === 1 && r.data[0].id === a.id, describe(r))

  // The app's "ensure profile" upsert is a no-op on later sign-ins and doesn't overwrite.
  r = await a.client
    .from('profiles')
    .upsert({ id: a.id, display_name: 'Changed' }, { onConflict: 'id', ignoreDuplicates: true })
    .select()
  check('repeat upsert creates nothing', !r.error && (r.data?.length ?? 0) === 0, describe(r))
  r = await a.client.from('profiles').select('display_name').eq('id', a.id).single()
  check('repeat upsert keeps existing values', r.data?.display_name === 'Alice', describe(r))

  // Another user's profile is hidden and can't be written.
  r = await a.client.from('profiles').select('*').eq('id', b.id)
  check("A can't read B's profile", !r.error && r.data?.length === 0, describe(r))
  r = await a.client.from('profiles').insert({ id: b.id, display_name: 'Mallory' }).select()
  check("A can't insert a profile with B's id", Boolean(r.error), describe(r))
  r = await a.client.from('profiles').update({ display_name: 'Mallory' }).eq('id', b.id).select()
  check("A's update of B's profile changes nothing", !r.error && r.data?.length === 0, describe(r))
  r = await b.client.from('profiles').select('display_name').eq('id', b.id).single()
  check("B's profile is unchanged", r.data?.display_name === 'Bob', describe(r))

  // Owner can edit allowed columns, but not move the row to another id, and can't delete it.
  r = await a.client.from('profiles').update({ display_name: 'Alice A', country: 'GB' }).eq('id', a.id).select()
  check('owner updates own display name and country', !r.error && r.data?.[0]?.country === 'GB', describe(r))
  r = await a.client.from('profiles').update({ id: 'someone-else' }).eq('id', a.id).select()
  check("owner can't change the profile's id", Boolean(r.error), describe(r))
  r = await a.client.from('profiles').delete().eq('id', a.id).select()
  check("owner can't delete the profile through the Data API", Boolean(r.error), describe(r))

  // Guests get nothing.
  r = await anon.from('profiles').select('*')
  check('guest is refused or sees no profiles', Boolean(r.error) || r.data?.length === 0, describe(r))
} catch (error) {
  failures++
  console.error('ERROR', error.message)
} finally {
  for (const email of Object.values(emails)) {
    try {
      cli(['delete', '--email', email, '--yes'])
    } catch {
      // The user may not have been created.
    }
  }
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll profile RLS checks passed')
process.exit(failures ? 1 : 0)
