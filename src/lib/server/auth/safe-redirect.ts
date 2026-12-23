/** Allow only same-origin relative paths for post-auth redirects. */
export function safeInternalRedirect(
	raw: string | null | undefined,
	fallback = '/account'
): string {
	const value = (raw ?? '').trim();
	if (
		!value.startsWith('/') ||
		value.startsWith('//') ||
		value.includes('\\') ||
		value.includes('://')
	) {
		return fallback;
	}
	return value;
}
