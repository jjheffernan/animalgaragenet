import { describe, expect, it } from 'vitest';
import { safeInternalRedirect } from './safe-redirect';

describe('safeInternalRedirect', () => {
	it('allows relative in-app paths', () => {
		expect(safeInternalRedirect('/account')).toBe('/account');
		expect(safeInternalRedirect('/shop?collection=staff-picks')).toBe(
			'/shop?collection=staff-picks'
		);
	});

	it('rejects open redirects', () => {
		expect(safeInternalRedirect('https://evil.example')).toBe('/account');
		expect(safeInternalRedirect('//evil.example')).toBe('/account');
		expect(safeInternalRedirect('/\\evil.example')).toBe('/account');
		expect(safeInternalRedirect('account')).toBe('/account');
	});
});
