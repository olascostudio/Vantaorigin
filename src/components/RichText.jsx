// One editor, for articles and for letters.
//
// Self-hosted on purpose: the skin, the icons and every plugin are imported
// here and bundled, so the editor never calls out to a CDN, needs no API key,
// and keeps working if someone else's service has a bad day. TinyMCE is GPL
// when it is self-hosted, which is what `license_key: "gpl"` declares.
//
// It is heavy -- a few hundred kilobytes -- so nothing imports this file
// directly. The two screens that need it load it with React.lazy, and a
// reader who never opens the dashboard never pays for it.
import { useRef } from "react";
import { Editor } from "@tinymce/tinymce-react";

import "tinymce/tinymce";
import "tinymce/models/dom";
import "tinymce/themes/silver";
import "tinymce/icons/default";

// The skin, as CSS we put on the page ourselves.
//
// There is a skin.js beside these files, and importing it looks like the
// obvious thing to do. It is not: it calls tinymce.Resource.add, which only
// registers the CSS for TinyMCE to fetch later, and `skin: false` below tells
// TinyMCE never to ask. The two cancel each other out and the editor renders
// with no styling at all: a default 300x150 iframe inside a full width box,
// which looks like a dead grey rectangle nobody can type in.
//
// So the CSS is imported as text and injected directly. No resource lookup,
// nothing fetched at runtime, and it either works or the build fails.
import skinCss from "tinymce/skins/ui/oxide-dark/skin.min.css?inline";
import contentUiCss from "tinymce/skins/ui/oxide-dark/content.min.css?inline";
import contentBaseCss from "tinymce/skins/content/dark/content.min.css?inline";
import lightSkinCss from "tinymce/skins/ui/oxide/skin.min.css?inline";
import lightContentUiCss from "tinymce/skins/ui/oxide/content.min.css?inline";

import "tinymce/plugins/advlist";
import "tinymce/plugins/autolink";
import "tinymce/plugins/code";
import "tinymce/plugins/image";
import "tinymce/plugins/link";
import "tinymce/plugins/lists";
import "tinymce/plugins/media";
import "tinymce/plugins/quickbars";
import "tinymce/plugins/searchreplace";
import "tinymce/plugins/table";
import "tinymce/plugins/wordcount";

import { api } from "../data/api.js";

// The editing surface is made to look like the page the writing ends up on,
// so what is written is what is seen rather than a white box pretending.
const CONTENT_STYLE = `
  body {
    background: #141a27;
    color: #e8ecf5;
    font-family: Sora, ui-sans-serif, system-ui, sans-serif;
    font-size: 17px;
    line-height: 1.75;
    padding: 20px 22px;
    margin: 0;
  }
  h1, h2, h3, h4 { color: #ffffff; font-weight: 800; line-height: 1.25; margin: 1.6em 0 0.5em; }
  h1 { font-size: 30px } h2 { font-size: 25px } h3 { font-size: 21px }
  p { margin: 0 0 1.15em }
  a { color: #8ab4ff }
  blockquote {
    margin: 1.5em 0; padding: 2px 0 2px 18px;
    border-left: 3px solid #e0208c; color: #c7cede; font-style: italic;
  }
  img { max-width: 100%; height: auto; border-radius: 14px }
  figure { margin: 1.6em 0 } figcaption { color: #96a0b5; font-size: 14px; text-align: center }
  code {
    background: #0f1420; border: 1px solid rgba(255,255,255,0.12);
    border-radius: 6px; padding: 1px 6px; font-size: 15px;
  }
  pre { background: #0f1420; border-radius: 12px; padding: 16px; overflow: auto }
  table { border-collapse: collapse; width: 100% }
  table td, table th { border: 1px solid rgba(255,255,255,0.18); padding: 8px 10px }
  hr { border: 0; border-top: 1px solid rgba(255,255,255,0.18); margin: 2em 0 }
`;

// Enough to write an article with, and no more. The old letter editor asked
// people to assemble a page out of blocks; this asks them to write.
const TOOLBAR =
  "undo redo | blocks | bold italic underline strikethrough | " +
  "bullist numlist blockquote | link image media table | alignleft aligncenter | removeformat code";

// What a creator gets when writing an email. No code view, no tables and no
// video, because mail apps drop them, and the picture button opens the phone's
// photos straight away instead of a form asking for an address.
const SIMPLE_TOOLBAR =
  "blocks | bold italic underline | bullist numlist blockquote | link quickimage | undo redo";

// Creator screens are neutral black where the admin's writing pages are navy.
const SIMPLE_STYLE = `
  body { background: #0a0a0a; color: #e5e5e5; font-family: Inter, sans-serif; font-size: 16px; line-height: 1.7; padding: 16px; }
  a { color: #ff6aa9 }
  body > :first-child { margin-top: 0 }
  .mce-content-body:not([dir=rtl])[data-mce-placeholder]:not(.mce-visualblocks)::before { color: #8a8a8a; left: 16px; right: 16px; }
  blockquote { border-left-color: #fc187b; color: #d4d4d4 }
`;

