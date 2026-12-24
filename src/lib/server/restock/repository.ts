import { createAdminClient } from '#lib/server/supabase/admin.ts';
import { LIMITS, trimToMax } from '#lib/server/validation/limits.ts';
import type { RestockAlert, RestockAlertInput } from '#lib/types/restock-alert.ts';

const mockStore = new Map<string, RestockAlert>();

function rowToAlert(row: Record<string, unknown>): RestockAlert {
	return {
		id: String(row.id),
		email: String(row.email),
		productId: String(row.product_id),
		productSlug: row.product_slug ? String(row.product_slug) : null,
		productName: row.product_name ? String(row.product_name) : null,
		variantId: row.variant_id ? String(row.variant_id) : null,
		userId: row.user_id ? String(row.user_id) : null,
		createdAt: String(row.created_at),
		notifiedAt: row.notified_at ? String(row.notified_at) : null
	};
}

function mockKey(email: string, productId: string): string {
	return `${email.toLowerCase()}:${productId}`;
}

// @inspiration-scaffold: intentional — restock alerts; see docs/plans/active/inspiration-polish-tracker.md#IP-004
export async function createRestockAlert(input: RestockAlertInput): Promise<RestockAlert | null> {
	const email = trimToMax(input.email, LIMITS.contact.email);
	const productId = trimToMax(input.productId, 120);
	if (!email.includes('@') || !productId) return null;

	const admin = createAdminClient();
	if (!admin) {
		const key = mockKey(email, productId);
		if (mockStore.has(key)) return mockStore.get(key)!;
		const alert: RestockAlert = {
			id: crypto.randomUUID(),
			email,
			productId,
			productSlug: input.productSlug ?? null,
			productName: input.productName ?? null,
			variantId: input.variantId ?? null,
			userId: input.userId ?? null,
			createdAt: new Date().toISOString(),
			notifiedAt: null
		};
		mockStore.set(key, alert);
		return alert;
	}

	const { data: existing } = await admin
		.from('restock_alerts')
		.select('*')
		.eq('email', email)
		.eq('product_id', productId)
		.maybeSingle();

	if (existing) {
		const existingUserId = existing.user_id ? String(existing.user_id) : null;
		if (existingUserId && input.userId && existingUserId !== input.userId) {
			return rowToAlert(existing);
		}
		const { data, error } = await admin
			.from('restock_alerts')
			.update({
				product_slug: input.productSlug ?? existing.product_slug,
				product_name: input.productName ?? existing.product_name,
				variant_id: input.variantId ?? existing.variant_id,
				user_id: existingUserId ?? input.userId ?? null
			})
			.eq('id', existing.id)
			.select('*')
			.single();
		if (error || !data) {
			console.error('restock_alerts update failed:', error?.message);
			return null;
		}
		return rowToAlert(data);
	}

	const { data, error } = await admin
		.from('restock_alerts')
		.insert({
			email,
			product_id: productId,
			product_slug: input.productSlug ?? null,
			product_name: input.productName ?? null,
			variant_id: input.variantId ?? null,
			user_id: input.userId ?? null
		})
		.select('*')
		.single();

	if (error || !data) {
		console.error('restock_alerts upsert failed:', error?.message);
		return null;
	}
	return rowToAlert(data);
}

// @inspiration-scaffold: intentional — batch notify when Saleor stock webhook fires
export async function listPendingRestockAlerts(productId: string): Promise<RestockAlert[]> {
	const admin = createAdminClient();
	if (!admin) {
		return [...mockStore.values()].filter(
			(a) => a.productId === productId && a.notifiedAt === null
		);
	}

	const { data, error } = await admin
		.from('restock_alerts')
		.select('*')
		.eq('product_id', productId)
		.is('notified_at', null);

	if (error || !data) return [];
	return data.map(rowToAlert);
}

/** Mark alerts as notified after restock webhook dispatch. */
export async function markRestockAlertsNotified(ids: string[]): Promise<boolean> {
	if (ids.length === 0) return true;

	const notifiedAt = new Date().toISOString();
	const admin = createAdminClient();
	if (!admin) {
		for (const alert of mockStore.values()) {
			if (ids.includes(alert.id)) {
				alert.notifiedAt = notifiedAt;
			}
		}
		return true;
	}

	const { error } = await admin
		.from('restock_alerts')
		.update({ notified_at: notifiedAt })
		.in('id', ids)
		.is('notified_at', null);

	if (error) {
		console.error('restock_alerts mark notified failed:', error.message);
		return false;
	}

	return true;
}

/** Test helper */
export function _resetMockStoreForTests(): void {
	mockStore.clear();
}
