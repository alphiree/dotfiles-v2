import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import path from 'node:path';

const levels = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];

// Native child ceilings are closure-owned, not exposed by ExtensionContext.
// Only the native top-level RPC owner can positively identify an uncapped coordinator.
export async function captureContext(pi, ctx, role, { env = process.env, timeoutMs = 2000 } = {}) {
  if (env.PI_SUBAGENT_CHILD || env.PI_SUBAGENT_RUNNER_PID || env.PI_SUBAGENT_PARENT_SESSION) {
    throw new Error('Capture must run in the top-level coordinator before delegation; native child ceilings are unavailable');
  }
  if (typeof role !== 'string' || !role.trim()) throw new Error('Explicit intended role required');
  const sessionId = ctx.sessionManager.getSessionId();
  if (!sessionId) throw new Error('Live session identity unavailable');
  const requestId = randomUUID();
  const reply = await new Promise((resolve, reject) => {
    let unsubscribe;
    const timer = setTimeout(() => {
      unsubscribe?.();
      reject(new Error('Native top-level session owner unavailable; cannot establish inherited ceiling'));
    }, timeoutMs);
    unsubscribe = pi.events.on(`subagents:rpc:v1:reply:${requestId}`, value => {
      clearTimeout(timer);
      unsubscribe?.();
      resolve(value);
    });
    try {
      pi.events.emit('subagents:rpc:v1:request', { version: 1, requestId, method: 'ping' });
    } catch (error) {
      clearTimeout(timer); unsubscribe?.(); reject(error);
    }
  });
  if (reply?.version !== 1 || reply.requestId !== requestId || reply.success !== true ||
      reply.data?.version !== 1 || reply.data.session?.sessionId !== sessionId ||
      reply.data.session.cwd !== ctx.cwd || ctx.sessionManager.getSessionId() !== sessionId) {
    throw new Error('Native top-level session owner does not match live capture context');
  }
  const model = ctx.model;
  const thinking = ctx.thinkingLevel;
  if (!model?.provider || !model.id || !levels.includes(thinking) || !path.isAbsolute(ctx.cwd) ||
      !Array.isArray(ctx.scopedModels) || typeof ctx.isProjectTrusted !== 'function') {
    throw new Error('Live model/thinking/scope/trust unavailable; no saved-default fallback');
  }
  const scoped_models = ctx.scopedModels.map(entry => {
    if (!entry.model?.provider || !entry.model.id) throw new Error('Live scoped model identity unavailable');
    return `${entry.model.provider}/${entry.model.id}`;
  });
  const trusted = ctx.isProjectTrusted();
  if (typeof trusted !== 'boolean') throw new Error('Live project trust unavailable');
  return { config_cwd: ctx.cwd, context: { role, parent: { provider: model.provider, id: model.id, thinking },
    scoped_models, project_trusted: trusted, inherited_thinking_ceiling: null } };
}

export async function saveContext(pi, ctx, args, options) {
  if (!args || Object.keys(args).some(key => !['output', 'role'].includes(key)) ||
      typeof args.output !== 'string' || !path.isAbsolute(args.output)) {
    throw new Error('Use {"output":"/absolute/new-context.json","role":"worker"}; parent directory must exist');
  }
  const snapshot = await captureContext(pi, ctx, args.role, options);
  // Explicit invocation only. Exclusive creation refuses files and symlinks; no mkdir or overwrite.
  await fs.writeFile(args.output, JSON.stringify(snapshot, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  return snapshot;
}
