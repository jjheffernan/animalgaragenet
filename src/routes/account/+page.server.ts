import { listOrderSnapshotsForUser } from '#lib/server/orders/snapshots.ts';
import { mocksAllowed } from '#lib/server/mock-fallback-guard.ts';
import { getOrdersForAccount } from '#lib/data/mock/orders.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.session?.id;
	if (!userId) {
		return { orders: [] };
	}

	const snapshots = await listOrderSnapshotsForUser(userId);
	if (snapshots.length > 0 || !mocksAllowed()) {
		return {
			orders: snapshots.map((s) => ({
				id: s.id,
				orderNumber: s.orderNumber,
				date: s.orderedAt.slice(0, 10),
				status: s.status,
				total: s.totalCents / 100,
				trackingNumber: s.trackingNumber ?? undefined,
				lines: s.lines
			}))
		};
	}

	return { orders: getOrdersForAccount() };
};
