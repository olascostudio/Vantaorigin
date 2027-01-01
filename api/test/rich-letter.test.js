// A letter written in one go, rather than assembled out of blocks.
//
// The thing that matters is that it survives Gmail. Gmail throws stylesheets
// away, so every element has to carry its own styling or the letter arrives
// as black Times New Roman on a white page.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL = "pglite://.pglite-rich-letter-test";
process.env.NODE_ENV = "test";
process.env.EMAIL_DRIVER = "console";

const { renderIssue } = await import("../src/emails/issue.js");

const written = (html) =>
  renderIssue({
    subject: "A letter",
    preheader: "",
    blocks: [{ type: "rich", html }],
  });

test("the writing arrives with its styling on each element", () => {
  const { html } = written(
    "<h2>A heading</h2><p>Some words with <strong>weight</strong> and a <a href=\"https://www.vantaorigin.com\">link</a>.</p><ul><li>One</li></ul>"
  );

  // Not a stylesheet: the style is on the tag itself.
  assert.match(html, /<h2 style="[^"]*font-size:22px/);
  assert.match(html, /<p style="[^"]*line-height:1\.65/);
  assert.match(html, /<a href="https:\/\/www\.vantaorigin\.com" style="[^"]*text-decoration:underline/);
  assert.match(html, /<ul style="[^"]*padding-left:22px/);
  assert.match(html, /<li style="margin:0 0 6px;">One<\/li>/);
});

test("a style the writer set themselves is left alone", () => {
  const { html } = written('<p style="color:#ff0000">Red on purpose</p>');
  assert.match(html, /<p style="color:#ff0000">Red on purpose<\/p>/);
  assert.ok(!/color:#ff0000[^"]*line-height/.test(html));
});

test("nothing that runs survives the trip", () => {
  const { html } = written(
    '<p onclick="steal()">Hello</p><script>bad()</script><a href="javascript:go()">x</a>'
  );
  assert.ok(!html.includes("<script"), html);
  assert.ok(!html.includes("onclick"), html);
  assert.ok(!html.includes("javascript:"), html);
  assert.match(html, /Hello/);
});

test("the plain part carries the words for anyone reading text only", () => {
  const { text } = written("<h2>A heading</h2><p>And a sentence under it.</p>");
  assert.match(text, /A heading/);
  assert.match(text, /And a sentence under it/);
  assert.ok(!text.includes("<"), text);
});

test("letters written the old way still render", () => {
  const { html, text } = renderIssue({
    subject: "An older letter",
    preheader: "",
    blocks: [
      { type: "heading", text: "Still here" },
      { type: "text", text: "Assembled out of blocks, and unchanged." },
    ],
  });

  assert.match(html, /Still here/);
  assert.match(text, /Assembled out of blocks/);
});

test("the plain part keeps its paragraphs, lists and addresses", () => {
  const { text } = written(
    '<h2>Hello &amp; welcome</h2><p>Read <a href="https://www.vantaorigin.com/x?a=1&amp;b=2">this</a> or write to <a href="mailto:hello@vantaorigin.com">hello@vantaorigin.com</a>.</p><ul><li>One</li><li>Two</li></ul>'
  );
  assert.equal(
    text,
    "Hello & welcome\n\nRead this (https://www.vantaorigin.com/x?a=1&b=2) or write to hello@vantaorigin.com.\n\n- One\n- Two"
  );
});

test("the banner is there unless it was taken off", () => {
  const blocks = [{ type: "rich", html: "<p>Hi</p>" }];
  assert.match(renderIssue({ blocks }).html, /daily\.jpg/);
  assert.match(renderIssue({ blocks, banner: true }).html, /daily\.jpg/);
  const bare = renderIssue({ blocks, banner: false }).html;
  assert.doesNotMatch(bare, /daily\.jpg|masthead\.png|VantaOrigin Daily/);
  assert.match(bare, /Connect with us/);
});

test("the plain part reads accents and keeps an odd address whole", () => {
  const { text } = written(
    '<p>Caf&eacute; &ldquo;terms&rdquo;, we&rsquo;re adding a &pound;5 fee&hellip;&nbsp;See <a href="https://x.test/it\'s-here">this</a>, 3 &lt; 5.</p>'
  );
  assert.equal(text, "Café “terms”, we’re adding a £5 fee… See this (https://x.test/it's-here), 3 < 5.");
});

test("the plain part keeps the parts of pasted code apart", () => {
  const { text } = written("<section>One</section><section>Two</section><center>Three</center><dl><dt>Four</dt><dd>Five</dd></dl>");
  assert.equal(text, "One\n\nTwo\n\nThree\n\nFour\n\nFive");
});

test("broken markup does not hold the server up", () => {
  for (const broken of ['<a href="', '<a href="https://x.test">', "<a <b"]) {
    const start = Date.now();
    written(broken.repeat(Math.ceil(12_000 / broken.length)));
    assert.ok(Date.now() - start < 1500, `${broken} took ${Date.now() - start}ms`);
  }
});
