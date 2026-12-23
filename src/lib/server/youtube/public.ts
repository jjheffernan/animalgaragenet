import {
	getLatestVideo,
	getVideoById,
	getVideosExcluding,
	mockVideos
} from '#lib/data/mock/videos.ts';
import { createAdminClient } from '#lib/server/supabase/admin.ts';
import { getPublicVideoById, listPublicVideos } from '#lib/server/youtube/repository.ts';
import { mocksAllowed } from '#lib/server/mock-fallback-guard.ts';
import type { Video } from '#lib/types/domain.ts';

function sortByPublishedDesc(videos: Video[]): Video[] {
	return [...videos].sort(
		(a, b) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime()
	);
}

function mockWatchHub(): { featuredVideo: Video | undefined; listVideos: Video[] } {
	if (!mocksAllowed()) return { featuredVideo: undefined, listVideos: [] };
	const featuredVideo = getLatestVideo();
	const listVideos = featuredVideo ? getVideosExcluding(featuredVideo) : [...mockVideos];
	return { featuredVideo, listVideos };
}

export async function loadWatchHubVideos(): Promise<{
	featuredVideo: Video | undefined;
	listVideos: Video[];
}> {
	const admin = createAdminClient();
	if (!admin) return mockWatchHub();

	const dbVideos = await listPublicVideos(100);
	if (dbVideos.length === 0) return mockWatchHub();

	const sorted = sortByPublishedDesc(dbVideos);
	const featuredVideo = sorted[0];
	const listVideos = sorted.slice(1);
	return { featuredVideo, listVideos };
}

export async function resolveWatchVideo(id: string): Promise<Video | null> {
	const admin = createAdminClient();
	if (!admin) return mocksAllowed() ? (getVideoById(id) ?? null) : null;

	const fromDb = await getPublicVideoById(id);
	if (fromDb) return fromDb;

	return mocksAllowed() ? (getVideoById(id) ?? null) : null;
}

/** Homepage video strip — Supabase `videos` when synced, mock fallback otherwise. */
export async function loadHomepageVideos(limit = 3): Promise<Video[]> {
	const { featuredVideo, listVideos } = await loadWatchHubVideos();
	const merged = featuredVideo ? [featuredVideo, ...listVideos] : listVideos;
	return merged.slice(0, limit);
}
