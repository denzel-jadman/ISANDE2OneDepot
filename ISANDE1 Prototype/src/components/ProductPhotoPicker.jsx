import { useEffect, useRef, useState } from "react";
import { photoAccept, photoProblem } from "../productPhotos.js";

export default function ProductPhotoPicker({ file, existingPath, onChange, onRemove, disabled, label = "Product photo" }) {
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const input = useRef(null);
  useEffect(() => {
    setError("");
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file, existingPath]);
  const source = preview || existingPath;
  return <div className="space-y-2">
    <p className="font-semibold text-sm">{label} <span className="font-normal text-gray-400">(optional)</span></p>
    {source && <img src={source} alt={`${label} preview`} className="h-36 w-44 rounded-card bg-gunmetal object-contain"
      onError={() => setError("This photo could not be displayed. Choose another photo.")} />}
    <label className="block text-sm">
      Choose photo
      <input ref={input} type="file" accept={photoAccept} disabled={disabled} className="block mt-2 max-w-full"
        onChange={(event) => {
          const next = event.target.files[0];
          if (!next) return;
          const issue = photoProblem(next);
          setError(issue);
          if (issue) { event.target.value = ""; return; }
          onChange(next);
        }} />
    </label>
    <p className="text-xs text-gray-400">JPG, PNG, or WebP. Up to 5 MB. Check the preview before saving.</p>
    {file && <p className="text-sm break-words">Selected: {file.name}</p>}
    {source && <button type="button" disabled={disabled} className="text-amber underline text-sm"
      onClick={() => { onRemove(); setError(""); if (input.current) input.current.value = ""; }}>Remove photo</button>}
    {error && <p role="alert" className="text-warning text-sm">{error}</p>}
  </div>;
}
