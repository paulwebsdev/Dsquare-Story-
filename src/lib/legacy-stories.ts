import archive from "../../legacy-stories-grouped.json";

export type LegacyChapter = {
  id: string; number: number; title: string; chapterTitle: string;
  publishedAt: string; sourceUrl: string; contentHtml: string;
};
export type LegacyStory = {
  slug: string; title: string; chapters: LegacyChapter[]; categories: string[];
  coverImageUrl: string; publishedAt: string; chapterCount: number;
  author: string; synopsis: string; categorySlug: string; categoryName: string;
};
const raw = archive as { stories: (Omit<LegacyStory, "chapters"> & { chapters: Omit<LegacyChapter, "number">[] })[] };
export const legacyStories: LegacyStory[] = raw.stories.map((story) => ({
  ...story,
  chapters: story.chapters.map((chapter, index) => ({
    ...chapter,
    number: index + 1,
    chapterTitle: chapter.chapterTitle || chapter.title,
  })),
}));
export function getLegacyStory(slug: string) {
  return legacyStories.find((story) => story.slug === slug);
}
export function getLegacyChapter(story: LegacyStory, number: number) {
  return story.chapters.find((chapter) => chapter.number === number);
}
export function legacyStoryCard(story: LegacyStory) {
  return { id: "legacy:" + story.slug, title: story.title, slug: story.slug,
    synopsis: story.synopsis, cover_image_url: story.coverImageUrl };
}
