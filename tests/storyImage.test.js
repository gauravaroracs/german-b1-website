import test from "node:test";
import assert from "node:assert/strict";
import { buildStoryImagePrompt, generateStoryImage, trimStoryImages } from "../src/storyImage.js";

test("prompt asks for no text and includes the story", () => {
  const prompt = buildStoryImagePrompt({ translation: "Lena waits for the train." });
  assert.match(prompt, /no text/);
  assert.match(prompt, /Lena waits/);
});

test("only the newest stories keep pictures", () => {
  const stories = [{ id: 1, image: "a" }, { id: 2 }, { id: 3, image: "b" }, { id: 4, image: "c" }];
  assert.deepEqual(trimStoryImages(stories, 2).map((story) => Boolean(story.image)), [true, false, true, false]);
});

test("image request needs a personal key and returns a data URL", async () => {
  await assert.rejects(generateStoryImage("platform-mode", {}), /personal OpenAI key/);
  const fake = async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/images/generations");
    assert.equal(JSON.parse(options.body).n, 1);
    return { ok: true, json: async () => ({ data: [{ b64_json: "QUJD" }] }) };
  };
  assert.equal(await generateStoryImage("sk-test", { text: "x" }, fake), "data:image/webp;base64,QUJD");
});