// Letters and announcements land on white paper, so they are written on it.
// Said after the article's styling, and in the colours the email uses.
const LIGHT_STYLE = `
  body { background: #ffffff; color: #39435a; font-family: Helvetica, Arial, sans-serif; font-size: 16px; line-height: 1.65; }
  h1, h2, h3, h4, strong { color: #1b2233 }
  body > :first-child { margin-top: 0 }
  a { color: #df1871 }
  blockquote { border-left-color: #df1871; color: #39435a }
  figcaption { color: #677181 }
  code, pre { background: #f4f5f7; border-color: #e4e7ec }
  table td, table th { border-color: #e4e7ec }
  hr { border-top-color: #e4e7ec }
  .mce-content-body:not([dir=rtl])[data-mce-placeholder]:not(.mce-visualblocks)::before { color: #677181; left: 22px; right: 22px; }
`;

// The toolbar to match. Scoped to the wrapper, so an admin's editor on the
// same visit keeps its own colours.
const SIMPLE_SKIN = `
  .simple-editor .tox.tox-tinymce { border: 1px solid rgba(255,255,255,0.2); border-radius: 12px; }
  .simple-editor .tox .tox-editor-header, .simple-editor .tox .tox-toolbar-overlord,
  .simple-editor .tox .tox-toolbar, .simple-editor .tox .tox-toolbar__primary,
  .simple-editor .tox .tox-statusbar { background: #1c1c1c; }
  .simple-editor .tox .tox-edit-area__iframe { background: #0a0a0a; }
  .simple-editor .tox .tox-toolbar__group { padding: 0 4px; }
  .simple-editor .tox .tox-tbtn { min-width: 36px; height: 40px; background: #1c1c1c; }
  .simple-editor .tox .tox-tbtn--select { width: 116px; background: #2b2b2b; }
  .simple-editor .tox .tox-tbtn:hover, .simple-editor .tox .tox-tbtn--enabled { background: #3c3c3c; }
`;

// The editor's own styling belongs to the page, not to one editor, so there
// is one tag however many editors open. No screen shows a light editor beside
// a dark one, so the tag wears whichever was opened last.
const SKIN_TAG = "tinymce-skin";
const wearTheSkin = (light) => {
  if (typeof document === "undefined") return;
  const wanted = light ? "light" : "dark";
  let tag = document.getElementById(SKIN_TAG);
  if (tag?.dataset.skin === wanted) return;
  if (!tag) {
    tag = document.createElement("style");
    tag.id = SKIN_TAG;
    document.head.appendChild(tag);
  }
  tag.dataset.skin = wanted;
  tag.textContent = (light ? lightSkinCss : skinCss) + SIMPLE_SKIN;
};

export default function RichText({
  value,
  onChange,
  folder = "blog",
  height = 560,
  placeholder = "Start writing…",
  simple = false,
  light = false,
  onPicture,
  label,
}) {
  const ref = useRef(null);
  wearTheSkin(light);

  // A picture dropped into the article goes to the same place every other
  // upload goes, and comes back as a URL the post can keep.
  const uploadPicture = (blobInfo) =>
    (onPicture
      ? onPicture(blobInfo.blob())
      : api.upload(`/uploads?folder=${folder}`, blobInfo.blob())
    )
      .then(({ url }) => {
        if (!url) throw new Error("The upload came back without an address");
        return url;
      })
      .catch((error) => {
        // TinyMCE shows whatever this rejects with, so it has to read like a
        // sentence rather than a stack trace.
        throw new Error(error?.message || "That picture would not upload");
      });

  const editor = (
    <Editor
      licenseKey="gpl"
      onInit={(_event, editor) => {
        ref.current = editor;
      }}
      value={value}
      onEditorChange={onChange}
      init={{
        height,
        menubar: false,
        branding: false,
        promotion: false,
        statusbar: true,
        resize: true,
        placeholder,
        // The skin and content CSS are bundled above, so TinyMCE must not try
        // to fetch them by name.
        skin: false,
        content_css: false,
        // Inside the editing frame: TinyMCE's own base styling first, then
        // the way an article actually looks on the site.
        content_style: [
          contentBaseCss,
          light ? lightContentUiCss : contentUiCss,
          CONTENT_STYLE,
          simple ? SIMPLE_STYLE : "",
          light ? LIGHT_STYLE : "",
        ].join("\n"),
        plugins: simple
          ? "autolink image link lists quickbars wordcount"
          : "advlist autolink code image link lists media quickbars searchreplace table wordcount",
        toolbar: simple ? SIMPLE_TOOLBAR : TOOLBAR,
        ...(simple ? {
              // Said twice because a touch screen otherwise gets a toolbar that
              // scrolls sideways, with the link and picture buttons out of sight.
              toolbar_mode: "wrap",
              mobile: { toolbar_mode: "wrap" },
              elementpath: false,
            } : {}),
        ...(label ? { iframe_aria_text: label } : {}),
        block_formats: "Paragraph=p; Heading=h2; Subheading=h3; Small heading=h4",
        // Selecting text offers the few things worth doing to it.
        quickbars_selection_toolbar: "bold italic link blockquote",
        quickbars_insert_toolbar: false,
        contextmenu: false,
        image_caption: true,
        image_dimensions: false,
        // Pasting from a document brings the words, not the other site's fonts.
        paste_as_text: false,
        paste_webkit_styles: "none",
        images_upload_handler: uploadPicture,
        automatic_uploads: true,
        file_picker_types: "image",
        link_default_target: "_blank",
        link_title: false,
        convert_urls: false,
      }}
    />
  );

  return simple ? <div className="simple-editor">{editor}</div> : editor;
}
