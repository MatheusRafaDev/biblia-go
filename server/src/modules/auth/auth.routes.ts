import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { getDatabase } from '../../db/client.js';
import { env } from '../../config/env.js';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nome deve ter no mínimo 2 caracteres').max(100, 'Nome muito longo'),
  email: z.string().trim().toLowerCase().email('Email inválido'),
  password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres').max(100, 'Senha muito longa'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email inválido'),
  password: z.string().min(1, 'Senha obrigatória'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Senha atual obrigatória'),
  newPassword: z.string().min(6, 'Nova senha deve ter no mínimo 6 caracteres').max(100, 'Senha muito longa'),
});

const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Confirme sua senha para excluir a conta'),
});

const logoutAllSchema = z
  .object({
    keepCurrentSession: z.boolean().optional(),
  })
  .optional();

const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email inválido'),
});

const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email inválido'),
  resetCode: z.string().trim().min(6, 'Código inválido').max(128, 'Código inválido'),
  newPassword: z.string().min(6, 'Nova senha deve ter no mínimo 6 caracteres').max(100, 'Senha muito longa'),
});

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token.trim()).digest('hex');
}

export async function authRoutes(app: FastifyInstance) {
  const db = getDatabase();

  // POST /api/auth/register
  app.post('/register', async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Dados inválidos',
        details: parsed.error.format(),
      });
    }

    const { name, email, password } = parsed.data;

    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(email);
    if (existing) {
      return reply.status(409).send({ error: 'Email já cadastrado' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userId = crypto.randomUUID();
    const tokenVersion = 1;

    try {
      db.prepare('INSERT INTO users (id, name, email, password_hash, token_version) VALUES (?, ?, ?, ?, ?)').run(
        userId,
        name,
        email,
        passwordHash,
        tokenVersion
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('UNIQUE') || message.includes('SQLITE_CONSTRAINT')) {
        return reply.status(409).send({ error: 'Email já cadastrado' });
      }
      throw err;
    }

    const token = app.jwt.sign({ sub: userId, name, email, tv: tokenVersion }, { expiresIn: '7d' });

    return reply.status(201).send({
      user: { id: userId, name, email },
      token,
    });
  });

  // POST /api/auth/login
  app.post('/login', async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Credenciais inválidas',
        details: parsed.error.format(),
      });
    }

    const { email, password } = parsed.data;

    interface UserRow {
      id: string;
      name: string;
      email: string;
      password_hash: string;
      token_version: number;
    }

    const user = db
      .prepare('SELECT id, name, email, password_hash, token_version FROM users WHERE LOWER(email) = LOWER(?)')
      .get(email) as UserRow | undefined;

    if (!user) {
      return reply.status(401).send({ error: 'Email ou senha incorretos' });
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return reply.status(401).send({ error: 'Email ou senha incorretos' });
    }

    const token = app.jwt.sign(
      { sub: user.id, name: user.name, email: user.email, tv: user.token_version ?? 1 },
      { expiresIn: '7d' }
    );

    return reply.send({
      user: { id: user.id, name: user.name, email: user.email },
      token,
    });
  });

  // POST /api/auth/refresh — Silent token renewal for active sessions
  app.post('/refresh', { onRequest: [app.authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const userPayload = request.user as { sub: string };
    const user = db
      .prepare('SELECT id, name, email, token_version FROM users WHERE id = ?')
      .get(userPayload.sub) as { id: string; name: string; email: string; token_version: number } | undefined;

    if (!user) {
      return reply.status(404).send({ error: 'Usuário não encontrado' });
    }

    const token = app.jwt.sign(
      { sub: user.id, name: user.name, email: user.email, tv: user.token_version ?? 1 },
      { expiresIn: '7d' }
    );

    return reply.send({ user: { id: user.id, name: user.name, email: user.email }, token });
  });

  // GET /api/auth/me
  app.get('/me', { onRequest: [app.authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const userPayload = request.user as { sub: string };

    interface UserRow {
      id: string;
      name: string;
      email: string;
      created_at: string;
    }

    const user = db
      .prepare('SELECT id, name, email, created_at FROM users WHERE id = ?')
      .get(userPayload.sub) as UserRow | undefined;

    if (!user) {
      return reply.status(404).send({ error: 'Usuário não encontrado' });
    }

    return reply.send({ user });
  });

  // PATCH /api/auth/password — Change password and revoke all previous tokens via token_version++
  app.patch('/password', { onRequest: [app.authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = changePasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Dados inválidos',
        details: parsed.error.format(),
      });
    }

    const userPayload = request.user as { sub: string };
    const user = db
      .prepare('SELECT id, name, email, password_hash, token_version FROM users WHERE id = ?')
      .get(userPayload.sub) as
      | { id: string; name: string; email: string; password_hash: string; token_version: number }
      | undefined;

    if (!user) {
      return reply.status(404).send({ error: 'Usuário não encontrado' });
    }

    const matches = await bcrypt.compare(parsed.data.currentPassword, user.password_hash);
    if (!matches) {
      return reply.status(401).send({ error: 'Senha atual incorreta' });
    }

    const nextHash = await bcrypt.hash(parsed.data.newPassword, 10);
    const nextVersion = (user.token_version ?? 1) + 1;
    db.prepare('UPDATE users SET password_hash = ?, token_version = ? WHERE id = ?').run(
      nextHash,
      nextVersion,
      user.id
    );

    const freshToken = app.jwt.sign(
      { sub: user.id, name: user.name, email: user.email, tv: nextVersion },
      { expiresIn: '7d' }
    );

    return reply.send({
      success: true,
      message: 'Senha atualizada com sucesso. Outras sessões foram encerradas.',
      token: freshToken,
    });
  });

  // POST /api/auth/logout-all — Revoke all issued tokens by incrementing token_version
  app.post('/logout-all', { onRequest: [app.authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = logoutAllSchema.safeParse(request.body);
    const keepCurrentSession = parsed.success ? Boolean(parsed.data?.keepCurrentSession) : false;

    const userPayload = request.user as { sub: string };
    const user = db
      .prepare('SELECT id, name, email, token_version FROM users WHERE id = ?')
      .get(userPayload.sub) as { id: string; name: string; email: string; token_version: number } | undefined;

    if (!user) {
      return reply.status(404).send({ error: 'Usuário não encontrado' });
    }

    const nextVersion = (user.token_version ?? 1) + 1;
    db.prepare('UPDATE users SET token_version = ? WHERE id = ?').run(nextVersion, user.id);

    if (keepCurrentSession) {
      const freshToken = app.jwt.sign(
        { sub: user.id, name: user.name, email: user.email, tv: nextVersion },
        { expiresIn: '7d' }
      );
      return reply.send({
        success: true,
        message: 'Todas as outras sessões foram encerradas.',
        token: freshToken,
      });
    }

    return reply.send({
      success: true,
      message: 'Todas as sessões foram encerradas.',
    });
  });

  // POST /api/auth/forgot-password — Issue time-limited reset code (hashed at rest)
  app.post('/forgot-password', async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = forgotPasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Email inválido',
        details: parsed.error.format(),
      });
    }

    const { email } = parsed.data;
    const user = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)')
      .get(email) as { id: string } | undefined;

    let devResetCode: string | undefined;

    if (user) {
      // Invalidate any previous unused reset codes for this user
      db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ? AND used_at IS NULL').run(user.id);

      const rawCode = crypto.randomBytes(4).toString('hex').toUpperCase();
      const tokenHash = hashResetToken(rawCode);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();

      db.prepare(
        'INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)'
      ).run(crypto.randomUUID(), user.id, tokenHash, expiresAt);

      if (env.NODE_ENV !== 'production') {
        devResetCode = rawCode;
      } else {
        request.log.info({ userId: user.id }, 'Código de redefinição de senha gerado');
      }
    }

    return reply.send({
      success: true,
      message:
        'Se o e-mail estiver cadastrado, enviamos um código temporário de redefinição válido por 15 minutos.',
      ...(devResetCode ? { devResetCode } : {}),
    });
  });

  // POST /api/auth/reset-password — Verify reset code, update password, and revoke sessions
  app.post('/reset-password', async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = resetPasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Dados de redefinição inválidos',
        details: parsed.error.format(),
      });
    }

    const { email, resetCode, newPassword } = parsed.data;
    const user = db
      .prepare('SELECT id, token_version FROM users WHERE LOWER(email) = LOWER(?)')
      .get(email) as { id: string; token_version: number } | undefined;

    if (!user) {
      return reply.status(400).send({ error: 'Código de redefinição inválido ou expirado' });
    }

    const tokenHash = hashResetToken(resetCode.toUpperCase());
    const resetRow = db
      .prepare(
        `SELECT id, expires_at, used_at FROM password_reset_tokens
         WHERE user_id = ? AND token_hash = ?`
      )
      .get(user.id, tokenHash) as { id: string; expires_at: string; used_at: string | null } | undefined;

    if (!resetRow || resetRow.used_at || Date.parse(resetRow.expires_at) < Date.now()) {
      return reply.status(400).send({ error: 'Código de redefinição inválido ou expirado' });
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    const nextVersion = (user.token_version ?? 1) + 1;
    const nowIso = new Date().toISOString();

    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare('UPDATE users SET password_hash = ?, token_version = ? WHERE id = ?').run(
        nextHash,
        nextVersion,
        user.id
      );
      db.prepare('UPDATE password_reset_tokens SET used_at = ? WHERE id = ?').run(nowIso, resetRow.id);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    return reply.send({
      success: true,
      message: 'Senha redefinida com sucesso. Faça login com sua nova senha.',
    });
  });

  // DELETE /api/auth/me — Permanent account deletion (App Store & Google Play requirement)
  app.delete('/me', { onRequest: [app.authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = deleteAccountSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Confirmação de senha obrigatória',
        details: parsed.error.format(),
      });
    }

    const userPayload = request.user as { sub: string };
    const user = db
      .prepare('SELECT id, password_hash FROM users WHERE id = ?')
      .get(userPayload.sub) as { id: string; password_hash: string } | undefined;

    if (!user) {
      return reply.status(404).send({ error: 'Usuário não encontrado' });
    }

    const matches = await bcrypt.compare(parsed.data.password, user.password_hash);
    if (!matches) {
      return reply.status(401).send({ error: 'Senha incorreta' });
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(user.id);

    return reply.send({ deleted: true, message: 'Conta e dados em nuvem excluídos permanentemente.' });
  });
}
