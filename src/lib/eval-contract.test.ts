import assert from "node:assert/strict";
import { test } from "node:test";
import { evalMessageResponse, evalStartResponse } from "./eval-contract";

test("eval start JSON matches the contest contract", () => {
  const body = evalStartResponse("conv-1", ["Hi, Dellivery here."]);
  assert.deepEqual(Object.keys(body).sort(), ["conversation_id", "messages"]);
  assert.equal(body.conversation_id, "conv-1");
  assert.deepEqual(body.messages, [{ text: "Hi, Dellivery here." }]);
});

test("eval message JSON is messages[{text}] only", () => {
  const body = evalMessageResponse(["You are opted out. We will not message you again."]);
  assert.deepEqual(Object.keys(body), ["messages"]);
  assert.equal(body.messages[0].text.length > 0, true);
});
