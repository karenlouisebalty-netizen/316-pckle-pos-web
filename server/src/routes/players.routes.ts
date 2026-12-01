import { Router } from 'express'
import { v4 as uuid } from 'uuid'
import { getDb } from '../db/database'
import { nowISO } from '../shared/utils'
import { requireAuth, requireRole } from '../middleware/auth'

export const playerRoutes = Router()

function generatePlayerCode(db: ReturnType<typeof getDb>, branchId: string): string {
  const row = db.prepare('SELECT COUNT(*) as n FROM customers WHERE branch_id = ?').get(branchId) as { n: number }
  return '316-P-' + String(row.n + 1).padStart(6, '0')
}

// A nickname only has to be unique once APPROVED (two pending requests may collide — whoever
// gets approved first wins, the other has to pick again). Case-insensitive, mirrors the
// partial unique index in the 019 migration; checked here too so a collision comes back as a
// clear 400 message instead of a raw SQLite constraint error.
function nicknameTaken(db: ReturnType<typeof getDb>, nickname: string, excludeId?: string): boolean {
  const row = db.prepare(`
    SELECT 1 FROM customers
    WHERE nickname_status = 'approved' AND nickname = ? COLLATE NOCASE AND id != ?
  `).get(nickname, excludeId ?? '') as unknown
  return !!row
}

// Empty query returns every player (used by the Players screen's table).
playerRoutes.get('/lookup', requireAuth, (req, res) => {
  const db = getDb()
  const query = String(req.query.q || '')
  if (!query.trim()) {
    return res.json(db.prepare(`SELECT customers.*, (SELECT COUNT(*) FROM open_play_registrations o WHERE o.customer_id = customers.id) AS open_play_count FROM customers ORDER BY date_registered DESC, created_at DESC`).all())
  }
  const like = `%${query}%`
  res.json(db.prepare(`
    SELECT customers.*, (SELECT COUNT(*) FROM open_play_registrations o WHERE o.customer_id = customers.id) AS open_play_count
    FROM customers
    WHERE player_code LIKE ? OR full_name LIKE ? OR contact_number LIKE ? OR nickname LIKE ?
    ORDER BY date_registered DESC, created_at DESC
    LIMIT 8
  `).all(like, like, like, like))
})

playerRoutes.get('/nicknames/pending', requireAuth, (req, res) => {
  const db = getDb()
  res.json(db.prepare(`SELECT * FROM customers WHERE nickname_status = 'pending' ORDER BY updated_at ASC`).all())
})

playerRoutes.get('/:id', requireAuth, (req, res) => {
  const db = getDb()
  const row = db.prepare(`SELECT customers.*, (SELECT COUNT(*) FROM open_play_registrations o WHERE o.customer_id = customers.id) AS open_play_count FROM customers WHERE id = ?`).get(req.params.id)
  if (!row) return res.status(404).json({ error: 'Player not found' })
  res.json(row)
})

playerRoutes.post('/', requireAuth, (req, res) => {
  const db = getDb()
  const data = req.body as any
  if (!data.full_name || !String(data.full_name).trim()) {
    return res.status(400).json({ error: 'Full name is required.' })
  }
  const nickname = data.nickname ? String(data.nickname).trim() : null
  if (nickname && nicknameTaken(db, nickname)) {
    return res.status(400).json({ error: `The nickname "${nickname}" is already taken.` })
  }
  const branch = db.prepare('SELECT id FROM branches LIMIT 1').get() as any
  const id = uuid()
  const now = nowISO()
  db.prepare(`
    INSERT INTO customers
      (id, branch_id, full_name, contact_number, email, total_visits, created_at, updated_at,
       nickname, nickname_status, birthday, emergency_contact_name, emergency_contact_number,
       profile_picture, player_code, status, date_registered)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
  `).run(
    id, branch?.id, String(data.full_name).trim(), data.contact_number || null, data.email || null,
    now, now, nickname, nickname ? 'pending' : 'none', data.birthday || null,
    data.emergency_contact_name || null, data.emergency_contact_number || null,
    data.profile_picture || null, generatePlayerCode(db, branch?.id), now,
  )
  res.json(db.prepare('SELECT * FROM customers WHERE id = ?').get(id))
})

playerRoutes.patch('/:id', requireAuth, (req, res) => {
  const db = getDb()
  const data = req.body as any
  const existing = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id) as any
  if (!existing) return res.status(404).json({ error: 'Player not found' })
  db.prepare(`
    UPDATE customers SET
      full_name = ?, contact_number = ?, email = ?, birthday = ?,
      emergency_contact_name = ?, emergency_contact_number = ?, profile_picture = ?,
      status = ?, updated_at = ?
    WHERE id = ?
  `).run(
    data.full_name ?? existing.full_name,
    data.contact_number ?? existing.contact_number,
    data.email ?? existing.email,
    data.birthday ?? existing.birthday,
    data.emergency_contact_name ?? existing.emergency_contact_name,
    data.emergency_contact_number ?? existing.emergency_contact_number,
    data.profile_picture ?? existing.profile_picture,
    data.status ?? existing.status,
    nowISO(), req.params.id,
  )
  res.json(db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id))
})

playerRoutes.post('/:id/nickname', requireAuth, (req, res) => {
  const db = getDb()
  const nickname = String(req.body?.nickname || '').trim()
  if (!nickname) return res.status(400).json({ error: 'Nickname cannot be empty.' })
  if (nicknameTaken(db, nickname, req.params.id)) {
    return res.status(400).json({ error: `The nickname "${nickname}" is already taken.` })
  }
  db.prepare(`UPDATE customers SET nickname = ?, nickname_status = 'pending', updated_at = ? WHERE id = ?`)
    .run(nickname, nowISO(), req.params.id)
  res.json(db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id))
})

playerRoutes.post('/:id/nickname/approve', requireAuth, requireRole('manager'), (req, res) => {
  const db = getDb()
  const row = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id) as any
  if (!row) return res.status(404).json({ error: 'Player not found' })
  if (row.nickname && nicknameTaken(db, row.nickname, req.params.id)) {
    return res.status(400).json({ error: `"${row.nickname}" was just approved for someone else — ask the player to pick another.` })
  }
  db.prepare(`UPDATE customers SET nickname_status = 'approved', updated_at = ? WHERE id = ?`).run(nowISO(), req.params.id)
  res.json(db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id))
})

// Clears the nickname back to none (rather than leaving a stale "rejected" value sitting
// there) so the player can simply submit a new one — simplest UX for a first pass.
playerRoutes.post('/:id/nickname/reject', requireAuth, requireRole('manager'), (req, res) => {
  const db = getDb()
  db.prepare(`UPDATE customers SET nickname = NULL, nickname_status = 'none', updated_at = ? WHERE id = ?`)
    .run(nowISO(), req.params.id)
  res.json(db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id))
})
