import assert from "node:assert/strict";
import test from "node:test";

import { format } from "../../src/scripts/format.ts";

test("wrap and unwrap a selection without losing surrounding text", () => {
  const bold = format("A short note", 2, 7, "bold");
  assert.deepEqual(bold, { text: "**short**", start: 2, end: 7 });
  assert.deepEqual(format("A **short** note", 4, 9, "bold"), { text: "short", start: 0, end: 5, from: 2, to: 11 });
  assert.equal(format("abc", 0, 3, "italic").text, "*abc*");
});

test("empty selection inserts a selected placeholder, links select the address", () => {
  const block = format("", 0, 0, "block");
  assert.equal(block.text, "```text\ncode\n```");
  assert.equal(block.text.slice(block.start, block.end), "code");
  const link = format("site", 0, 4, "link");
  assert.equal(link.text, "[site](https://)");
  assert.equal(link.text.slice(link.start, link.end), "https://");
});

test("fences protect embedded backticks and list formatting handles multiple lines", () => {
  assert.equal(format("a```b", 1, 4, "block").text, "\n\n````text\n```\n````\n\n");
  assert.equal(format("one\ntwo", 0, 7, "list").text, "- one\n- two");
});
