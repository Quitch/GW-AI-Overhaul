"use strict";

// gw_play/coop_loadout_install.js, run as the scene runs it: on PA 124753 and
// later the host answers a co-op viewer's loadout request with GWO's build,
// and reads the race the viewer reported just before it in campaign-queue
// order. See coop.md, "Loadouts built on the host".

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { MOD_ROOT, REPO_ROOT } = require("../scripts/lib/amd-loader.js");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const { createFakeJQuery } = require("../scripts/lib/fake-jquery.js");
const { runSceneScript } = require("../scripts/lib/scene-script.js");

const SCRIPT = MOD_ROOT + "/gw_play/coop_loadout_install.js";

const stubs = createGlobalStubs();
afterEach(() => stubs.restoreGlobals());

// The host's scene as PA 124753 builds it, or 124731 with `public`. The
// campaign queue runs an apply only when the test drains it, as the real one
// runs it after those queued before.
function runScene(options) {
  const opts = options || {};
  const scene = {
    queue: [],
    handlers: {},
    stockAnswers: [],
    answers: [],
    errors: [],
    requested: [],
  };
  const stockBuild = () => "stock build";
  const model = {
    buildCoopPlayerStartingInventory: stockBuild,
    registerCampaignViewerOperatorHandler: (type, handler) => {
      scene.handlers[type] = handler;
    },
    enqueueGwCampaignStateApply: (label, apply) => {
      scene.queue.push({ label, apply });
    },
  };
  if (!opts.public) {
    model.answerCoopPlayerLoadoutRequest = (request) => {
      scene.stockAnswers.push(request);
    };
  }
  scene.model = model;
  scene.stockBuild = stockBuild;
  scene.drain = () => {
    while (scene.queue.length) {
      scene.queue.shift().apply();
    }
  };
  scene.report = (clientId, race) =>
    scene.queue.push({
      label: "viewer_operator:gwo_loadout_race",
      apply: () =>
        scene.handlers.gwo_loadout_race({
          type: "gwo_loadout_race",
          client_id: clientId,
          payload: { race },
        }),
    });

  stubs.setGlobal("$", createFakeJQuery({ sync: true }));
  stubs.setGlobal("model", model);
  stubs.setGlobal("console", {
    error: (text) => scene.errors.push(text),
  });
  stubs.setGlobal("requireGW", (ids, onLoad, onError) => {
    scene.requested.push(ids);
    scene.load = () =>
      onLoad({
        create: () => ({
          build: "gwo build",
          answer: (request, reported) =>
            scene.answers.push({ request, reported }),
        }),
      });
    scene.fail = () =>
      onError({ requireModules: ids, message: "Script error" });
  });

  runSceneScript(SCRIPT);
  return scene;
}

describe("the co-op loadout install", () => {
  it("is a gw_play scene script", () => {
    const modinfo = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, "modinfo.json"), "utf8")
    );
    assert.ok(modinfo.scenes.gw_play.includes(SCRIPT));
  });

  it("does nothing before PA 124753, where the viewer builds its own", () => {
    const scene = runScene({ public: true });

    assert.deepEqual(scene.handlers, {});
    assert.deepEqual(scene.requested, []);
    assert.equal(scene.model.answerCoopPlayerLoadoutRequest, undefined);
  });

  it("answers at once with GWO's build, and the race the viewer reported before its request", async () => {
    const scene = runScene();
    scene.load();
    const request = { client_id: 7, loadout_card_id: "gwc_start_air" };

    // A queued apply runs first, as a busy queue would: the report lands
    // behind it, and the request's read behind the report.
    scene.queue.push({ label: "snapshot", apply: () => {} });
    scene.report(7, "legion");
    scene.model.answerCoopPlayerLoadoutRequest(request);
    assert.equal(scene.answers.length, 1);
    assert.equal(scene.answers[0].request, request);
    assert.deepEqual(
      scene.queue.map((each) => each.label),
      ["snapshot", "viewer_operator:gwo_loadout_race", "gwo_player_loadout"]
    );

    scene.drain();
    assert.equal(await scene.answers[0].reported, "legion");
    assert.deepEqual(scene.stockAnswers, []);
    assert.equal(scene.model.buildCoopPlayerStartingInventory, "gwo build");
  });

  it("reads each report once, and only the viewer's own", async () => {
    const scene = runScene();
    scene.load();

    scene.report(7, "legion");
    scene.report(8, "bugs");
    scene.model.answerCoopPlayerLoadoutRequest({ client_id: 7 });
    scene.model.answerCoopPlayerLoadoutRequest({ client_id: 7 });
    scene.drain();

    assert.deepEqual(
      await Promise.all(scene.answers.map((each) => each.reported)),
      ["legion", undefined]
    );
  });

  it("waits for its module to answer a request made before it loads", async () => {
    const scene = runScene();

    scene.report(7, "legion");
    scene.model.answerCoopPlayerLoadoutRequest({ client_id: 7 });
    scene.drain();
    assert.deepEqual(scene.answers, []);

    scene.load();
    assert.equal(scene.answers.length, 1);
    assert.deepEqual(scene.answers[0].request, { client_id: 7 });
    assert.equal(await scene.answers[0].reported, "legion");
  });

  it("leaves stock's answer and build in place when its module fails to load", () => {
    const scene = runScene();
    scene.model.answerCoopPlayerLoadoutRequest({ client_id: 7 });

    scene.fail();

    assert.deepEqual(scene.stockAnswers, [{ client_id: 7 }]);
    assert.equal(
      scene.model.buildCoopPlayerStartingInventory,
      scene.stockBuild
    );
    assert.match(scene.errors[0], /co-op loadout builder not loaded/);
  });
});
