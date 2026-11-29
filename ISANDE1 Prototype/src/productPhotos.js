import { inventoryApi } from "./inventoryApi.js";
import { photoProblem, photoType } from "./photoRules.js";
export { photoAccept, photoProblem, matchPhotoFiles } from "./photoRules.js";

export async function uploadPhoto(file) {
  const issue = photoProblem(file);
  if (issue) throw new Error(issue);
  // A renamed or damaged file must be a displayable image before upload.
  const url = URL.createObjectURL(file);
  try {
    await new Promise((resolve, reject) => {
      const picture = new Image();
      picture.onload = () => resolve();
      picture.onerror = () => reject(new Error("This photo could not be opened. Choose another JPG, PNG, or WebP image."));
      picture.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
  const { data } = await inventoryApi.post("/product-photos", file, { headers: { "Content-Type": photoType(file) } });
  return data.photoPath;
}
