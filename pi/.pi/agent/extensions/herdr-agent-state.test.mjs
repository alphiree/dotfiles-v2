import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import net from "node:net";
import { setImmediate } from "node:timers/promises";
import { test } from "node:test";

let instance = 0;
async function fixture(t, mode = "tui") {
  const env = { HERDR_ENV: "1", HERDR_SOCKET_PATH: "test-herdr.sock", HERDR_PANE_ID: "w1:p1" };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  // Capture the actual socket reports without contacting a running Herdr pane.
  const reports = [];
  t.mock.method(net, "createConnection", () => {
    const socket = new EventEmitter();
    socket.destroy = () => {};
    socket.write = (line) => {
      reports.push(JSON.parse(line));
      queueMicrotask(() => socket.emit("data", Buffer.from("{}\n")));
    };
    queueMicrotask(() => socket.emit("connect"));
    return socket;
  });
  const { default: extension } = await import(`./herdr-agent-state.ts?test=${++instance}`);
  const events = new EventEmitter();
  const handlers = new Map();
  const ctx = { mode, hasUI: mode !== "print", isIdle: () => true,
    sessionManager: { getSessionId: () => "test-session" } };
  extension({ events, on: (event, handler) => handlers.set(event, handler) });
  const states = () => reports.filter((report) => report.method === "pane.report_agent").map((report) => report.params.state);
  return {
    events, states,
    async emit(event) { await handlers.get(event)?.({}, ctx); await setImmediate(); },
    async busy(active) { events.emit("herdr:busy", { active }); await setImmediate(); },
    async blocked(active) { events.emit("herdr:blocked", { active, label: "Waiting for user answer" }); await setImmediate(); },
  };
}

test("subagent busy holds survive parent settlement until the last hold clears", async (t) => {
  const app = await fixture(t);
  await app.emit("session_start");
  await app.emit("agent_start");
  await app.busy(true);
  await app.busy(true);
  await app.emit("agent_settled");
  assert.equal(app.states().at(-1), "working");
  await app.busy(false);
  assert.equal(app.states().at(-1), "working");
  await app.busy(false);
  assert.deepEqual(app.states(), ["idle", "working", "idle"]);
  // An unmatched release must not make the next hold ineffective.
  await app.busy(false);
  await app.busy(true);
  assert.equal(app.states().at(-1), "working");
  await app.busy(false);
});

test("questions override busy work and clearing a hold does not idle an active parent", async (t) => {
  const app = await fixture(t);
  await app.emit("session_start");
  await app.busy(true);
  await app.blocked(true);
  await app.emit("agent_start");
  await app.emit("agent_settled");
  assert.equal(app.states().at(-1), "blocked");
  await app.blocked(false);
  assert.equal(app.states().at(-1), "working");
  await app.emit("agent_start");
  await app.busy(false);
  assert.equal(app.states().at(-1), "working");
  await app.emit("agent_settled");
  assert.deepEqual(app.states(), ["idle", "working", "blocked", "working", "idle"]);
});

test("restored busy work is retained when published before this hook's session_start", async (t) => {
  const app = await fixture(t);
  await app.busy(true);
  assert.deepEqual(app.states(), []);
  await app.emit("session_start");
  assert.deepEqual(app.states(), ["working"]);
  await app.busy(false);
  assert.deepEqual(app.states(), ["working", "idle"]);
});

test("subagent label replacements do not briefly report idle", async (t) => {
  const app = await fixture(t);
  await app.emit("session_start");
  await app.busy(true);
  // pi-subagents releases and reacquires its hold when the count/label changes.
  app.events.emit("herdr:busy", { active: false });
  app.events.emit("herdr:busy", { active: true, label: "2 subagents" });
  await setImmediate();
  assert.deepEqual(app.states(), ["idle", "working"]);
  await app.busy(false);
  assert.equal(app.states().at(-1), "idle");
});

test("headless children never publish pane state for busy events", async (t) => {
  for (const mode of ["rpc", "print"]) {
    await t.test(mode, async (t) => {
      const app = await fixture(t, mode);
      await app.busy(true);
      await app.emit("session_start");
      await app.emit("agent_start");
      await app.emit("agent_settled");
      await app.busy(false);
      assert.deepEqual(app.states(), []);
    });
  }
});
