export const photoAccept = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";
export const maxPhotoBytes = 5 * 1024 * 1024;

export function photoType(file) {
  const extension = file.name.split(".").pop().toLowerCase();
  return file.type || { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" }[extension];
}

export function photoProblem(file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(photoType(file))) {
    return "Choose a JPG, PNG, or WebP photo. For an iPhone HEIC photo, export it as JPG first.";
  }
  if (!file.size || file.size > maxPhotoBytes) return "Choose a photo up to 5 MB.";
  return "";
}

export function photoMatchKey(value) {
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function matchPhotoFiles(products, files) {
  const matches = Object.create(null);
  const keyFor = (file) => photoMatchKey(file.name.replace(/\.[^.]+$/, ""));
  for (const product of products) {
    const skuMatches = files.filter((file) => keyFor(file) === photoMatchKey(product.sku));
    const nameMatches = files.filter((file) => keyFor(file) === photoMatchKey(product.name)
      && products.filter((row) => photoMatchKey(row.name) === keyFor(file)).length === 1);
    const candidates = skuMatches.length ? skuMatches : nameMatches;
    // Ambiguous filenames must be chosen by the owner, never guessed.
    if (candidates.length === 1) matches[product.sku] = candidates[0];
  }
  return matches;
}
