"use client";

import { useEffect, useState } from "react";

// The passage part of a question form: a paragraph and/or image shared by several questions under one number.
// passage: the stored one, if any. count: how many questions use it; while others do, it can't be removed or left empty.
// onFilled(boolean) reports whether there is a paragraph or an image; onFile runs after another image is picked.
export default function PassageFields({ passage, count = 1, accept, onFilled, onFile }) {
  const [open, setOpen] = useState(Boolean(passage));
  const [instruction, setInstruction] = useState(passage?.instruction ?? "");
  const [body, setBody] = useState(passage?.body ?? "");
  const [newImg, setNewImg] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  useEffect(() => () => newImg && URL.revokeObjectURL(newImg), [newImg]);

  const stored = passage?.image && !removeImage;
  const filled = Boolean(open && (body.trim() || newImg || stored));
  useEffect(() => onFilled(filled), [filled, onFilled]);

  // Emptied, not only hidden: what is not posted is removed on save.
  const remove = () => {
    setOpen(false);
    setInstruction("");
    setBody("");
    setNewImg(null);
    setRemoveImage(true);
  };

  if (!open) {
    return (
      <div>
        <input type="hidden" name="passage_edit" value="1" />
        {passage && <input type="hidden" name="remove_passage_image" value="1" />}
        <button type="button" className="link-btn" onClick={() => setOpen(true)}>+ Add shared paragraph / image (one number, several questions)</button>
      </div>
    );
  }
  return (
    <fieldset className="passage-fields stack">
      <input type="hidden" name="passage_edit" value="1" />
      <legend>Shared paragraph / image</legend>
      <div className="muted">
        {count > 1 ? `Shared by ${count} questions. Changes here show in all of them.` : "Shown once, above its questions (a), (b)… After saving you can add the next question for it."}
      </div>
      <label>Instruction (optional)
        <textarea name="passage_instruction" rows={2} maxLength={1000} placeholder="Read the text. Answer questions (a) and (b)." value={instruction} onChange={(e) => setInstruction(e.target.value)} />
      </label>
      <label>Paragraph
        <textarea name="passage_body" rows={6} maxLength={15000} required={!newImg && !stored && (count > 1 || Boolean(instruction.trim()))} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      <label>Paragraph image (optional, PNG/JPG/WebP/GIF, max 4 MB)
        <input
          name="passage_image"
          type="file"
          accept={accept}
          onChange={(e) => {
            const f = e.target.files?.[0];
            setNewImg(f ? URL.createObjectURL(f) : null);
            onFile(e.target.form);
          }}
        />
      </label>
      {(newImg || passage?.image) && (
        <div className="row" style={{ gap: 12 }}>
          {newImg || stored ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={newImg || passage.image} alt="Shared paragraph" style={{ maxHeight: 90, borderRadius: 8 }} />
          ) : (
            <span className="muted">Image will be removed when you save.</span>
          )}
          {!newImg && removeImage && <input type="hidden" name="remove_passage_image" value="1" />}
          {!newImg && (
            <button type="button" className={`sm ${removeImage ? "" : "danger"}`} onClick={() => setRemoveImage((v) => !v)}>
              {removeImage ? "Undo" : "Remove image"}
            </button>
          )}
        </div>
      )}
      {count <= 1 && <div><button type="button" className="sm danger" onClick={remove}>Remove shared paragraph</button></div>}
    </fieldset>
  );
}
