import { Type } from '@earendil-works/pi-ai';
import { defineTool, type ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { captureContext, saveContext } from './capture.mjs';

export default function (pi: ExtensionAPI) {
  pi.registerTool(defineTool({
    name: 'skill_creator_context',
    label: 'Skill creator context',
    description: 'Capture nonsecret live Pi role-resolution context in the top-level coordinator before delegation. Returns configure input, never credentials. Child/runner sessions fail closed.',
    parameters: Type.Object({ role: Type.String({ description: 'Exact configured role, for example worker' }) }),
    outputSchema: Type.Object({ config_cwd: Type.String(), context: Type.Object({ role: Type.String(),
      parent: Type.Object({ provider: Type.String(), id: Type.String(), thinking: Type.String() }),
      scoped_models: Type.Array(Type.String()), project_trusted: Type.Boolean(), inherited_thinking_ceiling: Type.Null(),
    }) }),
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    async execute(_id, params, _signal, _onUpdate, ctx) {
      const snapshot = await captureContext(pi, ctx, params.role);
      return { content: [{ type: 'text', text: JSON.stringify(snapshot) }], details: snapshot, structuredContent: snapshot };
    },
  }));
  pi.registerCommand('skill-creator-context', {
    description: 'Save live configure input without inference: {"output":"/absolute/new-context.json","role":"worker"}',
    async handler(args, ctx) {
      const input = JSON.parse(args);
      await saveContext(pi, ctx, input);
      ctx.ui.notify('Skill creator context captured: ' + input.output, 'info');
    },
  });
}
