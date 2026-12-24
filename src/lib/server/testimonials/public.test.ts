import { describe, expect, it } from 'vitest';
import type { Testimonial } from '#lib/types/testimonial.ts';
import { toPublicTestimonial } from './public';

const sample: Testimonial = {
	id: 't-1',
	userId: 'secret-owner-id',
	displayName: 'Alex R',
	vehicleSummary: 'FK8',
	rating: 5,
	title: 'Great fitment',
	body: 'Wheels look perfect.',
	status: 'approved',
	loyaltyTier: null,
	featured: true,
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:00:00.000Z',
	approvedAt: '2026-01-02T00:00:00.000Z'
};

describe('toPublicTestimonial', () => {
	it('omits owner userId from public review payloads', () => {
		const published = toPublicTestimonial(sample);
		expect(published).not.toHaveProperty('userId');
		expect(published.id).toBe('t-1');
		expect(published.displayName).toBe('Alex R');
	});
});
