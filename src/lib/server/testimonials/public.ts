import type { Testimonial } from '#lib/types/testimonial.ts';

/** Public review card — owner id is never serialized to the browser. */
export type PublicTestimonial = Omit<Testimonial, 'userId'>;

export function toPublicTestimonial(testimonial: Testimonial): PublicTestimonial {
	const { userId: _userId, ...publicFields } = testimonial;
	return publicFields;
}

export function toPublicTestimonials(testimonials: Testimonial[]): PublicTestimonial[] {
	return testimonials.map(toPublicTestimonial);
}
