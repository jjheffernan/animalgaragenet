/** Platforms used for account connections. */
export const SOCIAL_PLATFORMS = [
	{
		id: 'instagram',
		label: 'Instagram',
		icon: 'instagram'
	},
	{
		id: 'youtube',
		label: 'YouTube',
		icon: 'youtube'
	},
	{
		id: 'tiktok',
		label: 'TikTok',
		icon: 'tiktok'
	},
	{
		id: 'discord',
		label: 'Discord',
		icon: 'discord'
	}
] as const;

export type SocialPlatformId = (typeof SOCIAL_PLATFORMS)[number]['id'];

export const SOCIAL_PLATFORM_IDS: readonly SocialPlatformId[] = SOCIAL_PLATFORMS.map((p) => p.id);

export function isSocialPlatformId(value: string): value is SocialPlatformId {
	return (SOCIAL_PLATFORM_IDS as readonly string[]).includes(value);
}
