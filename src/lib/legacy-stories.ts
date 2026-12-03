import archive from "../../content/legacy-stories.json";

export type LegacyChapter = {
  id: string; number: number; title: string; chapterTitle?: string;
  publishedAt?: string; sourceUrl?: string; contentHtml: string; coverImageUrl?: string;
};
export type LegacyStory = {
  slug: string; title: string; chapters: LegacyChapter[]; categories: string[];
  coverImageUrl: string; publishedAt: string; chapterCount: number;
  author: "DSquare Stories"; sourceBlog: string; synopsis: string;
  contentRating: string; categorySlug: string; categoryName: string;
};
export const legacyStories = archive.stories as LegacyStory[];
export function getLegacyStory(slug: string) {
  return legacyStories.find((story) => story.slug === slug) ?? null;
}
export function getLegacyChapter(story: LegacyStory, number: number) {
  return story.chapters.find((chapter) => chapter.number === number) ?? null;
}
