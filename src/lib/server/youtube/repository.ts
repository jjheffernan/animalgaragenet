import { mockYouTubeChannels } from '#lib/data/mock/youtube-channels.ts';
import { mocksAllowed } from '#lib/server/mock-fallback-guard.ts';
import { createAdminClient } from '#lib/server/supabase/admin.ts';
import { trimToMax } from '#lib/server/validation/limits.ts';
import type { Video } from '#lib/types/domain.ts';

const MOCK_CHANNEL_SEED = mockYouTubeChannels.map((c) => ({ ...c }));

/** Reset mutable mock channel store between unit tests. */
export function _resetMockStoreForTests(): void {
	mockYouTubeChannels.length = 0;
	for (const channel of MOCK_CHANNEL_SEED) {
		mockYouTubeChannels.push({ ...channel });
	}
}

export interface YouTubeChannelRecord {
	id: string;
	channelId: string;
	handle: string;
	title: string;
	lastSyncedAt: string | null;
	createdAt: string;
	videoCount?: number;
}

function rowToChannel(row: Record<string, unknown>): YouTubeChannelRecord {
	return {
		id: String(row.id),
		channelId: String(row.channel_id),
		handle: String(row.handle),
		title: String(row.title),
		lastSyncedAt: row.last_synced_at ? String(row.last_synced_at) : null,
		createdAt: String(row.created_at)
	};
}

function rowToVideo(row: Record<string, unknown>): Video {
	return {
		id: String(row.id),
		youtubeId: String(row.youtube_id),
		title: String(row.title),
		description: String(row.description ?? ''),
		longDescription: row.long_description ? String(row.long_description) : undefined,
		publishedAt: row.published_at ? String(row.published_at) : undefined,
		thumbnail: String(row.thumbnail ?? ''),
		duration: String(row.duration ?? ''),
		linkedProductIds: Array.isArray(row.linked_product_ids)
			? (row.linked_product_ids as string[])
			: []
	};
}

// @inspiration-scaffold: intentional — YouTube channel manager; see docs/plans/active/inspiration-polish-tracker.md#IP-007
export async function listYouTubeChannels(): Promise<YouTubeChannelRecord[]> {
	const admin = createAdminClient();
	if (!admin) {
		if (!mocksAllowed()) return [];
		return mockYouTubeChannels.map((c) => ({
			id: c.id,
			channelId: c.channelId,
			handle: c.handle,
			title: c.title,
			lastSyncedAt: c.lastSyncedAt ?? null,
			createdAt: new Date().toISOString(),
			videoCount: c.videoCount
		}));
	}

	const { data, error } = await admin
		.from('youtube_channels')
		.select('*')
		.order('created_at', { ascending: true });

	if (error || !data) return [];
	return data.map(rowToChannel);
}

export async function addYouTubeChannel(input: {
	channelId: string;
	handle: string;
	title: string;
}): Promise<YouTubeChannelRecord | null> {
	const channelId = trimToMax(input.channelId, 64);
	const handle = trimToMax(input.handle, 80);
	const title = trimToMax(input.title, 120);
	if (!channelId || !handle || !title) return null;

	const admin = createAdminClient();
	if (!admin) {
		const exists = mockYouTubeChannels.some((c) => c.channelId === channelId);
		if (exists) return null;
		const record = {
			id: `yc${mockYouTubeChannels.length + 1}`,
			channelId,
			handle: handle.startsWith('@') ? handle : `@${handle}`,
			title,
			videoCount: 0
		};
		mockYouTubeChannels.push(record);
		return {
			id: record.id,
			channelId: record.channelId,
			handle: record.handle,
			title: record.title,
			lastSyncedAt: null,
			createdAt: new Date().toISOString(),
			videoCount: 0
		};
	}

	const { data, error } = await admin
		.from('youtube_channels')
		.insert({ channel_id: channelId, handle, title })
		.select('*')
		.single();

	if (error || !data) {
		console.error('youtube_channels insert failed:', error?.message);
		return null;
	}
	return rowToChannel(data);
}

// @inspiration-scaffold: intentional — sync upsert from youtube/sync.ts
export async function upsertSyncedVideos(
	channelId: string,
	videos: Video[],
	syncedAt: string
): Promise<number> {
	const admin = createAdminClient();
	if (!admin) {
		const channel = mockYouTubeChannels.find((c) => c.channelId === channelId);
		if (channel) {
			channel.lastSyncedAt = syncedAt;
			channel.videoCount = videos.length;
		}
		return videos.length;
	}

	const youtubeIds = videos.map((v) => v.youtubeId);
	const { data: existingRows } = await admin
		.from('videos')
		.select('youtube_id, linked_product_ids')
		.in('youtube_id', youtubeIds);

	const linkedByYoutubeId = new Map(
		(existingRows ?? []).map((row) => [
			String(row.youtube_id),
			Array.isArray(row.linked_product_ids) ? (row.linked_product_ids as string[]) : []
		])
	);

	const rows = videos.map((v) => ({
		youtube_id: v.youtubeId,
		channel_id: channelId,
		title: v.title,
		description: v.description,
		long_description: v.longDescription ?? v.description,
		thumbnail: v.thumbnail,
		duration: v.duration,
		published_at: v.publishedAt ?? null,
		linked_product_ids: linkedByYoutubeId.get(v.youtubeId) ?? v.linkedProductIds
	}));

	const { error: videoError } = await admin
		.from('videos')
		.upsert(rows, { onConflict: 'youtube_id' });
	if (videoError) {
		console.error('videos upsert failed:', videoError.message);
		return 0;
	}

	await admin
		.from('youtube_channels')
		.update({ last_synced_at: syncedAt })
		.eq('channel_id', channelId);

	return videos.length;
}

export async function listPublicVideos(limit = 24): Promise<Video[]> {
	const admin = createAdminClient();
	if (!admin) return [];

	const { data, error } = await admin
		.from('videos')
		.select('*')
		.order('published_at', { ascending: false, nullsFirst: false })
		.limit(limit);

	if (error || !data) return [];
	return data.map(rowToVideo);
}

export async function getPublicVideoById(id: string): Promise<Video | null> {
	const admin = createAdminClient();
	if (!admin) return null;

	const byId = await admin.from('videos').select('*').eq('id', id).maybeSingle();
	if (byId.data) return rowToVideo(byId.data);

	const byYoutubeId = await admin.from('videos').select('*').eq('youtube_id', id).maybeSingle();
	if (byYoutubeId.data) return rowToVideo(byYoutubeId.data);

	return null;
}
