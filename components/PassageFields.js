"use client";

import { useEffect, useRef, useState } from "react";
import { parseYouTubeId } from "@/lib/youtube";

// The passage part of a question form: a paragraph, image and/or YouTube video shared by several questions under one number.
// passage: the stored one, if any. count: how many questions use it; while others do, it can't be removed.
// open: whether the question has one. onClose removes it, null (the add form, where the paragraph also gets more room) leaves that button out; onFile runs after the picked image changes.
// While open, it needs at least one of these or an instruction. onFilled(boolean) reports whether there is one.
export default function PassageFields({ passage, count = 1, accept, open, onClose, onFile, onFilled }) {
  const [instruction, setInstruction] = useState(passage?.instruction ?? "");
  const [instructionOpen, setInstructionOpen] = useState(Boolean(passage?.instruction));
  const [body, setBody] = useState(passage?.body ?? "");
  const [video, setVideo] = useState(passage?.videoId ?? "");
  const [videoOpen, setVideoOpen] = useState(Boolean(passage?.videoId));
  const [newImg, setNewImg] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const imageInput = useRef(null);
  useEffect(() => () => newImg && URL.revokeObjectURL(newImg), [newImg]);

  const stored = passage?.image && !removeImage;
  const filled = Boolean(instruction.trim() || body || newImg || stored || parseYouTubeId(video));
  useEffect(() => onFilled(filled), [filled, onFilled]);
  // A typed link counts here even if it is wrong: its own field then says so.
  const bodyInput = useRef(null);
  const empty = !instruction.trim() && !body && !newImg && !stored && !video.trim();
  useEffect(() => bodyInput.current?.setCustomValidity(empty ? "Add a paragraph, an image, a YouTube link or an instruction." : ""), [empty, open]);

  // Emptied, not only hidden: what is not posted is removed on save.
  const remove = () => {
    setInstruction("");
    setInstructionOpen(false);
    setBody("");
    setVideo("");
    setVideoOpen(false);
    setNewImg(null);
    setRemoveImage(true);
    onClose();
  };

  if (!open) {
    return (
      <>
        <input type="hidden" name="passage_edit" value="1" />
        {passage && <input type="hidden" name="remove_passage_image" value="1" />}
      </>
    );
  }
  return (
    <div className="passage-fields stack" role="group" aria-label="Shared">
      <input type="hidden" name="passage_edit" value="1" />
      <div className="row between" style={{ flexWrap: "nowrap" }}>
        <div><strong>Shared</strong> <span className="muted">{count > 1 ? `Shared by ${count} questions` : "for questions (a), (b)…"}</span></div>
        {onClose && count <= 1 && <button type="button" className="opt-del" aria-label="Remove shared" onClick={remove}>×</button>}
      </div>
      {instructionOpen && (
        <label>Instruction
          <textarea name="passage_instruction" rows={2} maxLength={1000} autoFocus={!passage?.instruction} placeholder="Read the text. Answer questions (a) and (b)." value={instruction} onChange={(e) => setInstruction(e.target.value)} />
        </label>
      )}
      {/* Only spaces count as empty, as on the server. */}
      <textarea ref={bodyInput} name="passage_body" rows={4} style={onClose ? { height: 75 } : undefined} maxLength={15000} autoFocus={!passage} aria-label="Paragraph" placeholder="Paste the paragraph here, or add an image or video" value={body} onChange={(e) => setBody(e.target.value.trim() ? e.target.value : "")} />
      <div className="q-extras">
        <label className="file-btn" title="PNG, JPG, WebP or GIF, at most 4 MB">{newImg || stored ? "Change image" : "+ Image"}
          <input
            ref={imageInput}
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
        {!videoOpen && <button type="button" className="sm" onClick={() => setVideoOpen(true)}>+ YouTube video</button>}
        {!instructionOpen && <button type="button" className="sm" onClick={() => setInstructionOpen(true)}>+ Instruction</button>}
      </div>
      {videoOpen && (
        <div className="q-video">
          <label>YouTube link
            <input
              name="passage_video"
              autoFocus={!passage?.videoId}
              placeholder="https://www.youtube.com/watch?v=..."
              value={video}
              onChange={(e) => {
                setVideo(e.target.value);
                e.target.setCustomValidity(e.target.value.trim() && !parseYouTubeId(e.target.value) ? "Enter a valid YouTube link." : "");
              }}
            />
          </label>
          <button type="button" className="opt-del" aria-label="Remove paragraph video" onClick={() => { setVideo(""); setVideoOpen(false); }}>×</button>
        </div>
      )}
      {(newImg || passage?.image) && (
        <div className="row" style={{ gap: 12 }}>
          {newImg || stored ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={newImg || passage.image} alt="Shared" style={{ maxHeight: 90, borderRadius: 8 }} />
          ) : (
            <span className="muted">Image will be removed when you save.</span>
          )}
          {!newImg && removeImage && <input type="hidden" name="remove_passage_image" value="1" />}
          {newImg ? (
            <button
              type="button"
              className="sm danger"
              onClick={() => {
                imageInput.current.value = "";
                onFile(imageInput.current.form);
                setNewImg(null);
              }}
            >
              {passage?.image ? "Undo" : "Remove image"}
            </button>
          ) : (
            <button type="button" className={`sm ${removeImage ? "" : "danger"}`} onClick={() => setRemoveImage((v) => !v)}>
              {removeImage ? "Undo" : "Remove image"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
