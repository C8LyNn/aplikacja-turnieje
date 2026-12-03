/**
 * Library thumbnails: public/thumbs/<effect-id>.webp, made from the effect itself by scripts/make-thumbnails.mjs.
 * BASE_URL keeps them working both on the dev server ("/") and inside the tournament site ("/stream/animated-effects/").
 */
export function effectThumbnailUrl(effectId: string): string {
  return `${import.meta.env.BASE_URL}thumbs/${encodeURIComponent(effectId)}.webp`;
}
