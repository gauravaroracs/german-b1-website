// Story pictures via the OpenAI Images API (personal key only).
export const IMAGE_MODEL = "gpt-image-1";
export const MAX_STORIES_WITH_IMAGES = 12;

export function buildStoryImagePrompt(story = {}) {
  const scene = String(story.translation || story.text || "").slice(0, 600);
  return `A bright, playful flat illustration in a friendly Material Design style (bold simple shapes, cheerful colours: blue, pink, yellow, green; soft shadows). Show the main scene of this short story. Absolutely no text, letters, signs with words or captions in the image. Story: ${JSON.stringify(scene)}`;
}

/** Keep pictures only on the newest stories so saved data stays small. */
export function trimStoryImages(stories = [], keep = MAX_STORIES_WITH_IMAGES) {
  let kept = 0;
  return (Array.isArray(stories) ? stories : []).map((story) => {
    if (!story?.image) return story;
    kept += 1;
    if (kept <= keep) return story;
    const { image, ...rest } = story;
    return rest;
  });
}

export async function generateStoryImage(apiKey, story, fetchImpl = fetch) {
  if (!apiKey || ["offline-mode", "platform-mode"].includes(apiKey)) throw new Error("Pictures need your personal OpenAI key.");
  const response = await fetchImpl("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: IMAGE_MODEL, prompt: buildStoryImagePrompt(story), size: "1024x1024", quality: "low", output_format: "webp", output_compression: 60, n: 1 }),
  });
  if (!response.ok) {
    let details = "";
    try { details = (await response.json()).error?.message || ""; } catch { /* keep generic */ }
    throw new Error(details || `Picture request failed (HTTP ${response.status}).`);
  }
  const data = await response.json();
  const b64 = data?.data?.[0]?.b64_json;
  if (!b64) throw new Error("The picture came back empty.");
  return `data:image/webp;base64,${b64}`;
}
