const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const crypto = require('crypto');
const { createDatabasePool, initializeDatabase } = require('./database');

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

async function createApp(options = {}) {
  const app = express();
  const pool = createDatabasePool(options);
  await initializeDatabase(pool);

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: '20kb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('combined'));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/health', asyncRoute(async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'healthy', service: 'voting-api', database: 'postgresql', timestamp: new Date().toISOString() });
  }));

  app.get('/api/candidates', asyncRoute(async (_req, res) => {
    const { rows: candidates } = await pool.query(
      'SELECT id, name, role, color, votes FROM candidates ORDER BY id'
    );
    const totalVotes = candidates.reduce((sum, candidate) => sum + candidate.votes, 0);
    res.json({ candidates, totalVotes });
  }));

  app.post('/api/vote', asyncRoute(async (req, res) => {
    const candidateId = Number(req.body.candidateId);
    const clientToken = String(req.body.voterToken || '').trim();
    const voterToken = clientToken || crypto.randomUUID();

    if (!Number.isInteger(candidateId) || candidateId < 1) {
      return res.status(400).json({ error: 'A valid candidateId is required.' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const candidate = await client.query('SELECT id FROM candidates WHERE id = $1 FOR UPDATE', [candidateId]);
      if (candidate.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Candidate not found.' });
      }

      await client.query(
        'INSERT INTO voters (voter_token, candidate_id) VALUES ($1, $2)',
        [voterToken, candidateId]
      );
      await client.query('UPDATE candidates SET votes = votes + 1 WHERE id = $1', [candidateId]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      if (error.code === '23505') {
        return res.status(409).json({ error: 'This browser has already voted.' });
      }
      throw error;
    } finally {
      client.release();
    }

    const { rows: candidates } = await pool.query(
      'SELECT id, name, role, color, votes FROM candidates ORDER BY id'
    );
    res.status(201).json({ message: 'Vote submitted successfully.', voterToken, candidates });
  }));

  app.post('/api/admin/reset', asyncRoute(async (req, res) => {
    const key = req.header('x-admin-key');
    if (!process.env.ADMIN_KEY || key !== process.env.ADMIN_KEY) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM voters');
      await client.query('UPDATE candidates SET votes = 0');
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    res.json({ message: 'Voting data reset successfully.' });
  }));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));
  app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

  app.use((error, _req, res, _next) => {
    console.error(error);
    res.status(500).json({ error: 'Internal server error.' });
  });

  app.locals.pool = pool;
  return app;
}

module.exports = { createApp };
